import { NextRequest, NextResponse } from "next/server";
import { getSymbolName } from "@/lib/symbols";

export interface MarketSeries {
  symbol: string;
  name: string;
  dates: string[];
  prices: number[];
  currency: string;
  isSimulated: boolean;
}

const ALLOWED_RANGES = new Set(["6mo", "1y", "3y", "5y", "10y", "max"]);

const RANGE_DAYS: Record<string, number> = {
  "6mo": 126,
  "1y": 252,
  "3y": 756,
  "5y": 1260,
  "10y": 2520,
  max: 2520,
};

function sanitizeSymbol(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9.\-^=]/g, "")
    .slice(0, 15);
}

/** Deterministic synthetic series fallback if Yahoo Finance is unreachable */
function generateFallbackSeries(symbol: string, range: string): MarketSeries {
  const days = RANGE_DAYS[range] ?? 756;
  let hash = 0;
  for (let i = 0; i < symbol.length; i++) {
    hash = (hash * 31 + symbol.charCodeAt(i)) >>> 0;
  }

  // Deterministic PRNG (Mulberry32)
  let state = hash || 42;
  const rand = () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Profile based on symbol type
  const isBond = /^(BND|AGG|TLT|IEF|SHY|SGOV|TIP|LQD)/.test(symbol);
  const isGold = /^(GLD|IAU|SLV|DBC)/.test(symbol);
  const annualDrift = isBond ? 0.035 : isGold ? 0.08 : 0.09 + (rand() * 0.08);
  const annualVol = isBond ? 0.06 : isGold ? 0.14 : 0.16 + (rand() * 0.14);

  const dt = 1 / 252;
  const dates: string[] = [];
  const prices: number[] = [];
  let price = 80 + (hash % 220);

  const today = new Date();
  const cursor = new Date(today);
  cursor.setDate(cursor.getDate() - Math.ceil(days * 1.45));

  while (dates.length < days) {
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) {
      // Box-Muller normal
      const u1 = Math.max(1e-7, rand());
      const u2 = rand();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      const ret = (annualDrift - 0.5 * annualVol * annualVol) * dt + annualVol * Math.sqrt(dt) * z;
      price = Math.max(1, price * Math.exp(ret));
      dates.push(cursor.toISOString().slice(0, 10));
      prices.push(Number(price.toFixed(2)));
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return {
    symbol,
    name: getSymbolName(symbol),
    dates,
    prices,
    currency: "USD",
    isSimulated: true,
  };
}

async function fetchYahooSymbol(symbol: string, range: string): Promise<MarketSeries | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?range=${encodeURIComponent(range)}&interval=1d&includeAdjustedClose=true`;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) return null;
    const json = await res.json();
    const chart = json?.chart?.result?.[0];
    if (!chart) return null;

    const timestamps: number[] | undefined = chart.timestamp;
    const adjCloses: (number | null)[] | undefined =
      chart.indicators?.adjclose?.[0]?.adjclose;
    const rawCloses: (number | null)[] | undefined =
      chart.indicators?.quote?.[0]?.close;
    const sourcePrices = adjCloses && adjCloses.length > 0 ? adjCloses : rawCloses;

    if (!timestamps || !sourcePrices || timestamps.length < 10) return null;

    const dates: string[] = [];
    const prices: number[] = [];
    const seenDates = new Set<string>();

    for (let i = 0; i < timestamps.length; i++) {
      const val = sourcePrices[i];
      if (typeof val !== "number" || !Number.isFinite(val) || val <= 0) continue;
      const iso = new Date(timestamps[i] * 1000).toISOString().slice(0, 10);
      if (seenDates.has(iso)) continue;
      seenDates.add(iso);
      dates.push(iso);
      prices.push(Number(val.toFixed(4)));
    }

    if (dates.length < 10) return null;

    const meta = chart.meta ?? {};
    const name: string =
      meta.shortName || meta.longName || getSymbolName(symbol);

    return {
      symbol,
      name,
      dates,
      prices,
      currency: meta.currency || "USD",
      isSimulated: false,
    };
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawSymbols = searchParams.get("symbols") ?? "";
  const rangeParam = (searchParams.get("range") ?? "3y").toLowerCase();
  const range = ALLOWED_RANGES.has(rangeParam) ? rangeParam : "3y";

  const symbols = Array.from(
    new Set(
      rawSymbols
        .split(",")
        .map(sanitizeSymbol)
        .filter((s) => s.length > 0)
    )
  ).slice(0, 50);

  if (symbols.length === 0) {
    return NextResponse.json(
      { error: "Provide at least one ticker symbol." },
      { status: 400 }
    );
  }

  // Fetch in chunks of 10 to avoid upstream rate spikes on large portfolios
  const results: MarketSeries[] = [];
  const CHUNK_SIZE = 10;
  for (let i = 0; i < symbols.length; i += CHUNK_SIZE) {
    const chunk = symbols.slice(i, i + CHUNK_SIZE);
    const chunkResults = await Promise.all(
      chunk.map(async (symbol) => {
        const live = await fetchYahooSymbol(symbol, range);
        if (live) return live;
        return generateFallbackSeries(symbol, range);
      })
    );
    results.push(...chunkResults);
  }

  const series: Record<string, MarketSeries> = {};
  const simulatedSymbols: string[] = [];

  for (const item of results) {
    series[item.symbol] = item;
    if (item.isSimulated) {
      simulatedSymbols.push(item.symbol);
    }
  }

  return NextResponse.json(
    {
      series,
      range,
      simulatedSymbols,
      isSimulated: simulatedSymbols.length > 0,
      fetchedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
