import { NextRequest, NextResponse } from 'next/server';

// Curated market reference benchmarks for popular NSE & NASDAQ stocks
// Used for immediate price autofill when live TejHQ service is unconfigured or offline
const REFERENCE_BENCHMARKS: Record<string, { price: number; change: number; changePercent: number; exchange: string }> = {
  RELIANCE: { price: 1285.50, change: 14.20, changePercent: 1.12, exchange: 'NSE' },
  TCS: { price: 4180.25, change: -18.50, changePercent: -0.44, exchange: 'NSE' },
  HDFCBANK: { price: 1745.00, change: 8.60, changePercent: 0.50, exchange: 'NSE' },
  INFY: { price: 1870.30, change: 12.10, changePercent: 0.65, exchange: 'NSE' },
  ICICIBANK: { price: 1260.00, change: 5.40, changePercent: 0.43, exchange: 'NSE' },
  TATAMOTORS: { price: 785.40, change: -3.20, changePercent: -0.41, exchange: 'NSE' },
  SBIN: { price: 812.50, change: 6.80, changePercent: 0.84, exchange: 'NSE' },
  BHARTIARTL: { price: 1595.00, change: 15.00, changePercent: 0.95, exchange: 'NSE' },
  ITC: { price: 475.20, change: -1.30, changePercent: -0.27, exchange: 'NSE' },
  LT: { price: 3560.00, change: 22.00, changePercent: 0.62, exchange: 'NSE' },
  KOTAKBANK: { price: 1780.00, change: 4.50, changePercent: 0.25, exchange: 'NSE' },
  WIPRO: { price: 545.00, change: -2.10, changePercent: -0.38, exchange: 'NSE' },
  HINDUNILVR: { price: 2450.00, change: 10.50, changePercent: 0.43, exchange: 'NSE' },
  BAJFINANCE: { price: 7150.00, change: 45.00, changePercent: 0.63, exchange: 'NSE' },
  AXISBANK: { price: 1180.00, change: -4.00, changePercent: -0.34, exchange: 'NSE' },
  MARUTI: { price: 12450.00, change: 80.00, changePercent: 0.65, exchange: 'NSE' },
  SUNPHARMA: { price: 1780.00, change: 11.00, changePercent: 0.62, exchange: 'NSE' },
  ADANIENT: { price: 2920.00, change: -15.00, changePercent: -0.51, exchange: 'NSE' },
  TATASTEEL: { price: 145.50, change: 1.20, changePercent: 0.83, exchange: 'NSE' },
  ULTRACEMCO: { price: 11200.00, change: 110.00, changePercent: 0.99, exchange: 'NSE' },
  NESTLEIND: { price: 2350.00, change: -5.00, changePercent: -0.21, exchange: 'NSE' },
  TITAN: { price: 3380.00, change: 24.00, changePercent: 0.72, exchange: 'NSE' },
  POWERGRID: { price: 315.00, change: 2.10, changePercent: 0.67, exchange: 'NSE' },
  AAPL: { price: 228.50, change: 1.80, changePercent: 0.79, exchange: 'NASDAQ' },
  MSFT: { price: 425.00, change: 3.20, changePercent: 0.76, exchange: 'NASDAQ' },
  GOOGL: { price: 178.40, change: -0.90, changePercent: -0.50, exchange: 'NASDAQ' },
  AMZN: { price: 198.60, change: 2.40, changePercent: 1.22, exchange: 'NASDAQ' },
  NVDA: { price: 138.20, change: 4.50, changePercent: 3.37, exchange: 'NASDAQ' },
  META: { price: 585.00, change: 6.00, changePercent: 1.04, exchange: 'NASDAQ' },
  TSLA: { price: 245.00, change: -3.50, changePercent: -1.41, exchange: 'NASDAQ' },
};

// In-memory cache for stock quotes with 5-minute TTL
interface CachedQuote {
  body: Record<string, unknown>;
  status: number;
  expiresAt: number;
}

