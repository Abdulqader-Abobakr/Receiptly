import type { CSSProperties, ReactNode } from 'react';
import { receiptLabels, type ReceiptLabels } from '@/i18n/receiptLabels';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import type { FontId, ReceiptDraft, ReceiptStatus, ReceiptTotals } from '@/types';

/** What every template receives: the draft + its computed totals. */
export type ReceiptViewModel = ReceiptDraft & { totals: ReceiptTotals };

export const FONT_STACKS: Record<FontId, string> = {
  cairo: "'Cairo', 'IBM Plex Sans Arabic', sans-serif",
  tajawal: "'Tajawal', 'Cairo', sans-serif",
  plex: "'IBM Plex Sans Arabic', 'Inter', sans-serif",
  inter: "'Inter', 'IBM Plex Sans Arabic', sans-serif",
};

/** Family name (first entry) — used to preload fonts before capture. */
export const FONT_FAMILY: Record<FontId, string> = {
  cairo: 'Cairo',
  tajawal: 'Tajawal',
  plex: 'IBM Plex Sans Arabic',
  inter: 'Inter',
};

/** A4 at 96 dpi = 794 × 1123 CSS px; thermal 80 mm ≈ 302 px. */
export const A4_WIDTH = 794;
export const A4_HEIGHT = 1123;
export const THERMAL_WIDTH = 302;

export interface TemplateCtx {
  r: ReceiptViewModel;
  L: ReceiptLabels;
  money: (n: number) => string;
  num: (n: number) => string;
  date: string;
  dir: 'rtl' | 'ltr';
  color: string;
  method: string;
}

export function buildCtx(r: ReceiptViewModel): TemplateCtx {
  const lang = r.design.language;
  const L = receiptLabels[lang];
  const method =
    r.paymentMethod === 'other' && r.paymentMethodNote.trim() ? r.paymentMethodNote.trim() : L.methods[r.paymentMethod];
  return {
    r,
    L,
    money: (n) => formatMoney(n, r.currency, lang),
    num: (n) => formatNumber(n, lang, 3),
    date: r.date ? formatDate(r.date, lang, 'long') : '—',
    dir: lang === 'ar' ? 'rtl' : 'ltr',
    color: r.design.primaryColor,
    method,
  };
}

export const rootStyle = (r: ReceiptViewModel, extra?: CSSProperties): CSSProperties => ({
  fontFamily: FONT_STACKS[r.design.font],
  color: '#1e293b',
  backgroundColor: '#ffffff',
  lineHeight: 1.5,
  ...extra,
});

/** Hex color with alpha (0..1) — e.g. tint('#16695d', .08). */
export function tint(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}

const STATUS_COLORS: Record<ReceiptStatus, { bg: string; fg: string }> = {
  paid: { bg: '#dcfce7', fg: '#166534' },
  partial: { bg: '#fef3c7', fg: '#92400e' },
  unpaid: { bg: '#fee2e2', fg: '#991b1b' },
};

export function ReceiptStatusPill({ status, label, small }: { status: ReceiptStatus; label: string; small?: boolean }) {
  const c = STATUS_COLORS[status];
  return (
    <span
      style={{ backgroundColor: c.bg, color: c.fg, fontSize: small ? 10 : 12, padding: small ? '1px 8px' : '3px 12px' }}
      className="inline-block whitespace-nowrap rounded-full font-semibold"
    >
      {label}
    </span>
  );
}

export function Amount({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <bdi className={className} style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
      {children}
    </bdi>
  );
}

export function Logo({ r, size = 64, className }: { r: ReceiptViewModel; size?: number; className?: string }) {
  if (!r.design.showLogo || !r.business.logo) return null;
  return (
    <img
      src={r.business.logo}
      alt=""
      className={className}
      style={{ maxWidth: size, maxHeight: size, objectFit: 'contain', display: 'block' }}
    />
  );
}

/** Business contact lines (only non-empty values). */
export function contactLines(ctx: TemplateCtx): string[] {
  const b = ctx.r.business;
  return [b.address, b.phone, b.email, b.website, b.taxNumber ? `${ctx.L.taxNumber}: ${b.taxNumber}` : ''].filter(
    (s) => s && s.trim(),
  );
}

export function customerLines(ctx: TemplateCtx): string[] {
  const c = ctx.r.customer;
  return [c.phone, c.email, c.address].filter((s) => s && s.trim());
}

export function discountLabel(ctx: TemplateCtx, i: number): string {
  const item = ctx.r.items[i];
  const line = ctx.r.totals.lines[i];
  if (!line || line.discount === 0) return '—';
  return item.discountType === 'percent' ? `${ctx.num(item.discountValue)}%` : ctx.money(line.discount);
}

/** Totals rows shared by A4 templates. */
export function totalsRows(ctx: TemplateCtx): Array<{ label: string; value: string; key: string }> {
  const t = ctx.r.totals;
  const rows = [{ key: 'subtotal', label: ctx.L.subtotal, value: ctx.money(t.subtotal) }];
  if (t.discountTotal > 0) rows.push({ key: 'discount', label: ctx.L.discountTotal, value: `− ${ctx.money(t.discountTotal)}` });
  if (t.taxTotal > 0) rows.push({ key: 'tax', label: ctx.L.taxTotal, value: ctx.money(t.taxTotal) });
  return rows;
}
