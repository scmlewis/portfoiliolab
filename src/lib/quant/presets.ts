import { PortfolioPreset } from "./types";

export const PORTFOLIO_PRESETS: PortfolioPreset[] = [
  {
    id: "boglehead",
    name: "Three-Fund Core",
    tagline: "US + International equities with bonds & gold ballast",
    rebalance: "quarterly",
    holdings: [
      { symbol: "VTI", weight: 50 },
      { symbol: "VXUS", weight: 20 },
      { symbol: "BND", weight: 20 },
      { symbol: "GLD", weight: 10 },
    ],
  },
  {
    id: "classic-60-40",
    name: "Classic 60/40",
    tagline: "Time-tested S&P 500 and total bond market blend",
    rebalance: "quarterly",
    holdings: [
      { symbol: "VOO", weight: 60 },
      { symbol: "BND", weight: 40 },
    ],
  },
  {
    id: "tech-growth",
    name: "Tech Growth",
    tagline: "High-conviction Nasdaq & megacap technology leaders",
    rebalance: "quarterly",
    holdings: [
      { symbol: "QQQ", weight: 40 },
      { symbol: "NVDA", weight: 20 },
      { symbol: "MSFT", weight: 20 },
      { symbol: "AAPL", weight: 20 },
    ],
  },
  {
    id: "all-weather",
    name: "All-Weather",
    tagline: "Diversified across stocks, treasuries, and gold",
    rebalance: "annually",
    holdings: [
      { symbol: "VTI", weight: 30 },
      { symbol: "TLT", weight: 40 },
      { symbol: "IEF", weight: 15 },
      { symbol: "GLD", weight: 15 },
    ],
  },
  {
    id: "dividend-income",
    name: "Dividend Quality",
    tagline: "Quality dividend growers paired with short treasuries",
    rebalance: "quarterly",
    holdings: [
      { symbol: "SCHD", weight: 45 },
      { symbol: "VIG", weight: 35 },
      { symbol: "BND", weight: 20 },
    ],
  },
];
