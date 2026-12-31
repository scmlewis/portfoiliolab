"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkSimple,
  BookOpen,
  ChartBar,
  ChartLineUp,
  CheckCircle,
  Command,
  Database,
  GitDiff,
  Info,
  LockSimple,
  Moon,
  Scales,
  ShareNetwork,
  Sliders,
  Sparkle,
  Sun,
  TrendUp,
  WarningCircle,
  Waves,
} from "@phosphor-icons/react";

const THEME_KEY = "portfoliolab_theme";

const WALKTHROUGH_STEPS = [
  {
    step: "01",
    title: "Build & weight your portfolio",
    tab: "Portfolio Builder",
    icon: Sliders,
    description:
      "Search any ETF or stock ticker, pick a starter template (like Three-Fund Core or Classic 60/40), or bulk-import a list of holdings. Drag allocation sliders and use Equalize or Auto-fit to snap weights cleanly to 100%.",
    tip: "Set your starting capital, optional monthly contribution or withdrawal (DCA), time horizon, and rebalancing schedule right from the left panel.",
  },
  {
    step: "02",
    title: "Backtest & inspect risk",
    tab: "Overview & Analytics",
    icon: ChartLineUp,
    description:
      "See how your portfolio would have grown against a benchmark like the S&P 500 (SPY). Switch to Analytics for Beta, Alpha, Sortino, Calmar, upside/downside capture, monthly return heatmaps, rolling returns, and historical crisis stress tests.",
    tip: "Toggle Real (inflation-adjusted) mode to view purchasing power after a 2.8% annual CPI deflator.",
  },
  {
    step: "03",
    title: "Optimize on the Efficient Frontier",
    tab: "Optimize",
    icon: ChartBar,
    description:
      "Run Modern Portfolio Theory (Markowitz) optimization on your current holdings to plot the Efficient Frontier and compare your allocation against the Max Sharpe (best risk-adjusted) and Minimum Risk portfolios.",
    tip: "Click Apply on either suggested allocation to immediately load those weights into your workbench.",
  },
  {
    step: "04",
    title: "Forecast & compare strategies",
    tab: "Forecast & Compare",
    icon: Waves,
    description:
      "Project thousands of correlated future paths with Monte Carlo simulation to inspect 10th–90th percentile wealth outcomes and 95% Value at Risk. Then open Compare to benchmark your portfolio side-by-side against presets or saved strategies.",
    tip: "Use the Share button to copy a URL containing your exact holdings and settings — no account needed.",
  },
];

const METRICS_GLOSSARY = [
  {
    term: "CAGR",
    badge: "Return",
    summary:
      "Compound Annual Growth Rate — the smoothed annual rate of return over the selected period, accounting for compounding.",
  },
  {
    term: "Volatility (Std Dev)",
    badge: "Risk",
    summary:
      "Annualized standard deviation of daily returns. Higher volatility means wider day-to-day swings around the average return.",
  },
  {
    term: "Sharpe Ratio",
    badge: "Risk-Adjusted",
    summary:
      "Excess return above a 4.0% annualized risk-free rate divided by total volatility. Higher values indicate more return per unit of risk.",
  },
  {
    term: "Sortino Ratio",
    badge: "Downside Risk",
    summary:
      "Similar to Sharpe, but only penalizes downside volatility (negative return days) rather than upside swings.",
  },
  {
    term: "Max Drawdown",
    badge: "Tail Risk",
    summary:
      "The largest peak-to-trough percentage drop during the backtest window — useful for gauging worst-case historical pain.",
  },
  {
    term: "Calmar Ratio",
    badge: "Risk-Adjusted",
    summary:
      "Annualized return (CAGR) divided by the absolute value of Max Drawdown. Rewards steady growth with shallower drawdowns.",
  },
  {
    term: "Beta & Alpha",
    badge: "Benchmark",
    summary:
      "Beta measures sensitivity to your chosen benchmark (1.0 moves in line with the market). Alpha estimates excess return beyond what Beta alone predicts.",
  },
  {
    term: "95% Value at Risk (VaR)",
    badge: "Forecast",
    summary:
      "The 5th-percentile outcome in the Monte Carlo forecast — a threshold that 95% of simulated future paths finish above.",
  },
];

