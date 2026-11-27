import { db } from './db';
import type { AppSettings } from '@/types';
import { validateSettings, hasErrors } from '@/lib/validation';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  business: {
    name: '',
    logo: null,
    address: '',
    phone: '',
    email: '',
    website: '',
    taxNumber: '',
  },
  currency: 'SAR',
  defaultTaxRate: 15,
  numberFormat: 'RCP-{YYYY}-{SEQ}',
  sequencePadding: 4,
  nextSequence: 1,
  defaultTemplate: 'modern',
  defaultColor: '#16695d',
  defaultFont: 'cairo',
  receiptLanguage: 'ar',
  defaultPaymentMethod: 'cash',
  defaultNotes: '',
  defaultThankYou: 'شكراً لتعاملكم معنا!',
};

/** Merge stored settings with defaults (forward-compatible with new fields). */
export function withDefaults(stored: Partial<AppSettings> | undefined): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...(stored ?? {}),
    business: { ...DEFAULT_SETTINGS.business, ...(stored?.business ?? {}) },
    id: 'app',
  };
}

export async function getSettings(): Promise<AppSettings> {
  return withDefaults(await db.settings.get('app'));
}

export class ValidationError extends Error {
  constructor(public readonly errors: ReturnType<typeof validateSettings>) {
    super('Validation failed');
  }
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const value = withDefaults(settings);
  const errors = validateSettings(value);
  if (hasErrors(errors)) throw new ValidationError(errors);
  await db.settings.put(value);
  return value;
}

export async function resetSettings(): Promise<void> {
  await db.settings.put({ ...DEFAULT_SETTINGS });
}
