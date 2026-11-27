import { z } from 'zod';
import { db } from './db';
import { withDefaults } from './settingsService';
import { calculateTotals, deriveStatus } from '@/lib/calculations';
import { receiptDraftSchema, settingsSchema } from '@/lib/validation';
import type { AppSettings, Receipt } from '@/types';

export const BACKUP_APP_ID = 'receiptly';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  version: number;
  exportedAt: string;
  settings: AppSettings;
  receipts: Receipt[];
}

export async function createBackup(): Promise<BackupFile> {
  const [settings, receipts] = await Promise.all([db.settings.get('app'), db.receipts.toArray()]);
  return {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings: withDefaults(settings),
    receipts,
  };
}

const storedReceiptSchema = receiptDraftSchema.extend({
  id: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const backupSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  version: z.number().int().min(1).max(BACKUP_VERSION),
  settings: settingsSchema.partial().passthrough(),
  receipts: z.array(z.unknown()),
});

export class InvalidBackupError extends Error {}

/** Validate + import a backup, REPLACING all current data. Returns receipt count. */
export async function importBackup(json: string): Promise<number> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new InvalidBackupError('Not valid JSON');
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) throw new InvalidBackupError('Invalid backup structure');

  const receipts: Receipt[] = [];
  const seenNumbers = new Set<string>();
  for (const r of parsed.data.receipts) {
    const res = storedReceiptSchema.safeParse(r);
    if (!res.success) throw new InvalidBackupError('Invalid receipt in backup');
    const d = res.data as unknown as Receipt;
    if (seenNumbers.has(d.number)) throw new InvalidBackupError('Duplicate receipt number');
    seenNumbers.add(d.number);
    const totals = calculateTotals(d.items, d.amountPaid, d.currency);
    receipts.push({ ...d, totals, status: deriveStatus(totals.total, d.amountPaid) });
  }
  const settings = withDefaults(parsed.data.settings as Partial<AppSettings>);

  await db.transaction('rw', db.receipts, db.settings, async () => {
    await db.receipts.clear();
    await db.settings.clear();
    await db.settings.put(settings);
    await db.receipts.bulkAdd(receipts);
  });
  return receipts.length;
}
