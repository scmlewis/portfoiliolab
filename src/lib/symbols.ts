export interface SymbolInfo {
  symbol: string;
  name: string;
  category: "US ETF" | "Intl ETF" | "Bond ETF" | "Commodity" | "Stock" | "Dividend" | "Crypto";
}

export const ASSET_COLORS = [
  "#2563eb", // Royal Cobalt
  "#0d9488", // Institutional Teal
  "#4f46e5", // Deep Indigo
  "#d97706", // Burnished Amber
  "#0284c7", // Cerulean
  "#be185d", // Muted Berry
  "#7c3aed", // Slate Violet
  "#475569", // Steel Slate
  "#0f766e", // Deep Pine Teal
  "#b45309", // Warm Ochre
  "#059669", // Emerald
  "#e11d48", // Crimson Rose
  "#6366f1", // Periwinkle Indigo
  "#0891b2", // Deep Cyan
  "#9333ea", // Amethyst
  "#65a30d", // Olive Moss
];

export const CURATED_SYMBOLS: SymbolInfo[] = [
  // Broad US ETFs
  { symbol: "VTI", name: "Vanguard Total Stock Market ETF", category: "US ETF" },
  { symbol: "VOO", name: "Vanguard S&P 500 ETF", category: "US ETF" },
  { symbol: "SPY", name: "SPDR S&P 500 ETF Trust", category: "US ETF" },
  { symbol: "QQQ", name: "Invesco QQQ Trust (Nasdaq-100)", category: "US ETF" },
  { symbol: "VGT", name: "Vanguard Information Technology ETF", category: "US ETF" },
  { symbol: "IWM", name: "iShares Russell 2000 Small-Cap ETF", category: "US ETF" },
  { symbol: "VT", name: "Vanguard Total World Stock ETF", category: "US ETF" },
  { symbol: "XLK", name: "Technology Select Sector SPDR", category: "US ETF" },
  { symbol: "XLV", name: "Health Care Select Sector SPDR", category: "US ETF" },
  { symbol: "XLF", name: "Financial Select Sector SPDR", category: "US ETF" },
  { symbol: "XLE", name: "Energy Select Sector SPDR", category: "US ETF" },
  { symbol: "VNQ", name: "Vanguard Real Estate ETF", category: "US ETF" },
  { symbol: "SMH", name: "VanEck Semiconductor ETF", category: "US ETF" },

  // International ETFs
  { symbol: "VXUS", name: "Vanguard Total International Stock ETF", category: "Intl ETF" },
  { symbol: "VEA", name: "Vanguard FTSE Developed Markets ETF", category: "Intl ETF" },
  { symbol: "VWO", name: "Vanguard FTSE Emerging Markets ETF", category: "Intl ETF" },
  { symbol: "EFA", name: "iShares MSCI EAFE ETF", category: "Intl ETF" },
  { symbol: "EEM", name: "iShares MSCI Emerging Markets ETF", category: "Intl ETF" },

  // Bond ETFs
  { symbol: "BND", name: "Vanguard Total Bond Market ETF", category: "Bond ETF" },
  { symbol: "AGG", name: "iShares Core U.S. Aggregate Bond ETF", category: "Bond ETF" },
  { symbol: "TLT", name: "iShares 20+ Year Treasury Bond ETF", category: "Bond ETF" },
  { symbol: "IEF", name: "iShares 7-10 Year Treasury Bond ETF", category: "Bond ETF" },
  { symbol: "SHY", name: "iShares 1-3 Year Treasury Bond ETF", category: "Bond ETF" },
  { symbol: "SGOV", name: "iShares 0-3 Month Treasury Bond ETF", category: "Bond ETF" },
  { symbol: "TIP", name: "iShares TIPS Bond ETF", category: "Bond ETF" },
  { symbol: "LQD", name: "iShares Investment Grade Corporate Bond", category: "Bond ETF" },
  { symbol: "HYG", name: "iShares High Yield Corporate Bond", category: "Bond ETF" },

  // Dividend ETFs
  { symbol: "SCHD", name: "Schwab U.S. Dividend Equity ETF", category: "Dividend" },
  { symbol: "VYM", name: "Vanguard High Dividend Yield ETF", category: "Dividend" },
  { symbol: "VIG", name: "Vanguard Dividend Appreciation ETF", category: "Dividend" },
  { symbol: "DGRO", name: "iShares Core Dividend Growth ETF", category: "Dividend" },

  // Commodities
  { symbol: "GLD", name: "SPDR Gold Shares", category: "Commodity" },
  { symbol: "IAU", name: "iShares Gold Trust", category: "Commodity" },
  { symbol: "SLV", name: "iShares Silver Trust", category: "Commodity" },
  { symbol: "DBC", name: "Invesco DB Commodity Index", category: "Commodity" },

  // Crypto ETFs / Spot
  { symbol: "IBIT", name: "iShares Bitcoin Trust ETF", category: "Crypto" },
  { symbol: "BTC-USD", name: "Bitcoin USD", category: "Crypto" },
  { symbol: "ETH-USD", name: "Ethereum USD", category: "Crypto" },

  // Major Stocks
  { symbol: "AAPL", name: "Apple Inc.", category: "Stock" },
  { symbol: "MSFT", name: "Microsoft Corporation", category: "Stock" },
  { symbol: "NVDA", name: "NVIDIA Corporation", category: "Stock" },
  { symbol: "GOOGL", name: "Alphabet Inc.", category: "Stock" },
  { symbol: "AMZN", name: "Amazon.com Inc.", category: "Stock" },
  { symbol: "META", name: "Meta Platforms Inc.", category: "Stock" },
  { symbol: "TSLA", name: "Tesla Inc.", category: "Stock" },
  { symbol: "BRK-B", name: "Berkshire Hathaway Inc.", category: "Stock" },
  { symbol: "JPM", name: "JPMorgan Chase & Co.", category: "Stock" },
  { symbol: "V", name: "Visa Inc.", category: "Stock" },
  { symbol: "MA", name: "Mastercard Incorporated", category: "Stock" },
  { symbol: "UNH", name: "UnitedHealth Group", category: "Stock" },
  { symbol: "LLY", name: "Eli Lilly and Company", category: "Stock" },
  { symbol: "JNJ", name: "Johnson & Johnson", category: "Stock" },
  { symbol: "COST", name: "Costco Wholesale Corp.", category: "Stock" },
  { symbol: "WMT", name: "Walmart Inc.", category: "Stock" },
  { symbol: "PG", name: "Procter & Gamble Co.", category: "Stock" },
  { symbol: "KO", name: "The Coca-Cola Company", category: "Stock" },
  { symbol: "AVGO", name: "Broadcom Inc.", category: "Stock" },
  { symbol: "AMD", name: "Advanced Micro Devices", category: "Stock" },
  { symbol: "NFLX", name: "Netflix Inc.", category: "Stock" },
  { symbol: "CRM", name: "Salesforce Inc.", category: "Stock" },
  { symbol: "PLTR", name: "Palantir Technologies", category: "Stock" },
  { symbol: "TSM", name: "Taiwan Semiconductor Mfg.", category: "Stock" },
  { symbol: "ASML", name: "ASML Holding N.V.", category: "Stock" },
  { symbol: "NVO", name: "Novo Nordisk A/S", category: "Stock" },
];

