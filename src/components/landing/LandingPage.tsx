import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  ChartBar,
  ChartLineUp,
  Database,
  GitDiff,
  LockSimple,
  ShareNetwork,
  Sliders,
  TrendUp,
  Waves,
} from "@phosphor-icons/react/dist/ssr";
import { PORTFOLIO_PRESETS } from "@/lib/quant/presets";
import { ASSET_COLORS } from "@/lib/symbols";
import { LandingNav } from "./LandingNav";
import { HeroPreview } from "./HeroPreview";
import { Reveal } from "./RevealMotion";

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "Assemble holdings",
    description:
      "Search stocks and ETFs, pick a starter template, or adjust live weight sliders with automatic 100% normalization.",
    icon: Sliders,
  },
  {
    number: "02",
    title: "Backtest history",
    description:
      "Evaluate growth, drawdowns, inflation-adjusted returns, and monthly DCA cash flows against the S&P 500.",
    icon: ChartLineUp,
  },
  {
    number: "03",
    title: "Optimize weights",
    description:
      "Plot the Efficient Frontier from historical covariance and apply Max Sharpe or Minimum Risk weights in one click.",
    icon: ChartBar,
  },
  {
    number: "04",
    title: "Stress-test futures",
    description:
      "Run correlated Monte Carlo simulations to inspect percentile wealth cones and 95% Value at Risk.",
    icon: Waves,
  },
];

const REBALANCE_LABELS: Record<string, string> = {
  never: "Buy & Hold",
  monthly: "Monthly Rebalance",
  quarterly: "Quarterly Rebalance",
  annually: "Annual Rebalance",
  threshold5: "5% Drift Band",
};

