import Decimal from 'decimal.js-light';

/**
 * Money helpers built on decimal.js-light.
 *
 * Rule of thumb: never do `a * b` or `a + b` with raw JS numbers for money.
 * Use these helpers, which compute with arbitrary precision and round with
 * ROUND_HALF_UP to the currency's number of minor-unit digits.
 */

Decimal.set({ precision: 40, rounding: Decimal.ROUND_HALF_UP });

export type MoneyInput = number | string | Decimal;

export const D = (v: MoneyInput | null | undefined): Decimal => {
  if (v === null || v === undefined || v === '') return new Decimal(0);
  if (typeof v === 'number' && !Number.isFinite(v)) return new Decimal(0);
  try {
    return new Decimal(v);
  } catch {
    return new Decimal(0);
  }
};

export const clampD = (v: Decimal, min: MoneyInput, max: MoneyInput): Decimal => {
  const lo = D(min);
  const hi = D(max);
  if (v.lt(lo)) return lo;
  if (v.gt(hi)) return hi;
  return v;
};

/** Round to `decimals` digits (half-up) and return a JS number. */
export const round = (v: MoneyInput, decimals: number): number =>
  D(v).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber();

export const add = (...values: MoneyInput[]): Decimal =>
  values.reduce<Decimal>((acc, v) => acc.plus(D(v)), new Decimal(0));

export const sum = (values: MoneyInput[], decimals: number): number => round(add(...values), decimals);

/** Number of decimal places present in a numeric value. */
export const decimalPlaces = (v: MoneyInput): number => {
  const s = D(v).toFixed();
  const dot = s.indexOf('.');
  if (dot === -1) return 0;
  const trimmed = s.slice(dot + 1).replace(/0+$/, '');
  return trimmed.length;
};

/** Parse user text (accepts Arabic-Indic digits and comma decimal separator). */
export const parseNumberInput = (raw: string): number | null => {
  if (raw === null || raw === undefined) return null;
  const normalized = String(raw)
    .trim()
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, '.')
    .replace(/[\s\u066C]/g, '');
  if (normalized === '' || normalized === '.' || normalized === '-') return null;
  if (!/^-?\d*\.?\d*$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
};
