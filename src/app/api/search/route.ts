import { NextRequest, NextResponse } from "next/server";
import { CURATED_SYMBOLS, SymbolInfo } from "@/lib/symbols";

interface SearchResult {
  symbol: string;
  name: string;
  category: string;
  exchange?: string;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (!q) {
    const defaults: SearchResult[] = CURATED_SYMBOLS.slice(0, 12).map((s) => ({
      symbol: s.symbol,
      name: s.name,
      category: s.category,
    }));
    return NextResponse.json({ results: defaults });
  }

  const upper = q.toUpperCase();
  const lower = q.toLowerCase();

  const localMatches: SearchResult[] = CURATED_SYMBOLS.filter(
    (item: SymbolInfo) =>
      item.symbol.toUpperCase().includes(upper) ||
      item.name.toLowerCase().includes(lower)
  )
    .sort((a, b) => {
      const aStarts = a.symbol.toUpperCase().startsWith(upper) ? 0 : 1;
      const bStarts = b.symbol.toUpperCase().startsWith(upper) ? 0 : 1;
      return aStarts - bStarts;
    })
    .slice(0, 8)
    .map((s) => ({
      symbol: s.symbol,
      name: s.name,
      category: s.category,
    }));

  // Also query Yahoo Finance search for arbitrary global tickers
  let remoteMatches: SearchResult[] = [];
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
        q
      )}&quotesCount=8&newsCount=0&enableFuzzyQuery=false`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(4000),
      }
    );

    if (res.ok) {
      const json = await res.json();
      const quotes = Array.isArray(json?.quotes) ? json.quotes : [];
      remoteMatches = quotes
        .filter(
          (item: Record<string, unknown>) =>
            typeof item.symbol === "string" &&
            ["EQUITY", "ETF", "MUTUALFUND", "CRYPTOCURRENCY", "INDEX"].includes(
              String(item.quoteType ?? "")
            )
        )
        .map((item: Record<string, unknown>) => ({
          symbol: String(item.symbol).toUpperCase(),
          name: String(item.shortname || item.longname || item.symbol),
          category:
            item.quoteType === "ETF"
              ? "ETF"
              : item.quoteType === "CRYPTOCURRENCY"
              ? "Crypto"
              : item.quoteType === "MUTUALFUND"
              ? "Fund"
              : "Stock",
          exchange: item.exchDisp ? String(item.exchDisp) : undefined,
        }));
    }
  } catch {
    // Offline or rate-limited; local matches still work seamlessly
  }

  const seen = new Set<string>();
  const merged: SearchResult[] = [];

  for (const item of [...localMatches, ...remoteMatches]) {
    if (seen.has(item.symbol)) continue;
    seen.add(item.symbol);
    merged.push(item);
    if (merged.length >= 10) break;
  }

  return NextResponse.json(
    { results: merged },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600",
      },
    }
  );
}
