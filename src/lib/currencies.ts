export interface CurrencyDef {
  code: string;
  decimals: number;
  nameAr: string;
  nameEn: string;
}

/** Supported currencies with their ISO 4217 minor-unit digits. */
export const CURRENCIES: CurrencyDef[] = [
  { code: 'SAR', decimals: 2, nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal' },
  { code: 'AED', decimals: 2, nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham' },
  { code: 'KWD', decimals: 3, nameAr: 'دينار كويتي', nameEn: 'Kuwaiti Dinar' },
  { code: 'QAR', decimals: 2, nameAr: 'ريال قطري', nameEn: 'Qatari Riyal' },
  { code: 'BHD', decimals: 3, nameAr: 'دينار بحريني', nameEn: 'Bahraini Dinar' },
  { code: 'OMR', decimals: 3, nameAr: 'ريال عماني', nameEn: 'Omani Rial' },
  { code: 'JOD', decimals: 3, nameAr: 'دينار أردني', nameEn: 'Jordanian Dinar' },
  { code: 'EGP', decimals: 2, nameAr: 'جنيه مصري', nameEn: 'Egyptian Pound' },
  { code: 'MAD', decimals: 2, nameAr: 'درهم مغربي', nameEn: 'Moroccan Dirham' },
  { code: 'TND', decimals: 3, nameAr: 'دينار تونسي', nameEn: 'Tunisian Dinar' },
  { code: 'DZD', decimals: 2, nameAr: 'دينار جزائري', nameEn: 'Algerian Dinar' },
  { code: 'IQD', decimals: 0, nameAr: 'دينار عراقي', nameEn: 'Iraqi Dinar' },
  { code: 'LBP', decimals: 0, nameAr: 'ليرة لبنانية', nameEn: 'Lebanese Pound' },
  { code: 'TRY', decimals: 2, nameAr: 'ليرة تركية', nameEn: 'Turkish Lira' },
  { code: 'USD', decimals: 2, nameAr: 'دولار أمريكي', nameEn: 'US Dollar' },
  { code: 'EUR', decimals: 2, nameAr: 'يورو', nameEn: 'Euro' },
  { code: 'GBP', decimals: 2, nameAr: 'جنيه إسترليني', nameEn: 'British Pound' },
];

export const getCurrency = (code: string): CurrencyDef =>
  CURRENCIES.find((c) => c.code === code) ?? { code, decimals: 2, nameAr: code, nameEn: code };

export const currencyDecimals = (code: string): number => getCurrency(code).decimals;
