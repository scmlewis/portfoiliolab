# PortfolioLab

A modern visual portfolio builder, backtester, MPT optimizer, and Monte Carlo risk simulator built with **Next.js, TypeScript, and Tailwind CSS** — designed for instant zero-sleep hosting on **Vercel**.

## Highlights

- **Visual Portfolio Builder**: Search any stock or ETF ticker, add holdings with one click, and drag smooth allocation sliders — no raw JSON or complex forms.
- **Instant Client-Side Quant Engine**: Equity curves, S&P 500 (SPY) benchmark comparison, drawdowns, CAGR, Sharpe/Sortino ratios, and asset breakdowns recalculate in real time as you adjust weights.
- **Modern Portfolio Theory (MPT) Optimizer**: Compute Max Sharpe and Minimum Variance weights, inspect the Efficient Frontier & correlation matrix, and apply optimal weights to your sliders with one click.
- **Monte Carlo Risk Forecast**: Project 500–2,500 correlated paths 1–5 years ahead with a 10th–90th percentile wealth cone, probability of profit, and 95% Value at Risk (VaR/CVaR).
- **Strategy Comparison**: Side-by-side comparison of your Quarterly Rebalanced portfolio, Buy & Hold, Equal Weight, Momentum (20/50 MA), RSI Mean Reversion, and S&P 500.
- **Zero-Sleep Vercel Deployment**: Built with Next.js App Router + edge-cached Yahoo Finance API routes (`/api/market-data` and `/api/search`).

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to Vercel

1. Push this repository to GitHub.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Vercel automatically detects Next.js from `vercel.json` — click **Deploy** (no environment variables required).