export const POPULAR_QUICK_ADD = [
  "VTI",
  "QQQ",
  "SCHD",
  "BND",
  "GLD",
  "AAPL",
  "MSFT",
  "NVDA",
  "VXUS",
  "TLT",
];

export function getSymbolName(symbol: string): string {
  const found = CURATED_SYMBOLS.find(
    (item) => item.symbol.toUpperCase() === symbol.toUpperCase()
  );
  return found ? found.name : symbol.toUpperCase();
}

export function getSymbolCategory(symbol: string): string {
  const upper = symbol.toUpperCase();
  const found = CURATED_SYMBOLS.find((item) => item.symbol.toUpperCase() === upper);
  if (found) return found.category;
  if (/-USD$/.test(upper) || /^(IBIT|FBTC|GBTC|ETHE)$/.test(upper)) return "Crypto";
  if (/^(BND|AGG|TLT|IEF|SHY|SGOV|TIP|LQD|HYG|VGSH|VCIT)/.test(upper)) return "Bond ETF";
  if (/^(GLD|IAU|SLV|DBC|USO|UNG)/.test(upper)) return "Commodity";
  return "Stock";
}

export const BENCHMARK_TICKERS = [
  { symbol: "SPY", label: "S&P 500" },
  { symbol: "QQQ", label: "Nasdaq 100" },
  { symbol: "TLT", label: "20Y Treasury" },
  { symbol: "GLD", label: "Gold" },
  { symbol: "BND", label: "US Bonds" },
] as const;
