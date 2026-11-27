import { parseISODate, toISODate } from './numbering';
import { add } from './money';
import type { Receipt, ReceiptStatus } from '@/types';

export interface ReceiptFilters {
  query: string;
  status: ReceiptStatus | 'all';
  from: string; // YYYY-MM-DD or ''
  to: string;
}

export const EMPTY_FILTERS: ReceiptFilters = { query: '', status: 'all', from: '', to: '' };

const normalizeSearch = (s: string) =>
  s
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .normalize('NFKD')
    .replace(/[\u064B-\u0655\u0640]/g, '') // Arabic diacritics, hamza marks + tatweel
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();

export function filterReceipts(receipts: Receipt[], f: ReceiptFilters): Receipt[] {
  const q = normalizeSearch(f.query);
  return receipts.filter((r) => {
    if (f.status !== 'all' && r.status !== f.status) return false;
    if (f.from && r.date < f.from) return false;
    if (f.to && r.date > f.to) return false;
    if (q) {
      const hay = normalizeSearch(`${r.number} ${r.customer.name}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export type SortKey = 'date' | 'number' | 'customer' | 'total' | 'balance';
export type SortDir = 'asc' | 'desc';

export function sortReceipts(receipts: Receipt[], key: SortKey, dir: SortDir): Receipt[] {
  const m = dir === 'asc' ? 1 : -1;
  return [...receipts].sort((a, b) => {
    let c = 0;
    switch (key) {
      case 'date':
        c = a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
        break;
      case 'number':
        c = a.number.localeCompare(b.number, undefined, { numeric: true });
        break;
      case 'customer':
        c = a.customer.name.localeCompare(b.customer.name);
        break;
      case 'total':
        c = a.totals.total - b.totals.total;
        break;
      case 'balance':
        c = a.totals.balance - b.totals.balance;
        break;
    }
    return c * m;
  });
}

export interface CurrencyStats {
  currency: string;
  count: number;
  total: number;
  paid: number;
  outstanding: number;
}

export interface DashboardStats {
  count: number;
  byStatus: Record<ReceiptStatus, number>;
  /** Stats for the primary currency (always present). */
  primary: CurrencyStats;
  /** Stats for any other currencies used. */
  others: CurrencyStats[];
  /** Sales per month for the last 6 months (primary currency), oldest first. */
  monthly: { year: number; month: number; total: number; paid: number }[];
  thisMonthTotal: number;
}

export function computeDashboardStats(receipts: Receipt[], primaryCurrency: string, now = new Date()): DashboardStats {
  const byStatus: Record<ReceiptStatus, number> = { paid: 0, partial: 0, unpaid: 0 };
  const byCurrency = new Map<string, { count: number; total: unknown[]; paid: unknown[]; out: unknown[] }>();

  for (const r of receipts) {
    byStatus[r.status] += 1;
    const e = byCurrency.get(r.currency) ?? { count: 0, total: [], paid: [], out: [] };
    e.count += 1;
    e.total.push(r.totals.total);
    e.paid.push(r.totals.amountPaid);
    e.out.push(r.totals.balance);
    byCurrency.set(r.currency, e);
  }

  const toStats = (currency: string): CurrencyStats => {
    const e = byCurrency.get(currency);
    if (!e) return { currency, count: 0, total: 0, paid: 0, outstanding: 0 };
    return {
      currency,
      count: e.count,
      total: add(...(e.total as number[])).toNumber(),
      paid: add(...(e.paid as number[])).toNumber(),
      outstanding: add(...(e.out as number[])).toNumber(),
    };
  };

  const monthly: DashboardStats['monthly'] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthly.push({ year: d.getFullYear(), month: d.getMonth(), total: 0, paid: 0 });
  }
  const monthAcc = monthly.map(() => ({ total: [] as number[], paid: [] as number[] }));
  for (const r of receipts) {
    if (r.currency !== primaryCurrency) continue;
    const d = parseISODate(r.date);
    const idx = monthly.findIndex((m) => m.year === d.getFullYear() && m.month === d.getMonth());
    if (idx >= 0) {
      monthAcc[idx].total.push(r.totals.total);
      monthAcc[idx].paid.push(r.totals.amountPaid);
    }
  }
  monthly.forEach((m, i) => {
    m.total = add(...monthAcc[i].total).toNumber();
    m.paid = add(...monthAcc[i].paid).toNumber();
  });

  return {
    count: receipts.length,
    byStatus,
    primary: toStats(primaryCurrency),
    others: [...byCurrency.keys()].filter((c) => c !== primaryCurrency).map(toStats),
    monthly,
    thisMonthTotal: monthly[monthly.length - 1].total,
  };
}

export const todayISO = () => toISODate();
