import { formatAmount } from './format';
import type { Receipt } from '@/types';

/**
 * CSV export. Uses RFC 4180 quoting and a UTF-8 BOM so Excel opens Arabic text
 * correctly. Values that look like formulas are prefixed with an apostrophe to
 * prevent CSV injection.
 */

export function escapeCsvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}

export const CSV_HEADERS = [
  'Receipt Number',
  'Date',
  'Customer',
  'Customer Phone',
  'Customer Email',
  'Business',
  'Payment Method',
  'Status',
  'Currency',
  'Items',
  'Subtotal',
  'Discounts',
  'Tax',
  'Total',
  'Paid',
  'Balance',
  'Notes',
  'Created At',
];

export function receiptsToCsv(receipts: Receipt[]): string {
  const rows: unknown[][] = [CSV_HEADERS];
  for (const r of receipts) {
    const t = r.totals;
    rows.push([
      r.number,
      r.date,
      r.customer.name,
      r.customer.phone,
      r.customer.email,
      r.business.name,
      r.paymentMethod === 'other' && r.paymentMethodNote ? `other: ${r.paymentMethodNote}` : r.paymentMethod,
      r.status,
      r.currency,
      r.items.length,
      formatAmount(t.subtotal, r.currency, 'en').replace(/,/g, ''),
      formatAmount(t.discountTotal, r.currency, 'en').replace(/,/g, ''),
      formatAmount(t.taxTotal, r.currency, 'en').replace(/,/g, ''),
      formatAmount(t.total, r.currency, 'en').replace(/,/g, ''),
      formatAmount(t.amountPaid, r.currency, 'en').replace(/,/g, ''),
      formatAmount(t.balance, r.currency, 'en').replace(/,/g, ''),
      r.notes,
      r.createdAt,
    ]);
  }
  return '\uFEFF' + toCsv(rows);
}
