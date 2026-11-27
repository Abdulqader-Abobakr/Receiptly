import { getCurrency } from './currencies';
import { parseISODate } from './numbering';
import type { Lang } from '@/types';
import { localeFor } from '@/i18n/I18nProvider';

const nfCache = new Map<string, Intl.NumberFormat>();

function nf(key: string, factory: () => Intl.NumberFormat) {
  let f = nfCache.get(key);
  if (!f) {
    f = factory();
    nfCache.set(key, f);
  }
  return f;
}

/** Format an amount with its currency, using latin digits for both languages. */
export function formatMoney(amount: number, currency: string, lang: Lang = 'en'): string {
  const decimals = getCurrency(currency).decimals;
  const locale = localeFor(lang);
  try {
    return nf(`${locale}|${currency}`, () =>
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
    ).format(amount);
  } catch {
    return `${formatNumber(amount, lang, decimals)} ${currency}`;
  }
}

export function formatNumber(n: number, lang: Lang = 'en', maxDecimals = 3, minDecimals = 0): string {
  const locale = localeFor(lang);
  return nf(`${locale}|n|${minDecimals}|${maxDecimals}`, () =>
    new Intl.NumberFormat(locale, { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals }),
  ).format(n);
}

/** Plain amount without currency, fixed decimals (used in tables & CSV). */
export function formatAmount(amount: number, currency: string, lang: Lang = 'en'): string {
  const d = getCurrency(currency).decimals;
  return formatNumber(amount, lang, d, d);
}

export function formatDate(iso: string, lang: Lang = 'en', style: 'short' | 'medium' | 'long' = 'medium'): string {
  const d = iso.length === 10 ? parseISODate(iso) : new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(localeFor(lang), { dateStyle: style }).format(d);
}

export function formatDateTime(iso: string, lang: Lang = 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(localeFor(lang), { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

export function formatMonth(year: number, month: number, lang: Lang = 'en'): string {
  return new Intl.DateTimeFormat(localeFor(lang), { month: 'short' }).format(new Date(year, month, 1));
}