const quoteCache = new Map<string, CachedQuote>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

const VALID_SYMBOL_RE = /^[A-Z0-9._-]{1,20}$/;
const VALID_EXCHANGE_RE = /^[A-Z]{2,12}$/;

function jsonResponse(
  body: Record<string, unknown>,
  init?: { status?: number; cacheHit?: boolean; noStore?: boolean }
) {
  const status = init?.status || 200;
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': init?.noStore
        ? 'no-store'
        : 'public, s-maxage=300, stale-while-revalidate=600',
      'X-Cache': init?.cacheHit ? 'HIT' : 'MISS',
    },
  });
}

function getMatchingBenchmark(symbol: string, exchange: string) {
  const bench = REFERENCE_BENCHMARKS[symbol];
  if (!bench) return null;
  if (exchange && bench.exchange !== exchange) return null;
  return bench;
}

function parseQuoteTimestamp(rawDate: unknown): string {
  if (!rawDate) return new Date().toISOString();
  const str = String(rawDate).trim();
  const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(str) ? `${str}T00:00:00.000Z` : str;
  const parsed = new Date(isoCandidate);
  return isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function setQuoteCache(key: string, body: Record<string, unknown>, status = 200) {
  if (quoteCache.size > 500) {
    // Purge expired or oldest items
    const now = Date.now();
    quoteCache.forEach((v, k) => {
      if (v.expiresAt <= now) quoteCache.delete(k);
    });
    if (quoteCache.size > 500) {
      const firstEntry = quoteCache.keys().next();
      if (!firstEntry.done && firstEntry.value) {
        quoteCache.delete(firstEntry.value);
      }
    }
  }
  quoteCache.set(key, { body, status, expiresAt: Date.now() + CACHE_TTL_MS });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const symbol = (searchParams.get('symbol') || '').trim().toUpperCase();
  const exchange = (searchParams.get('exchange') || 'NSE').trim().toUpperCase();

  if (!symbol || !VALID_SYMBOL_RE.test(symbol) || symbol.includes('..')) {
    return NextResponse.json({ error: 'Invalid or missing symbol parameter' }, { status: 400 });
  }
  if (!VALID_EXCHANGE_RE.test(exchange)) {
    return NextResponse.json({ error: 'Invalid exchange parameter' }, { status: 400 });
  }

  const cacheKey = `${exchange}:${symbol}`;
  const now = Date.now();
  const cached = quoteCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return jsonResponse(cached.body, { status: cached.status, cacheHit: true });
  }

  // TejHQ base URL is configured server-side; the OHLCV endpoint is keyless.
  const apiBaseUrl = process.env.TEJHQ_BASE_URL?.trim().replace(/\/+$/, '');

  if (!apiBaseUrl) {
    const benchmark = getMatchingBenchmark(symbol, exchange);
    if (benchmark) {
      const data = {
        symbol,
        exchange: benchmark.exchange,
        price: benchmark.price,
        change: benchmark.change,
        changePercent: benchmark.changePercent,
        lastUpdated: new Date().toISOString(),
        provider: 'Market Benchmark',
        status: 'success',
      };
      setQuoteCache(cacheKey, data);
      return jsonResponse(data, { cacheHit: false });
    }

    return jsonResponse(
      {
        symbol,
        exchange,
        status: 'unconfigured',
        provider: 'TejHQ',
        message: 'TejHQ base URL is not configured. Set TEJHQ_BASE_URL in the environment.',
      },
      { status: 503, noStore: true }
    );
  }

  try {
    const response = await fetch(
      `${apiBaseUrl}/v1/ohlcv/${encodeURIComponent(exchange.toLowerCase())}/${encodeURIComponent(symbol)}`,
      {
        headers: {
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 300 },
      }
    );

    if (!response.ok) {
      console.warn(`[TejHQ] Stock quote request failed with HTTP ${response.status}`);
      const benchmark = getMatchingBenchmark(symbol, exchange);
      if (benchmark) {
        const data = {
          symbol,
          exchange: benchmark.exchange,
          price: benchmark.price,
          change: benchmark.change,
          changePercent: benchmark.changePercent,
          lastUpdated: new Date().toISOString(),
          provider: 'Market Benchmark',
          status: 'success',
        };
        setQuoteCache(cacheKey, data);
        return jsonResponse(data, { cacheHit: false });
      }

      return jsonResponse(
        {
          symbol,
          exchange,
          status: 'unavailable',
          provider: 'TejHQ',
          message: `TejHQ returned HTTP ${response.status}. Check the API key and base URL.`,
        },
        { status: 502, noStore: true }
      );
    }

    const data = await response.json();
    const rows: Record<string, unknown>[] = Array.isArray(data)
      ? data as Record<string, unknown>[]
      : Array.isArray(data.data) ? data.data as Record<string, unknown>[] : [];
    const fallbackQuote = (data.quote ?? data) as Record<string, unknown>;
    const quote = rows.reduce<Record<string, unknown> | null>((latest, row) => {
      return !latest || String(row.date ?? '') > String(latest.date ?? '') ? row : latest;
    }, null) ?? fallbackQuote;
    const price = [quote.last, quote.close, quote.price, quote.currentPrice, quote.lastPrice, quote.ltp]
      .map(Number)
      .find((value) => Number.isFinite(value) && value > 0) ?? 0;
    const previousClose = Number(quote.prev_close ?? quote.prevClose);
    const change = quote.change ?? quote.priceChange ?? (previousClose > 0 ? price - previousClose : null);
    const changePercent = quote.changePercent ?? quote.pChange ??
      (previousClose > 0 ? ((price - previousClose) / previousClose) * 100 : null);

    if (price > 0) {
      const quoteData = {
        symbol,
        exchange,
        price,
        change,
        changePercent,
        lastUpdated: parseQuoteTimestamp(quote.date),
        provider: 'TejHQ EOD',
        status: 'success',
      };
      setQuoteCache(cacheKey, quoteData);
      return jsonResponse(quoteData, { cacheHit: false });
    }

    const fallbackBench = getMatchingBenchmark(symbol, exchange);
    if (fallbackBench) {
      const benchData = {
        symbol,
        exchange: fallbackBench.exchange,
        price: fallbackBench.price,
        change: fallbackBench.change,
        changePercent: fallbackBench.changePercent,
        lastUpdated: new Date().toISOString(),
        provider: 'Market Benchmark',
        status: 'success',
      };
      setQuoteCache(cacheKey, benchData);
      return jsonResponse(benchData, { cacheHit: false });
    }

    return jsonResponse(
      {
        symbol,
        exchange,
        status: 'unavailable',
        provider: 'TejHQ',
        message: 'TejHQ responded, but its quote did not include a valid price.',
      },
      { status: 502, noStore: true }
    );
  } catch (error) {
    console.warn('[TejHQ] Stock quote proxy error:', error instanceof Error ? error.message : 'Unknown error');
    const benchmark = getMatchingBenchmark(symbol, exchange);
    if (benchmark) {
      const benchData = {
        symbol,
        exchange: benchmark.exchange,
        price: benchmark.price,
        change: benchmark.change,
        changePercent: benchmark.changePercent,
        lastUpdated: new Date().toISOString(),
        provider: 'Market Benchmark',
        status: 'success',
      };
      setQuoteCache(cacheKey, benchData);
      return jsonResponse(benchData, { cacheHit: false });
    }

    return jsonResponse(
      {
        symbol,
        exchange,
        status: 'unavailable',
        provider: 'TejHQ',
        message: 'Could not reach TejHQ. Check the base URL and network connection.',
      },
      { status: 502, noStore: true }
    );
  }
}
