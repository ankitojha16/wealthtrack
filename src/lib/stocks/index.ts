export interface StockSearchResult {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
}

export interface StockQuote {
  symbol: string;
  exchange: string;
  price: number;
  change?: number;
  changePercent?: number;
  lastUpdated: string;
  source: 'api' | 'manual';
  provider?: string;
  message?: string;
  status: 'success' | 'failed' | 'unavailable';
}

// In-memory quote cache with 5-minute TTL to prevent rate limit exhaustion
interface CacheEntry {
  quote: StockQuote;
  timestamp: number;
}

const quoteCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_ENTRIES = 200;

function setClientQuoteCache(key: string, quote: StockQuote) {
  const now = Date.now();
  if (quoteCache.size >= MAX_CACHE_ENTRIES) {
    quoteCache.forEach((entry, k) => {
      if (now - entry.timestamp >= CACHE_TTL_MS) {
        quoteCache.delete(k);
      }
    });
    if (quoteCache.size >= MAX_CACHE_ENTRIES) {
      const oldest = quoteCache.keys().next();
      if (!oldest.done && oldest.value) quoteCache.delete(oldest.value);
    }
  }
  quoteCache.set(key, { quote, timestamp: now });
}

/**
 * Fetch live stock quote via server proxy
 */
export async function fetchStockQuote(symbol: string, exchange = 'NSE'): Promise<StockQuote> {
  const cacheKey = `${symbol.toUpperCase()}:${exchange.toUpperCase()}`;
  const cached = quoteCache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.quote;
  }

  try {
    const res = await fetch(`/api/stocks/quote?symbol=${encodeURIComponent(symbol)}&exchange=${encodeURIComponent(exchange)}`, {
      headers: { 'Content-Type': 'application/json' },
    });

    if (!res.ok) {
      throw new Error(`API returned HTTP ${res.status}`);
    }

    const data = await res.json();

    if (data && typeof data.price === 'number' && data.price > 0) {
      const quote: StockQuote = {
        symbol: data.symbol || symbol,
        exchange: data.exchange || exchange,
        price: data.price,
        change: data.change,
        changePercent: data.changePercent,
        lastUpdated: data.lastUpdated || new Date().toLocaleTimeString(),
        source: 'api',
        provider: data.provider || 'Configured Stock API',
        status: 'success',
      };

      setClientQuoteCache(cacheKey, quote);
      return quote;
    }

    return {
      symbol,
      exchange,
      price: 0,
      lastUpdated: new Date().toLocaleTimeString(),
      source: 'api',
      message: data?.message || 'The quote service did not return a current price.',
      status: 'unavailable',
    };
  } catch (err) {
    console.warn(`Stock quote unavailable for ${symbol}:`, err);
    return {
      symbol,
      exchange,
      price: 0,
      lastUpdated: new Date().toLocaleTimeString(),
      source: 'api',
      message: err instanceof Error ? err.message : 'The quote service could not be reached.',
      status: 'unavailable',
    };
  }
}

/**
 * Search stocks by company name or ticker symbol via server proxy
 */
export async function searchStocks(query: string): Promise<StockSearchResult[]> {
  if (!query || query.trim().length < 1) return [];

  try {
    const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(query.trim())}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.results) ? data.results : [];
  } catch (err) {
    console.warn('Stock search request failed:', err);
    return [];
  }
}
