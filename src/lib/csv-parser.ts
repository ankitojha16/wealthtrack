import type { Transaction } from '../types/index.ts';

/**
 * Parse CSV line handling quotes and escaped quotes
 */
export function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++; // skip next quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      values.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current.trim());
  return values;
}

/**
 * Escape quotes and neutralize spreadsheet formula injection (CWE-1236)
 */
export function sanitizeCSVCell(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function getLocalTodayString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const candidate = new Date(year, month - 1, day);
  return candidate.getFullYear() === year && candidate.getMonth() === month - 1 && candidate.getDate() === day;
}

/**
 * Standardize date strings to YYYY-MM-DD
 */
export function standardizeDate(raw: string): string {
  if (!raw) return getLocalTodayString();
  const cleaned = raw.trim().replace(/^"|"$/g, '');

  // If already YYYY-MM-DD
  const isoMatch = cleaned.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    if (isValidCalendarDate(Number(y), Number(m), Number(d))) {
      return cleaned;
    }
    return getLocalTodayString();
  }

  // DD/MM/YYYY or MM/DD/YYYY with 2 or 4 digit years
  const partsMatch = cleaned.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (partsMatch) {
    const [, firstStr, secondStr, yearStr] = partsMatch;
    const first = parseInt(firstStr, 10);
    const second = parseInt(secondStr, 10);
    const fullYear = yearStr.length === 2 ? `20${yearStr}` : yearStr;

    let day = first;
    let month = second;

    if (first > 12 && second <= 12) {
      // First is day (e.g. 25/03/2026)
      day = first;
      month = second;
    } else if (first <= 12 && second > 12) {
      // First is month (e.g. 03/25/2026 - US standard)
      month = first;
      day = second;
    } else {
      // Both <= 12: default to standard DD/MM/YYYY
      day = first;
      month = second;
    }

    if (isValidCalendarDate(Number(fullYear), month, day)) {
      return `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(cleaned);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return getLocalTodayString();
}

/**
 * Split CSV text into logical lines while respecting quoted multi-line fields
 */
function splitCSVRows(csvText: string): string[] {
  const rows: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (ch === '"') {
      if (inQuotes && csvText[i + 1] === '"') {
        current += '""';
        i++;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && csvText[i + 1] === '\n') i++;
      if (current.trim().length > 0) rows.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) rows.push(current.trim());
  return rows;
}

/**
 * Extract numeric amount from strings like "Rs. 1,250.50", "₹450", "-$99.00"
 */
function parseAmountToken(raw: string): number {
  if (!raw) return NaN;
  const cleaned = raw.replace(/,/g, '').trim();
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return NaN;
  return parseFloat(match[0]);
}

/**
 * Smart Merchant Keyword Auto-Categorizer
 */
export function autoCategorizeMerchant(description: string, type: 'income' | 'expense'): string {
  const d = (description || '').toLowerCase();

  if (type === 'income') {
    if (/dividend|interest|stock|share|zerodha|groww|mf|mutual fund|upstox/i.test(d)) return 'Investments';
    if (/freelance|contract|consult|client|upwork|fiverr/i.test(d)) return 'Freelance';
    if (/rent|tenant|lease/i.test(d)) return 'Rental';
    if (/gift|reward|cashback/i.test(d)) return 'Gifts';
    if (/salary|payroll|wages|bonus|stipend|employer/i.test(d)) return 'Salary';
    return 'Salary';
  }

  // Food & Dining
  if (/swiggy|zomato|starbucks|mcdonald|burger|kfc|domino|pizza|subway|cafe|coffee|restaurant|bistro|diner|eats|food|grocery|groceries|supermarket|blinkit|instamart|zepto|dmart|bigbasket|nature basket/i.test(d)) {
    return 'Food';
  }
  // Transport & Commute
  if (/uber|ola|rapido|metro|petrol|diesel|fuel|cng|shell|bpcl|ioc|hpcl|flight|indigo|air india|vistara|spicejet|railway|irctc|train|bus|parking|toll|fastag|cab|auto|taxi/i.test(d)) {
    return 'Transport';
  }
  // Housing & Rent
  if (/rent|maintenance|society|landlord|apartment|brokerage|housing|flat/i.test(d)) {
    return 'Housing';
  }
  // Entertainment & Streaming
  if (/netflix|spotify|prime video|amazon prime|hotstar|disney|youtube|cinema|pvr|inox|bookmyshow|movie|theatre|steam|playstation|xbox|nintendo|game|patreon/i.test(d)) {
    return 'Entertainment';
  }
  // Shopping & E-Commerce
  if (/amazon|flipkart|myntra|ajio|zara|h&m|uniqlo|apple store|croma|reliance digital|ikea|mall|clothing|fashion|apparel|electronics/i.test(d)) {
    return 'Shopping';
  }
  // Bills & Utilities
  if (/wifi|broadband|airtel|jio|vi |vodafone|electricity|bescom|tneb|water|gas|indane|hp gas|utility|recharge|bill|dth|tata sky|tataplay/i.test(d)) {
    return 'Bills';
  }
  // Healthcare & Wellness
  if (/apollo|pharmacy|chemist|hospital|clinic|doctor|medplus|pharmeasy|1mg|practo|lab|dental|diagnostic|medicine|wellness|gym|cult/i.test(d)) {
    return 'Healthcare';
  }
  // Education & Learning
  if (/udemy|coursera|school|college|university|tuition|books|course|class|academy|skillshare/i.test(d)) {
    return 'Education';
  }
  // Travel & Vacation
  if (/makemytrip|booking\.com|airbnb|hotel|resort|trip|agoda|goibibo|cleartrip|expedia|hostel/i.test(d)) {
    return 'Travel';
  }

  return 'Other';
}

export interface CSVParseResult {
  transactions: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>[];
  errors: string[];
  totalRows: number;
  autoCategorizedCount: number;
}

/**
 * Robust CSV Transaction Parser
 */
export function parseTransactionsCSV(csvText: string): CSVParseResult {
  const lines = splitCSVRows(csvText);
  if (lines.length < 2) {
    return {
      transactions: [],
      errors: ['The CSV file is empty or does not contain data rows.'],
      totalRows: 0,
      autoCategorizedCount: 0,
    };
  }

  const rawHeaders = parseCSVLine(lines[0]);
  const headers = rawHeaders.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  // Detect column indices
  const dateIdx = headers.findIndex((h) => h.includes('date') || h.includes('time'));
  const typeIdx = headers.findIndex((h) => h.includes('type') || h === 'crdr' || h === 'drcr');
  const categoryIdx = headers.findIndex((h) => h.includes('category') || h.includes('tag'));
  let amountIdx = headers.findIndex((h) => h.includes('amount') || h.includes('spent') || h.includes('total') || h.includes('sum') || h.includes('cost') || h.includes('inr'));
  const descIdx = headers.findIndex((h) => h.includes('desc') || h.includes('narration') || h.includes('note') || h.includes('remark') || h.includes('title') || h.includes('detail'));
  const paymentIdx = headers.findIndex((h) => h.includes('payment') || h.includes('mode') || h.includes('account') || h.includes('method'));

  // Smart defaults if headers couldn't be matched exactly (skip date-like columns)
  if (amountIdx === -1 && rawHeaders.length >= 2) {
    const firstDataRow = parseCSVLine(lines[1]);
    for (let col = 0; col < rawHeaders.length; col++) {
      if (col === dateIdx || col === typeIdx || col === categoryIdx) continue;
      const cell = (firstDataRow[col] || '').trim();
      if (/^\d{1,4}[/\-.]\d{1,2}[/\-.]\d{1,4}$/.test(cell)) continue;
      const numeric = parseAmountToken(cell);
      if (Number.isFinite(numeric) && numeric !== 0) {
        amountIdx = col;
        break;
      }
    }
  }

  if (amountIdx === -1) {
    return {
      transactions: [],
      errors: ['Could not find an "Amount" column in the CSV.'],
      totalRows: lines.length - 1,
      autoCategorizedCount: 0,
    };
  }

  const transactions: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>[] = [];
  const errors: string[] = [];
  let autoCategorizedCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const rawCols = parseCSVLine(lines[i]);
    if (rawCols.length === 0 || rawCols.every((c) => !c)) continue;

    const rawAmountStr = rawCols[amountIdx] || '';
    let amount = parseAmountToken(rawAmountStr);

    if (!Number.isFinite(amount) || amount === 0) {
      errors.push(`Row ${i + 1}: Invalid or zero amount "${rawCols[amountIdx] ?? ''}".`);
      continue;
    }

    // Determine type
    let type: 'income' | 'expense' = 'expense';
    if (typeIdx !== -1 && rawCols[typeIdx]) {
      const rawType = rawCols[typeIdx].toLowerCase();
      if (rawType.includes('inc') || rawType === 'cr' || rawType === 'credit') {
        type = 'income';
      } else {
        type = 'expense';
      }
    } else if (amount < 0) {
      type = 'expense';
      amount = Math.abs(amount);
    }

    // If amount was parsed as negative, make positive
    amount = Math.abs(amount);

    const date = dateIdx !== -1 && rawCols[dateIdx] ? standardizeDate(rawCols[dateIdx]) : getLocalTodayString();
    let category = categoryIdx !== -1 && rawCols[categoryIdx] ? rawCols[categoryIdx].replace(/^"|"$/g, '').trim() : '';
    const description = descIdx !== -1 && rawCols[descIdx] ? rawCols[descIdx].replace(/^"|"$/g, '').trim() : `${type === 'income' ? 'Income' : 'Expense'}`;
    const paymentMethod = paymentIdx !== -1 && rawCols[paymentIdx] ? rawCols[paymentIdx].replace(/^"|"$/g, '').trim() : 'Bank Transfer';

    // Auto-categorize if empty or default "Other"
    if (!category || category.toLowerCase() === 'other' || category.toLowerCase() === 'uncategorized') {
      const autoGuessed = autoCategorizeMerchant(description, type);
      if (autoGuessed && autoGuessed !== 'Other') {
        category = autoGuessed;
        autoCategorizedCount++;
      } else {
        category = category || (type === 'income' ? 'Salary' : 'Other');
      }
    }

    transactions.push({
      type,
      amount,
      category,
      description,
      date,
      paymentMethod,
      isRecurring: false,
    });
  }

  return {
    transactions,
    errors,
    totalRows: lines.length - 1,
    autoCategorizedCount,
  };
}

type TransactionFingerprintInput = Pick<Transaction, 'date' | 'type' | 'amount' | 'description'>;

function buildTransactionFingerprint(tx: TransactionFingerprintInput): string {
  const normDesc = (tx.description || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const cents = Math.round(Math.abs(tx.amount || 0) * 100);
  return `${tx.date}|${tx.type}|${cents}|${normDesc}`;
}

/**
 * Partition incoming CSV transactions against existing ledger records
 * to identify likely duplicate entries when re-importing statements.
 */
export function partitionDuplicateTransactions<T extends TransactionFingerprintInput>(
  incoming: T[],
  existing: TransactionFingerprintInput[]
): {
  uniqueTransactions: T[];
  duplicateIndices: number[];
} {
  const existingKeys = new Set(existing.map(buildTransactionFingerprint));
  const uniqueTransactions: T[] = [];
  const duplicateIndices: number[] = [];

  incoming.forEach((tx, index) => {
    if (existingKeys.has(buildTransactionFingerprint(tx))) {
      duplicateIndices.push(index);
    } else {
      uniqueTransactions.push(tx);
    }
  });

  return { uniqueTransactions, duplicateIndices };
}

