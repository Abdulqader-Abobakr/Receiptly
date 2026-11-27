import { db } from './db';
import { getSettings, ValidationError } from './settingsService';
import { calculateTotals, deriveStatus } from '@/lib/calculations';
import { formatReceiptNumber, toISODate } from '@/lib/numbering';
import { hasErrors, validateReceiptDraft } from '@/lib/validation';
import { D, round } from '@/lib/money';
import { currencyDecimals } from '@/lib/currencies';
import { uid } from '@/lib/utils';
import type { AppSettings, LineItem, Receipt, ReceiptDraft } from '@/types';

export class DuplicateNumberError extends Error {
  constructor(public readonly number: string) {
    super(`Receipt number "${number}" already exists`);
  }
}

export class NotFoundError extends Error {
  constructor(id: string) {
    super(`Receipt ${id} not found`);
  }
}

export function emptyLineItem(taxRate = 0): LineItem {
  return {
    id: uid(),
    name: '',
    description: '',
    quantity: 1,
    unitPrice: 0,
    discountType: 'percent',
    discountValue: 0,
    taxRate,
  };
}

/** A fresh draft pre-filled from settings. */
export function createDraftFromSettings(settings: AppSettings, date = toISODate()): ReceiptDraft {
  return {
    number: formatReceiptNumber(settings.numberFormat, settings.nextSequence, date, settings.sequencePadding),
    date,
    currency: settings.currency,
    paymentMethod: settings.defaultPaymentMethod,
    paymentMethodNote: '',
    business: { ...settings.business },
    customer: { name: '', phone: '', email: '', address: '' },
    items: [emptyLineItem(settings.defaultTaxRate)],
    amountPaid: 0,
    status: 'unpaid',
    notes: settings.defaultNotes,
    thankYouMessage: settings.defaultThankYou,
    design: {
      template: settings.defaultTemplate,
      primaryColor: settings.defaultColor,
      font: settings.defaultFont,
      language: settings.receiptLanguage,
      showLogo: true,
    },
  };
}

/** Normalise a draft: trim strings, round money, enforce status consistency. */
function normalize(draft: ReceiptDraft): ReceiptDraft {
  const decimals = currencyDecimals(draft.currency);
  const trim = <T extends object>(o: T): T =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as unknown as T;
  const items = draft.items.map((it) => ({
    ...trim(it),
    quantity: round(it.quantity, 3),
    unitPrice: round(it.unitPrice, decimals),
    discountValue: round(it.discountValue, it.discountType === 'percent' ? 4 : decimals),
    taxRate: round(it.taxRate, 4),
  }));
  const amountPaid = round(draft.amountPaid, decimals);
  const totals = calculateTotals(items, amountPaid, draft.currency);
  return {
    ...trim(draft),
    business: trim(draft.business),
    customer: trim(draft.customer),
    items,
    amountPaid,
    status: deriveStatus(totals.total, amountPaid),
    design: { ...draft.design },
  };
}

function assertValid(draft: ReceiptDraft) {
  const errors = validateReceiptDraft(draft);
  if (hasErrors(errors)) throw new ValidationError(errors);
}

export async function listReceipts(): Promise<Receipt[]> {
  const all = await db.receipts.toArray();
  return all.sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));
}

export async function getReceipt(id: string): Promise<Receipt | undefined> {
  return db.receipts.get(id);
}

export async function isNumberTaken(number: string, excludeId?: string): Promise<boolean> {
  const found = await db.receipts.where('number').equals(number.trim()).first();
  return !!found && found.id !== excludeId;
}

/**
 * Create a receipt. When `autoNumber` is true, the receipt number is (re)generated
 * inside the transaction from the settings sequence, skipping any number that is
 * already used, and the sequence is advanced atomically.
 */
