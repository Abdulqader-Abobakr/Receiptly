import { z } from 'zod';
import { decimalPlaces } from './money';
import { calculateLine, calculateTotals } from './calculations';
import { currencyDecimals } from './currencies';
import { isValidISODate, isValidNumberFormat } from './numbering';
import { FONT_IDS, PAYMENT_METHODS, RECEIPT_STATUSES, TEMPLATE_IDS, DISCOUNT_TYPES } from '@/types';
import type { AppSettings, ReceiptDraft } from '@/types';
import type { TranslationKey } from '@/i18n/translations';

/**
 * Validation layer. Error messages are translation keys (optionally with
 * params encoded as "key|{json}") so the UI can render them in any language.
 */

export type FieldErrors = Record<string, { key: TranslationKey; params?: Record<string, string | number> }>;

const MAX_AMOUNT = 1_000_000_000;
const MAX_ITEMS = 500;

const text = (max: number) => z.string().trim().max(max, 'v.tooLong');
const requiredText = (max: number) => z.string().trim().min(1, 'v.required').max(max, 'v.tooLong');
const optionalEmail = z
  .string()
  .trim()
  .max(120, 'v.tooLong')
  .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'v.email');
const optionalUrl = z
  .string()
  .trim()
  .max(200, 'v.tooLong')
  .refine((v) => v === '' || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#][^\s]*)?$/i.test(v), 'v.url');
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'v.color');
const finiteNumber = z.number({ message: 'v.number' }).refine(Number.isFinite, 'v.number');

export const businessSchema = z.object({
  name: requiredText(120),
  logo: z.string().nullable(),
  address: text(300),
  phone: text(40),
  email: optionalEmail,
  website: optionalUrl,
  taxNumber: text(40),
});

const businessOptionalSchema = businessSchema.extend({ name: text(120) });

export const customerSchema = z.object({
  name: requiredText(120),
  phone: text(40),
  email: optionalEmail,
  address: text(300),
});

export const lineItemSchema = z.object({
  id: z.string(),
  name: requiredText(200),
  description: text(500),
  quantity: finiteNumber.refine((v) => v > 0, 'v.positive').refine((v) => v <= 1_000_000, 'v.max'),
  unitPrice: finiteNumber.refine((v) => v >= 0, 'v.nonNegative').refine((v) => v <= MAX_AMOUNT, 'v.max'),
  discountType: z.enum(DISCOUNT_TYPES),
  discountValue: finiteNumber.refine((v) => v >= 0, 'v.nonNegative').refine((v) => v <= MAX_AMOUNT, 'v.max'),
  taxRate: finiteNumber.refine((v) => v >= 0 && v <= 100, 'v.percent'),
});

export const designSchema = z.object({
  template: z.enum(TEMPLATE_IDS),
  primaryColor: hexColor,
  font: z.enum(FONT_IDS),
  language: z.enum(['ar', 'en']),
  showLogo: z.boolean(),
});

export const receiptDraftSchema = z.object({
  number: requiredText(40),
  date: z.string().refine(isValidISODate, 'v.date'),
  currency: z.string().regex(/^[A-Z]{3}$/, 'v.required'),
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentMethodNote: text(80),
  business: businessSchema,
  customer: customerSchema,
  items: z.array(lineItemSchema).min(1, 'v.itemsMin').max(MAX_ITEMS, 'v.itemsMax'),
  amountPaid: finiteNumber.refine((v) => v >= 0, 'v.nonNegative').refine((v) => v <= MAX_AMOUNT, 'v.max'),
  status: z.enum(RECEIPT_STATUSES),
  notes: text(1000),
  thankYouMessage: text(300),
  design: designSchema,
});

function zodToFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const path = issue.path.join('.') || '_form';
    if (out[path]) continue;
    const key = (issue.message.startsWith('v.') ? issue.message : 'v.required') as TranslationKey;
    out[path] = { key };
  }
  return out;
}

/** Full validation of a receipt draft, including cross-field business rules. */
export function validateReceiptDraft(draft: ReceiptDraft): FieldErrors {
  const parsed = receiptDraftSchema.safeParse(draft);
  const errors: FieldErrors = parsed.success ? {} : zodToFieldErrors(parsed.error);

  const decimals = currencyDecimals(draft.currency);
  draft.items.forEach((item, i) => {
    const p = `items.${i}`;
    if (!errors[`${p}.unitPrice`] && Number.isFinite(item.unitPrice) && decimalPlaces(item.unitPrice) > decimals) {
      errors[`${p}.unitPrice`] = { key: 'v.decimals', params: { decimals } };
    }
    if (!errors[`${p}.quantity`] && Number.isFinite(item.quantity) && decimalPlaces(item.quantity) > 3) {
      errors[`${p}.quantity`] = { key: 'v.decimals', params: { decimals: 3 } };
    }
    if (!errors[`${p}.discountValue`] && Number.isFinite(item.discountValue)) {
      if (item.discountType === 'percent' && item.discountValue > 100) {
        errors[`${p}.discountValue`] = { key: 'v.percent' };
      } else if (item.discountType === 'fixed') {
        if (decimalPlaces(item.discountValue) > decimals) {
          errors[`${p}.discountValue`] = { key: 'v.decimals', params: { decimals } };
        } else {
          const { gross } = calculateLine({ ...item, discountValue: 0 }, decimals);
          if (item.discountValue > gross) errors[`${p}.discountValue`] = { key: 'v.discountExceeds' };
        }
      }
    }
  });

  if (!errors.amountPaid && Number.isFinite(draft.amountPaid)) {
    if (decimalPlaces(draft.amountPaid) > decimals) {
      errors.amountPaid = { key: 'v.decimals', params: { decimals } };
    } else if (Object.keys(errors).every((k) => !k.startsWith('items'))) {
      const totals = calculateTotals(draft.items, 0, draft.currency);
      if (draft.amountPaid > totals.total) errors.amountPaid = { key: 'v.paidExceeds' };
    }
  }
  return errors;
}

export const settingsSchema = z.object({
  id: z.literal('app'),
  business: businessOptionalSchema,
  currency: z.string().regex(/^[A-Z]{3}$/, 'v.required'),
  defaultTaxRate: finiteNumber.refine((v) => v >= 0 && v <= 100, 'v.percent'),
  numberFormat: z.string().refine(isValidNumberFormat, 'v.numberFormat'),
  sequencePadding: finiteNumber.refine(Number.isInteger, 'v.integer').refine((v) => v >= 1 && v <= 10, 'v.max'),
  nextSequence: finiteNumber.refine(Number.isInteger, 'v.integer').refine((v) => v >= 1 && v <= 1e9, 'v.positive'),
  defaultTemplate: z.enum(TEMPLATE_IDS),
  defaultColor: hexColor,
  defaultFont: z.enum(FONT_IDS),
  receiptLanguage: z.enum(['ar', 'en']),
  defaultPaymentMethod: z.enum(PAYMENT_METHODS),
  defaultNotes: text(1000),
  defaultThankYou: text(300),
});

export function validateSettings(s: AppSettings): FieldErrors {
  const parsed = settingsSchema.safeParse(s);
  return parsed.success ? {} : zodToFieldErrors(parsed.error);
}

export const hasErrors = (e: FieldErrors) => Object.keys(e).length > 0;
