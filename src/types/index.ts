/**
 * Domain types for Receiptly.
 *
 * Monetary values are stored as plain JS numbers that are ALWAYS already
 * rounded to the currency's minor unit. All arithmetic on them goes through
 * `decimal.js` (see `src/lib/money.ts`) so floating-point drift never leaks
 * into totals.
 */

export type Lang = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';

export const PAYMENT_METHODS = ['cash', 'card', 'bank_transfer', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const RECEIPT_STATUSES = ['paid', 'partial', 'unpaid'] as const;
export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number];

export const DISCOUNT_TYPES = ['percent', 'fixed'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const TEMPLATE_IDS = ['classic', 'modern', 'minimal', 'thermal'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const FONT_IDS = ['cairo', 'tajawal', 'plex', 'inter'] as const;
export type FontId = (typeof FONT_IDS)[number];

export interface BusinessInfo {
  name: string;
  /** Data URL (PNG/JPEG/WebP) – resized client side before storage. */
  logo: string | null;
  address: string;
  phone: string;
  email: string;
  website: string;
  taxNumber: string;
}

export interface CustomerInfo {
  name: string;
  phone: string;
  email: string;
  address: string;
}

export interface LineItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountType: DiscountType;
  discountValue: number;
  /** Percentage 0..100 */
  taxRate: number;
}

export interface ReceiptDesign {
  template: TemplateId;
  primaryColor: string;
  font: FontId;
  language: Lang;
  showLogo: boolean;
}

export interface LineTotals {
  gross: number;
  discount: number;
  net: number;
  tax: number;
  total: number;
}

export interface ReceiptTotals {
  subtotal: number;
  discountTotal: number;
  taxableAmount: number;
  taxTotal: number;
  total: number;
  amountPaid: number;
  balance: number;
  lines: LineTotals[];
}

/** Editable portion of a receipt (what the form produces). */
export interface ReceiptDraft {
  number: string;
  date: string; // YYYY-MM-DD
  currency: string;
  paymentMethod: PaymentMethod;
  paymentMethodNote: string;
  business: BusinessInfo;
  customer: CustomerInfo;
  items: LineItem[];
  amountPaid: number;
  status: ReceiptStatus;
  notes: string;
  thankYouMessage: string;
  design: ReceiptDesign;
}

export interface Receipt extends ReceiptDraft {
  id: string;
  /** Cached computed totals – recomputed on every save. */
  totals: ReceiptTotals;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export interface AppSettings {
  id: 'app';
  business: BusinessInfo;
  currency: string;
  defaultTaxRate: number;
  /** e.g. "RCP-{YYYY}-{SEQ}" */
  numberFormat: string;
  sequencePadding: number;
  nextSequence: number;
  defaultTemplate: TemplateId;
  defaultColor: string;
  defaultFont: FontId;
  receiptLanguage: Lang;
  defaultPaymentMethod: PaymentMethod;
  defaultNotes: string;
  defaultThankYou: string;
}
