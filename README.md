# PortfolioLab

A visual portfolio builder, historical backtester, risk analytics suite, Modern Portfolio Theory (MPT) optimizer, and Monte Carlo simulator built with **Next.js 15, React 19, TypeScript, and Tailwind CSS v4** — designed for instant zero-sleep hosting on **Vercel**.

## Features

- **Visual Allocation Builder**: Search stocks and ETFs, pick from starter templates (*Three-Fund Core*, *Classic 60/40*, *Tech Growth*, *All-Weather*, *Dividend Quality*), adjust live allocation sliders with real-time dollar values, auto-fit to 100%, or equalize weights in one click.
- **Investment Parameters**: Configure starting capital, recurring monthly deposits (Dollar-Cost Averaging), and rebalancing frequency (*None*, *Monthly*, *Quarterly*, *Yearly*).
- **Overview & Backtesting**: Interactive equity curve, return %, and drawdown views over `6M`–`10Y` windows with S&P 500 (`SPY`) benchmark overlay, alpha readout, annualized return, max drawdown, Sharpe ratio, and per-holding performance breakdown.
- **Risk Analytics**: Market beta, Sortino and Calmar ratios, daily win rate, up/down market capture against the S&P 500, asset class exposure mix, and a monthly & annual returns heatmap.
- **MPT Optimizer**: Compute *Max Sharpe* and *Minimum Risk* portfolios from historical returns and covariance, inspect the Efficient Frontier and asset correlation matrix, and apply optimal weights directly to your holdings.
- **Monte Carlo Forecast**: Simulate 500–2,500 correlated market paths 1–5 years ahead with a bounded 10th–90th / 25th–75th percentile wealth cone, median projection, probability of profit, and 95% VaR / CVaR.
- **Strategy Comparison**: Compare *Quarterly Rebalanced*, *Buy & Hold*, *Equal Weight*, *Momentum*, *RSI Mean Reversion*, and *S&P 500* on identical historical dates with toggleable curves and a highlighted performance ledger.
- **Saved Portfolios & Themes**: Bookmark and reload custom portfolios locally via a slide-over drawer, with light/dark mode support and automatic system preference detection.

## Tech Stack

- **Framework**: Next.js 15 (App Router + Turbopack), React 19, TypeScript
- **Styling & Motion**: Tailwind CSS v4, Motion (`motion/react`), Phosphor Icons
- **Charts**: Recharts with custom interactive tooltips
- **Typography**: Plus Jakarta Sans & JetBrains Mono (tabular numerals)
- **Market Data**: Cached Yahoo Finance API routes (`/api/market-data` and `/api/search`) with simulated fallback if upstream data is unavailable

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── market-data/route.ts   # Historical price series endpoint
│   │   └── search/route.ts        # Live ticker & ETF search endpoint
│   ├── globals.css                # Design tokens, surfaces, and slider styling
│   ├── icon.svg                   # Branded app icon
│   ├── layout.tsx                 # Fonts, metadata, and theme bootstrap
│   └── page.tsx                   # Entry page
├── components/
│   ├── PortfolioWorkbench.tsx     # App shell, navigation, saved drawer, state
│   ├── PortfolioBuilder.tsx       # Holdings rail, templates, search, parameters
│   ├── OverviewTab.tsx            # Hero valuation, equity chart, holdings table
│   ├── AnalyticsTab.tsx           # Risk ratios, market capture, returns heatmap
│   ├── OptimizeTab.tsx            # MPT optimizer, efficient frontier, correlations
│   ├── MonteCarloTab.tsx          # Percentile wealth cone & VaR/CVaR metrics
│   └── CompareTab.tsx             # Multi-strategy comparison chart & ledger
└── lib/
    ├── format.ts                  # Currency, percentage, and date formatters
    ├── symbols.ts                 # Curated tickers, categories, and asset colors
    └── quant/
        ├── backtester.ts          # Portfolio & strategy backtesting engine
        ├── optimizer.ts           # Mean-variance optimization & frontier
        ├── monteCarlo.ts          # Correlated geometric Brownian motion simulator
        ├── presets.ts             # Starter portfolio templates
        └── types.ts               # Shared TypeScript interfaces
```

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server with Turbopack |
| `npm run build` | Build the production bundle |
| `npm run start` | Run the production server locally |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run Next.js ESLint checks |

## Deploy to Vercel

1. Push this repository to GitHub.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Vercel automatically detects Next.js from `vercel.json` — click **Deploy** (no environment variables required).

---

*Historical backtests and Monte Carlo simulations are for analytical and educational purposes only. Past performance does not guarantee future results.*