export function LandingPage() {
  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip flex flex-col app-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3.5 focus:py-2 focus:rounded-xl focus:bg-blue-600 focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to content
      </a>

      <LandingNav />

      <main id="main-content" className="flex-1">
        {/* Section 1: Asymmetric Split Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
                Local-First Portfolio Workbench
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight leading-[1.08] text-slate-950 dark:text-slate-50">
                Test every portfolio before you invest.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-[46ch]">
                Build custom allocations, backtest against real market data,
                optimize with Markowitz math, and simulate future wealth locally.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/app"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-600/20 transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                >
                  <span>Open Workbench</span>
                  <ArrowRight size={16} weight="bold" />
                </Link>

                <Link
                  href="/guide"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 bg-[var(--surface-card)] hover:bg-[var(--surface-subtle)] border border-[var(--border-strong)] transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                >
                  <span>Read the Guide</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <HeroPreview />
            </div>
          </div>
        </section>

        {/* Section 2: Capabilities Asymmetric Bento Grid (5 items = 5 exact cells) */}
        <section
          id="capabilities"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 border-t border-[var(--border-subtle)]"
        >
          <Reveal className="max-w-2xl mb-10 space-y-3">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
              Quantitative depth without spreadsheet friction
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[60ch]">
              Five connected analytical engines run right in your browser, turning
              raw ticker weights into clear risk and return evidence.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
            {/* Cell 1: MPT Optimizer with editorial visual */}
            <Reveal className="md:col-span-2 lg:col-span-7 surface-card rounded-2xl overflow-hidden flex flex-col justify-between">
              <div className="p-6 sm:p-7 space-y-2.5">
                <div className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <Sliders size={18} weight="duotone" />
                  <span className="text-xs font-semibold">MPT Optimizer</span>
                </div>
                <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                  Map the Efficient Frontier for your holdings
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-[56ch]">
                  Compute Max Sharpe and Minimum Risk allocations from historical
                  covariance matrices, inspect asset correlations, and apply
                  optimal weights in one click.
                </p>
              </div>
              <div className="relative h-52 sm:h-60 w-full border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
                <Image
                  src="/images/frontier-editorial.jpg"
                  alt="Abstract glass sculpture representing an Efficient Frontier curve"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover object-center dark:opacity-90"
                />
              </div>
            </Reveal>

            {/* Cell 2: Historical Backtesting (tinted accent card) */}
            <Reveal
              delay={0.06}
              className="md:col-span-1 lg:col-span-5 rounded-2xl border border-blue-200/70 dark:border-blue-900/50 bg-gradient-to-br from-blue-50/90 via-white to-slate-50 dark:from-blue-950/35 dark:via-[#111622] dark:to-[#111622] p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-xs"
            >
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <ChartLineUp size={18} weight="duotone" />
                  <span className="text-xs font-semibold">
                    Historical Backtesting
                  </span>
                </div>
                <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                  Equity curves, drawdowns, and DCA cash flows
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Test allocations across 6M to 10Y windows with recurring monthly
                  deposits, rebalancing schedules, and real CPI inflation
                  adjustment.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-blue-200/60 dark:border-blue-900/40">
                <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-[var(--border-subtle)] p-3.5">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Rebalancing
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Monthly, Quarterly, Drift
                  </p>
                </div>
                <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-[var(--border-subtle)] p-3.5">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Benchmarks
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    SPY, QQQ, VT, BND
                  </p>
                </div>
              </div>
            </Reveal>

            {/* Cell 3: Risk Analytics */}
            <Reveal
              delay={0.08}
              className="md:col-span-1 lg:col-span-4 surface-card rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <ChartBar size={18} weight="duotone" />
                  <span className="text-xs font-semibold">Risk Analytics</span>
                </div>
                <h3 className="text-lg font-bold tracking-tight text-slate-950 dark:text-slate-50">
                  Downside capture and return heatmaps
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Inspect Beta, Sortino, Calmar, upside and downside capture
                  ratios, rolling returns, and calendar-month performance grids.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--border-subtle)]">
                {["Beta", "Sortino", "Calmar", "Capture", "Heatmap"].map(
                  (tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--surface-subtle)] text-slate-700 dark:text-slate-300"
                    >
                      {tag}
                    </span>
                  )
                )}
              </div>
            </Reveal>

            {/* Cell 4: Strategy Comparison */}
            <Reveal
              delay={0.12}
              className="md:col-span-1 lg:col-span-4 surface-card rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2.5">
                <div className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <GitDiff size={18} weight="duotone" />
                  <span className="text-xs font-semibold">
                    Strategy Comparison
                  </span>
                </div>
                <h3 className="text-lg font-bold tracking-tight text-slate-950 dark:text-slate-50">
                  Side-by-side rules on identical dates
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Compare Quarterly Rebalanced, Buy and Hold, Equal Weight,
                  Momentum, and RSI Mean Reversion against your saved portfolios.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--border-subtle)]">
                {["Buy & Hold", "Equal Weight", "Momentum", "RSI"].map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--surface-subtle)] text-slate-700 dark:text-slate-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </Reveal>

            {/* Cell 5: Monte Carlo Forecast with editorial visual */}
            <Reveal
              delay={0.16}
              className="md:col-span-1 lg:col-span-4 surface-card rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div className="p-6 space-y-2.5">
                <div className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400">
                  <Waves size={18} weight="duotone" />
                  <span className="text-xs font-semibold">
                    Monte Carlo Forecast
                  </span>
                </div>
                <h3 className="text-lg font-bold tracking-tight text-slate-950 dark:text-slate-50">
                  Correlated future wealth cones
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Simulate up to 2,500 correlated market paths to measure median
                  outcomes, probability of profit, and 95% Value at Risk.
                </p>
              </div>
              <div className="relative h-36 w-full border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
                <Image
                  src="/images/montecarlo-editorial.jpg"
                  alt="Frosted glass wave ribbons illustrating Monte Carlo probability paths"
                  fill
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="object-cover object-center dark:opacity-90"
                />
              </div>
            </Reveal>
          </div>
        </section>

        {/* Section 3: Starter Templates Ledger (Interactive Direct Launch) */}
        <section
          id="templates"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 border-t border-[var(--border-subtle)]"
        >
          <Reveal className="max-w-2xl mb-10 space-y-3">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
              Start from a proven allocation model
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-[60ch]">
              Select any curated portfolio below to load its exact tickers and
              rebalancing schedule directly into the workbench.
            </p>
          </Reveal>

          <div className="surface-card rounded-2xl overflow-hidden divide-y divide-[var(--border-subtle)]">
            {PORTFOLIO_PRESETS.map((preset) => (
              <Link
                key={preset.id}
                href={`/app?preset=${preset.id}`}
                className="group grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-center px-5 py-5 sm:px-7 hover:bg-[var(--surface-subtle)]/75 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/40"
              >
                <div className="lg:col-span-4 space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-950 dark:text-slate-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {preset.name}
                    </h3>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300">
                      {REBALANCE_LABELS[preset.rebalance] ?? preset.rebalance}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {preset.tagline}
                  </p>
                </div>

                <div className="lg:col-span-7 space-y-2.5">
                  <div
                    className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--surface-subtle)]"
                    aria-hidden="true"
                  >
                    {preset.holdings.map((h, idx) => (
                      <div
                        key={h.symbol}
                        style={{
                          width: `${h.weight}%`,
                          backgroundColor:
                            ASSET_COLORS[idx % ASSET_COLORS.length],
                        }}
                        className="h-full first:rounded-l-full last:rounded-r-full"
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {preset.holdings.map((h, idx) => (
                      <span
                        key={h.symbol}
                        className="inline-flex items-center gap-1.5"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              ASSET_COLORS[idx % ASSET_COLORS.length],
                          }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {h.symbol}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {h.weight}%
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-1 flex lg:justify-end">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                    <span className="lg:sr-only">Load {preset.name}</span>
                    <ArrowUpRight size={17} weight="bold" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Section 4: Editorial 4-Step Process Strip (No Cards) */}
        <section
          id="workflow"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 border-t border-[var(--border-subtle)]"
        >
          <Reveal className="max-w-2xl mb-12 space-y-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
              How It Works
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
              From raw ticker list to stress-tested plan
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {WORKFLOW_STEPS.map((item, index) => {
              const Icon = item.icon;
              return (
                <Reveal
                  key={item.number}
                  delay={index * 0.06}
                  className="border-t border-[var(--border-strong)] pt-5 space-y-3"
                >
                  <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {item.number}
                    </span>
                    <Icon
                      size={18}
                      weight="duotone"
                      className="text-blue-600 dark:text-blue-400"
                    />
                  </div>
                  <h3 className="text-base font-bold text-slate-950 dark:text-slate-50">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* Section 5: Architecture & Privacy Proof Band */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/75 p-7 sm:p-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="space-y-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <LockSimple size={18} weight="duotone" />
                </div>
                <h3 className="text-base font-bold text-slate-950 dark:text-slate-50">
                  No accounts required
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  All backtesting, optimization, and simulation math runs
                  directly in your browser. Saved portfolios remain in local
                  storage on your device.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <Database size={18} weight="duotone" />
                </div>
                <h3 className="text-base font-bold text-slate-950 dark:text-slate-50">
                  Live market history
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Pulls cached Yahoo Finance price series and ticker search for
                  stocks, ETFs, bonds, and commodities with automatic fallback.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] flex items-center justify-center text-blue-600 dark:text-blue-400">
                  <ShareNetwork size={18} weight="duotone" />
                </div>
                <h3 className="text-base font-bold text-slate-950 dark:text-slate-50">
                  Instant link sharing
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Copy a single URL that encodes your exact holdings, capital,
                  rebalancing frequency, and benchmark so anyone can inspect it.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 6: Focused Closing CTA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20 sm:pb-24">
          <Reveal className="surface-elevated rounded-2xl p-8 sm:p-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                Ready to test your allocation?
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Launch the workbench with live market data, zero sign-up walls,
                and full control over every weight.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/app"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-600/20 transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              >
                <span>Open Workbench</span>
                <ArrowRight size={16} weight="bold" />
              </Link>
              <Link
                href="/guide"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
              >
                <span>Read the Guide</span>
              </Link>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--surface-card)]/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center shrink-0">
              <TrendUp size={15} weight="bold" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
              PortfolioLab
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl">
            Historical backtests and Monte Carlo simulations are for analytical
            and educational purposes only. Past performance does not guarantee
            future results.
          </p>

          <div className="flex items-center gap-5 text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
            <Link
              href="/app"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              Workbench
            </Link>
            <Link
              href="/guide"
              className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              Guide
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