const CONTROLS_GUIDE = [
  {
    title: "Rebalancing Modes",
    icon: Scales,
    items: [
      {
        label: "Never (Buy & Hold)",
        detail: "Weights drift naturally as winners grow faster than laggards.",
      },
      {
        label: "Monthly / Quarterly / Annually",
        detail:
          "Resets holdings back to target weights every 21, 63, or 252 trading days.",
      },
      {
        label: "±5% Drift Threshold",
        detail:
          "Opportunistically rebalances only when any asset drifts more than 5 percentage points from its target weight.",
      },
    ],
  },
  {
    title: "Cash Flows & Inflation",
    icon: TrendUp,
    items: [
      {
        label: "Monthly DCA / Withdrawal",
        detail:
          "Adds or withdraws a fixed dollar amount every 21 trading days across both historical backtests and Monte Carlo forecasts.",
      },
      {
        label: "Real (Inflation-Adjusted)",
        detail:
          "Deflates nominal portfolio values at a 2.8% annual baseline CPI rate so you can evaluate real purchasing power.",
      },
      {
        label: "Common-Date Alignment",
        detail:
          "All assets and the benchmark are aligned to their shared trading dates; newer ETFs automatically set the earliest start date.",
      },
    ],
  },
];

const TRY_EXAMPLES = [
  {
    label: "Classic 60/40 (5Y Quarterly)",
    description: "VTI 60% · BND 40% · $100k start",
    href: "/?p=VTI:60,BND:40&cap=100000&r=5y&reb=quarterly",
  },
  {
    label: "All-Weather Core + $500/mo DCA",
    description: "VTI 50% · VXUS 20% · BND 20% · GLD 10% · ±5% drift band",
    href: "/?p=VTI:50,VXUS:20,BND:20,GLD:10&cap=100000&dca=500&r=10y&reb=threshold5",
  },
  {
    label: "Tech Growth vs. QQQ (3Y)",
    description: "QQQ 50% · VTI 30% · TLT 20% · Benchmarked to QQQ",
    href: "/?p=QQQ:50,VTI:30,TLT:20&cap=100000&r=3y&reb=quarterly&bm=QQQ",
  },
];

