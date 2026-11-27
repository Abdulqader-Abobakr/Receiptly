import { D, clampD, round } from './money';
import { currencyDecimals } from './currencies';
import type { LineItem, LineTotals, ReceiptStatus, ReceiptTotals } from '@/types';

/**
 * Pure financial calculations — no React, no storage. Every function here is
 * deterministic and covered by unit tests (src/lib/__tests__/calculations.test.ts).
 *
 * Per line:
 *   gross    = round(quantity × unitPrice)
 *   discount = percent ? round(gross × value / 100) : min(value, gross)
 *   net      = gross − discount
 *   tax      = round(net × taxRate / 100)
 *   total    = net + tax
 *
 * Receipt totals are sums of the already-rounded line values, so the printed
 * lines always add up exactly to the printed totals.
 */

export function calculateLine(item: Pick<LineItem, 'quantity' | 'unitPrice' | 'discountType' | 'discountValue' | 'taxRate'>, decimals: number): LineTotals {
  const qty = D(item.quantity);
  const price = D(item.unitPrice);
  const gross = D(round(qty.times(price), decimals));

  let discount: ReturnType<typeof D>;
  const dv = D(item.discountValue);
  if (dv.lte(0)) {
    discount = D(0);
  } else if (item.discountType === 'percent') {
    const pct = clampD(dv, 0, 100);
    discount = D(round(gross.times(pct).dividedBy(100), decimals));
  } else {
    discount = D(round(dv, decimals));
  }
  if (discount.gt(gross)) discount = gross;

  const net = gross.minus(discount);
  const rate = clampD(D(item.taxRate), 0, 100);
  const tax = D(round(net.times(rate).dividedBy(100), decimals));
  const total = net.plus(tax);

  return {
    gross: gross.toNumber(),
    discount: discount.toNumber(),
    net: net.toNumber(),
    tax: tax.toNumber(),
    total: total.toNumber(),
  };
}

export function calculateTotals(items: LineItem[], amountPaid: number, currency: string): ReceiptTotals {
  const decimals = currencyDecimals(currency);
  const lines = items.map((it) => calculateLine(it, decimals));

  let subtotal = D(0);
  let discountTotal = D(0);
  let taxTotal = D(0);
  for (const l of lines) {
    subtotal = subtotal.plus(l.gross);
    discountTotal = discountTotal.plus(l.discount);
    taxTotal = taxTotal.plus(l.tax);
  }
  const taxableAmount = subtotal.minus(discountTotal);
  const total = taxableAmount.plus(taxTotal);
  const paid = D(round(Math.max(0, amountPaid || 0), decimals));
  const balance = total.minus(paid);

  return {
    subtotal: subtotal.toNumber(),
    discountTotal: discountTotal.toNumber(),
    taxableAmount: taxableAmount.toNumber(),
    taxTotal: taxTotal.toNumber(),
    total: total.toNumber(),
    amountPaid: paid.toNumber(),
    balance: balance.toNumber(),
    lines,
  };
}

/** Derive a payment status from the total and the paid amount. */
export function deriveStatus(total: number, amountPaid: number): ReceiptStatus {
  const t = D(total);
  const p = D(amountPaid);
  if (p.lte(0)) return t.lte(0) ? 'paid' : 'unpaid';
  if (p.gte(t)) return 'paid';
  return 'partial';
}

/** Paid amount implied by choosing a status explicitly in the form. */
export function amountForStatus(status: ReceiptStatus, total: number, currentPaid: number): number {
  if (status === 'paid') return total;
  if (status === 'unpaid') return 0;
  // partial: keep current value if it is a valid partial amount
  const p = D(currentPaid);
  if (p.gt(0) && p.lt(total)) return currentPaid;
  return 0;
}
