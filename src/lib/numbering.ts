/**
 * Receipt numbering.
 *
 * Supported tokens in a format string:
 *   {SEQ}  sequence number, zero-padded to `padding` digits (required)
 *   {YYYY} 4-digit year   {YY} 2-digit year
 *   {MM}   2-digit month  {DD} 2-digit day
 */

export const NUMBER_TOKENS = ['{SEQ}', '{YYYY}', '{YY}', '{MM}', '{DD}'] as const;

export function isValidNumberFormat(format: string): boolean {
  if (!format || format.length > 40) return false;
  if (!format.includes('{SEQ}')) return false;
  // any {...} must be a known token
  const tokens = format.match(/\{[^}]*\}/g) ?? [];
  if (!tokens.every((t) => (NUMBER_TOKENS as readonly string[]).includes(t))) return false;
  // remaining literal characters: letters, digits, dash, underscore, slash, dot, #
  const literal = format.replace(/\{(SEQ|YYYY|YY|MM|DD)\}/g, '');
  return /^[\p{L}\p{N}\-_/.# ]*$/u.test(literal);
}

export function formatReceiptNumber(format: string, sequence: number, date: string | Date, padding = 4): string {
  const d = typeof date === 'string' ? parseISODate(date) : date;
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const seq = String(Math.max(1, Math.floor(sequence))).padStart(Math.min(Math.max(padding, 1), 10), '0');
  return format
    .replace(/\{SEQ\}/g, seq)
    .replace(/\{YYYY\}/g, yyyy)
    .replace(/\{YY\}/g, yyyy.slice(-2))
    .replace(/\{MM\}/g, mm)
    .replace(/\{DD\}/g, dd);
}

/** Parse "YYYY-MM-DD" as a LOCAL date (avoids UTC off-by-one). */
export function parseISODate(s: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return new Date(NaN);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function toISODate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isValidISODate(s: string): boolean {
  const d = parseISODate(s);
  return !Number.isNaN(d.getTime()) && toISODate(d) === s;
}