export function GuidePage() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    const dark = savedTheme ? savedTheme === "dark" : prefersDark;
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip flex flex-col app-canvas">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-white/80 dark:bg-[#090c12]/80 backdrop-blur-xl">
        <div className="max-w-[1080px] w-full mx-auto h-14 sm:h-15 px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded-lg"
            >
              <div className="w-8 h-8 rounded-[10px] bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center shadow-sm shadow-blue-600/20 shrink-0">
                <TrendUp size={17} weight="bold" />
              </div>
              <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                PortfolioLab
              </span>
            </Link>
            <span className="hidden sm:inline-block h-4 w-px bg-slate-200 dark:bg-slate-800" />
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <BookOpen size={14} weight="duotone" />
              Guide &amp; Methodology
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-all active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <ArrowLeft size={14} weight="bold" />
              <span className="sm:hidden">Workbench</span>
              <span className="hidden sm:inline">Open Workbench</span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                isDark ? "Switch to light mode" : "Switch to dark mode"
              }
              className="w-8 h-8 sm:w-8.5 sm:h-8.5 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-200 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border-subtle)] transition-all active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              {isDark ? (
                <Sun size={16} weight="duotone" />
              ) : (
                <Moon size={16} weight="duotone" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1080px] w-full mx-auto px-4 sm:px-8 pt-8 pb-16 space-y-12">
        {/* Hero Section */}
        <section className="surface-card rounded-2xl p-6 sm:p-8 bg-gradient-to-br from-blue-50/70 via-white to-white dark:from-blue-950/30 dark:via-[#111622] dark:to-[#111622]">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-100/80 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/50">
              <Sparkle size={12} weight="fill" />
              <span>Documentation &amp; Quantitative Methodology</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              How PortfolioLab works
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              PortfolioLab is an interactive portfolio workbench for building,
              backtesting, optimizing, and stress-testing ETF and stock
              allocations directly in your browser. Here is a quick walkthrough
              of every tool, what each metric means, and the exact math behind
              the charts.
            </p>
          </div>

          {/* Section Jump Links */}
          <nav
            aria-label="Guide sections"
            className="mt-6 flex flex-wrap items-center gap-2"
          >
            {[
              { href: "#walkthrough", label: "1. Quick-Start Walkthrough" },
              { href: "#metrics", label: "2. Metrics & Controls" },
              { href: "#shortcuts", label: "3. Power Features" },
              { href: "#methodology", label: "4. Methodology & Data" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#181f2e] border border-[var(--border-subtle)] hover:border-blue-500/40 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </section>

        {/* Section 1: 4-Step Walkthrough */}
        <section id="walkthrough" className="scroll-mt-20 space-y-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Step-by-step
            </p>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-0.5">
              Quick-Start Walkthrough
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Every change you make in the Portfolio Builder recalculates all
              five tabs in real time.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {WALKTHROUGH_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <Icon size={17} weight="duotone" />
                        </span>
                        <span className="text-[11px] font-mono font-semibold text-slate-400 dark:text-slate-500">
                          STEP {item.step}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300">
                        {item.tab}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-50">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[var(--surface-subtle)]/80 border border-[var(--border-subtle)] px-3 py-2.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-2">
                    <CheckCircle
                      size={14}
                      weight="fill"
                      className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                    />
                    <span>{item.tip}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Try in Workbench Quick Links */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Try an interactive example
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Launch a pre-configured portfolio straight into the workbench.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {TRY_EXAMPLES.map((ex) => (
                <Link
                  key={ex.label}
                  href={ex.href}
                  className="group rounded-xl border border-[var(--border-subtle)] hover:border-blue-500/40 bg-[var(--surface-bg)]/60 hover:bg-white dark:hover:bg-[#161d2c] p-3.5 transition-all flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors flex items-center justify-between gap-2">
                      <span>{ex.label}</span>
                      <ArrowRight
                        size={13}
                        className="shrink-0 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all"
                      />
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                      {ex.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Section 2: Metrics & Controls Cheat Sheet */}
        <section id="metrics" className="scroll-mt-20 space-y-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Plain-English Glossary
            </p>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-0.5">
              Metrics &amp; Simulation Controls
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              What the key numbers on the Overview, Analytics, and Forecast tabs
              mean.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {METRICS_GLOSSARY.map((m) => (
              <div
                key={m.term}
                className="surface-card rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-50">
                    {m.term}
                  </h3>
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400 shrink-0">
                    {m.badge}
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {m.summary}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CONTROLS_GUIDE.map((group) => {
              const Icon = group.icon;
              return (
                <div
                  key={group.title}
                  className="surface-card rounded-2xl p-5 space-y-3.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[var(--surface-subtle)] text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Icon size={15} weight="duotone" />
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      {group.title}
                    </h3>
                  </div>

                  <dl className="space-y-3">
                    {group.items.map((item) => (
                      <div key={item.label} className="space-y-0.5">
                        <dt className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {item.label}
                        </dt>
                        <dd className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {item.detail}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: Power Features & Shortcuts */}
        <section id="shortcuts" className="scroll-mt-20 space-y-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Workflow Tips
            </p>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-0.5">
              Power Features &amp; Shortcuts
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="surface-card rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-xl bg-[var(--surface-subtle)] text-slate-700 dark:text-slate-200 flex items-center justify-center">
                  <Command size={16} weight="duotone" />
                </span>
                <kbd className="px-2 py-0.5 rounded-md bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  ⌘K / Ctrl+K
                </kbd>
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 pt-1">
                Quick Command Palette
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Press <span className="font-mono">⌘K</span> (or{" "}
                <span className="font-mono">Ctrl+K</span>) anywhere in the
                workbench to search tickers, switch templates, jump between
                tabs, or equalize weights from your keyboard.
              </p>
            </div>

            <div className="surface-card rounded-2xl p-5 space-y-2">
              <span className="w-8 h-8 rounded-xl bg-[var(--surface-subtle)] text-slate-700 dark:text-slate-200 flex items-center justify-center">
                <ShareNetwork size={16} weight="duotone" />
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 pt-1">
                Shareable URLs
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Clicking <strong>Share</strong> encodes your exact tickers,
                weights, capital, DCA, time range, rebalancing mode, and
                benchmark directly into the URL so anyone can open your exact
                setup.
              </p>
            </div>

            <div className="surface-card rounded-2xl p-5 space-y-2">
              <span className="w-8 h-8 rounded-xl bg-[var(--surface-subtle)] text-slate-700 dark:text-slate-200 flex items-center justify-center">
                <BookmarkSimple size={16} weight="duotone" />
              </span>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 pt-1">
                Saved Portfolios &amp; Compare
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Bookmark up to 20 custom allocations in your browser and select
                any of them inside the{" "}
                <span className="inline-flex items-center gap-0.5 font-semibold text-slate-700 dark:text-slate-200">
                  <GitDiff size={12} /> Compare
                </span>{" "}
                tab to pit strategies against one another.
              </p>
            </div>
          </div>
        </section>

        {/* Section 4: Methodology, Data Sources & Disclaimer */}
        <section id="methodology" className="scroll-mt-20 space-y-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Under the Hood
            </p>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-0.5">
              Methodology, Data Sources &amp; Privacy
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Database size={15} weight="duotone" />
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Market Data &amp; Fallback Feed
                </h3>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-4">
                <li>
                  <strong>Adjusted Close Prices:</strong> Historical daily data
                  is fetched from Yahoo Finance using split- and
                  dividend-adjusted close prices (cached for 1 hour).
                </li>
                <li>
                  <strong>Simulated Feed Fallback:</strong> If live market data
                  is temporarily unreachable for a ticker, PortfolioLab falls
                  back to a deterministic synthetic price series and switches
                  the header status dot from{" "}
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Live market data
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    Simulated feed
                  </span>
                  .
                </li>
                <li>
                  <strong>Historical Stress Tests:</strong> Crisis cards
                  automatically evaluate any major market drawdown (2008 GFC,
                  2011 Debt Crisis, 2018 Q4, 2020 COVID-19, 2022 Rate Bear, 2025
                  Tariff Selloff) that overlaps your selected backtest window.
                </li>
              </ul>
            </div>

            <div className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Info size={15} weight="duotone" />
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Quantitative Assumptions
                </h3>
              </div>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-4">
                <li>
                  <strong>Calendar Conventions:</strong> 252 trading days per
                  year (21 trading days per month) and a{" "}
                  <span className="font-mono">4.0%</span> annualized risk-free
                  rate for Sharpe &amp; Sortino ratios.
                </li>
                <li>
                  <strong>MPT Optimization:</strong> Long-only Markowitz
                  mean-variance optimization (
                  <span className="font-mono">w ≥ 0, Σw = 1</span>) solved via
                  projected gradient descent onto the probability simplex using
                  historical annualized means and covariance.
                </li>
                <li>
                  <strong>Monte Carlo Forecast:</strong> Multi-asset correlated
                  daily simulations using Cholesky decomposition of the
                  historical covariance matrix with Box-Muller normal draws,
                  including monthly cash flows and optional 2.8% inflation
                  deflation.
                </li>
              </ul>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="surface-card rounded-2xl p-5 flex items-start gap-3">
              <span className="w-8 h-8 rounded-xl bg-[var(--surface-subtle)] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                <LockSimple size={16} weight="duotone" />
              </span>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Local-First Privacy
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  No account or sign-in is required. Saved portfolios and theme
                  preferences are stored exclusively in your browser&apos;s{" "}
                  <span className="font-mono">localStorage</span>, and all
                  backtesting, optimization, and Monte Carlo math runs locally
                  on your device.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/25 p-5 flex items-start gap-3">
              <WarningCircle
                size={18}
                weight="fill"
                className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                  Educational Use Only
                </h3>
                <p className="text-xs text-amber-900/85 dark:text-amber-200/80 leading-relaxed">
                  PortfolioLab is provided for educational and research purposes
                  only and does not constitute investment, tax, or financial
                  advice. Backtests and Monte Carlo simulations do not account
                  for taxes, brokerage commissions, or slippage, and past
                  performance does not guarantee future results.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