export async function createReceipt(input: ReceiptDraft, opts: { autoNumber?: boolean } = {}): Promise<Receipt> {
  const draft = normalize(input);
  if (!opts.autoNumber) assertValid(draft);
  else assertValid({ ...draft, number: draft.number || 'AUTO' });

  return db.transaction('rw', db.receipts, db.settings, async () => {
    let number = draft.number;
    if (opts.autoNumber) {
      const settings = await getSettings();
      let seq = settings.nextSequence;
      number = formatReceiptNumber(settings.numberFormat, seq, draft.date, settings.sequencePadding);
      while (await db.receipts.where('number').equals(number).count()) {
        seq += 1;
        number = formatReceiptNumber(settings.numberFormat, seq, draft.date, settings.sequencePadding);
      }
      await db.settings.put({ ...settings, nextSequence: seq + 1 });
    } else if (await db.receipts.where('number').equals(number).count()) {
      throw new DuplicateNumberError(number);
    }
    const now = new Date().toISOString();
    const receipt: Receipt = {
      ...draft,
      number,
      id: uid(),
      totals: calculateTotals(draft.items, draft.amountPaid, draft.currency),
      createdAt: now,
      updatedAt: now,
    };
    await db.receipts.add(receipt);
    return receipt;
  });
}

export async function updateReceipt(id: string, input: ReceiptDraft): Promise<Receipt> {
  const draft = normalize(input);
  assertValid(draft);
  return db.transaction('rw', db.receipts, async () => {
    const existing = await db.receipts.get(id);
    if (!existing) throw new NotFoundError(id);
    const clash = await db.receipts.where('number').equals(draft.number).first();
    if (clash && clash.id !== id) throw new DuplicateNumberError(draft.number);
    const receipt: Receipt = {
      ...existing,
      ...draft,
      totals: calculateTotals(draft.items, draft.amountPaid, draft.currency),
      updatedAt: new Date().toISOString(),
    };
    await db.receipts.put(receipt);
    return receipt;
  });
}

export async function deleteReceipt(id: string): Promise<void> {
  await db.receipts.delete(id);
}

/** Copy a receipt as a new unpaid receipt dated today with a new number. */
export async function duplicateReceipt(id: string): Promise<Receipt> {
  const src = await db.receipts.get(id);
  if (!src) throw new NotFoundError(id);
  const draft: ReceiptDraft = {
    number: '',
    date: toISODate(),
    currency: src.currency,
    paymentMethod: src.paymentMethod,
    paymentMethodNote: src.paymentMethodNote,
    business: { ...src.business },
    customer: { ...src.customer },
    items: src.items.map((it) => ({ ...it, id: uid() })),
    amountPaid: 0,
    status: 'unpaid',
    notes: src.notes,
    thankYouMessage: src.thankYouMessage,
    design: { ...src.design },
  };
  return createReceipt(draft, { autoNumber: true });
}

/** Add a payment to a receipt (cannot exceed the remaining balance). */
export async function recordPayment(id: string, amount: number): Promise<Receipt> {
  const r = await db.receipts.get(id);
  if (!r) throw new NotFoundError(id);
  const decimals = currencyDecimals(r.currency);
  const amt = D(round(amount, decimals));
  if (amt.lte(0)) throw new ValidationError({ amount: { key: 'v.positive' } });
  if (amt.gt(r.totals.balance)) throw new ValidationError({ amount: { key: 'v.paidExceeds' } });
  const { id: _id, totals: _t, createdAt: _c, updatedAt: _u, ...draft } = r;
  return updateReceipt(id, { ...draft, amountPaid: D(r.amountPaid).plus(amt).toNumber() });
}

export function receiptToDraft(r: Receipt): ReceiptDraft {
  const { id: _id, totals: _t, createdAt: _c, updatedAt: _u, ...draft } = r;
  return structuredCloneSafe(draft);
}

function structuredCloneSafe<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export async function clearAllData(): Promise<void> {
  await db.transaction('rw', db.receipts, db.settings, async () => {
    await db.receipts.clear();
    await db.settings.clear();
  });
}
