export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  flag: string;
  ratePerUSD: number; // Mid-market benchmark exchange rate per 1 USD
  formatSystem: 'indian' | 'international';
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  {
    code: 'INR',
    name: 'Indian Rupee',
    symbol: '₹',
    flag: '🇮🇳',
    ratePerUSD: 86.50,
    formatSystem: 'indian',
  },
  {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    flag: '🇺🇸',
    ratePerUSD: 1.0,
    formatSystem: 'international',
  },
  {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    flag: '🇪🇺',
    ratePerUSD: 0.92,
    formatSystem: 'international',
  },
  {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    flag: '🇬🇧',
    ratePerUSD: 0.79,
    formatSystem: 'international',
  },
  {
    code: 'AED',
    name: 'UAE Dirham',
    symbol: 'د.إ',
    flag: '🇦🇪',
    ratePerUSD: 3.67,
    formatSystem: 'international',
  },
  {
    code: 'CAD',
    name: 'Canadian Dollar',
    symbol: 'C$',
    flag: '🇨🇦',
    ratePerUSD: 1.38,
    formatSystem: 'international',
  },
  {
    code: 'AUD',
    name: 'Australian Dollar',
    symbol: 'A$',
    flag: '🇦🇺',
    ratePerUSD: 1.54,
    formatSystem: 'international',
  },
  {
    code: 'SGD',
    name: 'Singapore Dollar',
    symbol: 'S$',
    flag: '🇸🇬',
    ratePerUSD: 1.34,
    formatSystem: 'international',
  },
  {
    code: 'JPY',
    name: 'Japanese Yen',
    symbol: '¥',
    flag: '🇯🇵',
    ratePerUSD: 152.0,
    formatSystem: 'international',
  },
];

const currencyMap = new Map<string, CurrencyInfo>(
  SUPPORTED_CURRENCIES.map((c) => [c.code.toUpperCase(), c])
);

/**
 * Returns CurrencyInfo by code or fallback to USD
 */
export function getCurrencyInfo(code: string): CurrencyInfo {
  const normalized = (code || '').toUpperCase().trim();
  return currencyMap.get(normalized) || SUPPORTED_CURRENCIES[1]; // default USD
}

/**
 * Calculates exchange rate from base to target currency: 1 From = X To
 */
export function getExchangeRate(fromCode: string, toCode: string): number {
  const from = getCurrencyInfo(fromCode);
  const to = getCurrencyInfo(toCode);
  if (!from || !to || from.ratePerUSD <= 0) return 1;

  // Since rates are per USD:
  // Amount in USD = AmountInFrom / from.ratePerUSD
  // Amount in To = AmountInUSD * to.ratePerUSD
  // Rate = to.ratePerUSD / from.ratePerUSD
  const rate = to.ratePerUSD / from.ratePerUSD;
  return rate;
}

/**
 * Converts an amount from one currency to another
 */
export function convertCurrency(amount: number, fromCode: string, toCode: string): number {
  if (!Number.isFinite(amount) || amount === 0) return 0;
  const safeTo = (toCode || '').toUpperCase().trim();
  const rate = getExchangeRate(fromCode, safeTo);
  const converted = amount * rate;
  // If target currency is JPY, round to nearest integer, otherwise 2 decimal places
  if (safeTo === 'JPY') {
    return Math.round(converted);
  }
  return Math.round(converted * 100) / 100;
}

/**
 * Returns exchange rates for all supported currencies against a base currency
 */
export function getAllCrossRates(baseCode: string): { currency: CurrencyInfo; rate: number }[] {
  return SUPPORTED_CURRENCIES.map((target) => ({
    currency: target,
    rate: getExchangeRate(baseCode, target.code),
  }));
}
