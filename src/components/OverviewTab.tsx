"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  CaretDown,
  CaretUp,
  ChartLineUp,
  DownloadSimple,
  Info,
  WarningCircle,
} from "@phosphor-icons/react";
import { BacktestResult, TimeRange } from "@/lib/quant/types";
import { BENCHMARK_TICKERS } from "@/lib/symbols";
import { formatCurrency, formatDateShort, formatPct } from "@/lib/format";
import { AnimatedNumber } from "./ui/AnimatedNumber";
import { MetricInfo } from "./ui/MetricInfo";
import { Sparkline } from "./ui/Sparkline";

interface OverviewTabProps {
  result: BacktestResult | null;
  isLoading: boolean;
  range: TimeRange;
  onRangeChange: (r: TimeRange) => void;
  benchmarkSymbol: string;
  benchmarkLabel: string;
  onBenchmarkChange: (symbol: string) => void;
}

type ChartView = "value" | "return" | "drawdown";
type BreakdownSortKey =
  | "symbol"
  | "weightPct"
  | "totalReturnPct"
  | "annualReturnPct"
  | "maxDrawdownPct";

const TIME_RANGES: Array<{ value: TimeRange; label: string }> = [
  { value: "6mo", label: "6M" },
  { value: "1y", label: "1Y" },
  { value: "3y", label: "3Y" },
  { value: "5y", label: "5Y" },
  { value: "10y", label: "10Y" },
  { value: "max", label: "Max" },
];

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

function OverviewTooltip({
  active,
  payload,
  label,
  chartView,
  benchmarkLabel,
  benchmarkSymbol,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  chartView: ChartView;
  benchmarkLabel: string;
  benchmarkSymbol: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="surface-elevated rounded-xl px-3.5 py-2.5 text-xs min-w-[185px]">
      <div className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2 pb-1.5 border-b border-[var(--border-subtle)]">
        {label}
      </div>
      <div className="space-y-1.5">
        {payload.map((entry) => {
          const val = Number(entry.value ?? 0);
          const displayLabel =
            entry.name === "portfolio"
              ? "Your portfolio"
              : entry.name === "invested"
              ? "Contributed"
              : `${benchmarkLabel} (${benchmarkSymbol})`;
          const formatted =
            chartView === "value" ? formatCurrency(val) : formatPct(val);
          return (
            <div
              key={entry.name}
              className="flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                {displayLabel}
              </span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-50">
                {formatted}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OverviewTab({
  result,
  isLoading,
  range,
  onRangeChange,
  benchmarkSymbol,
  benchmarkLabel,
  onBenchmarkChange,
}: OverviewTabProps) {
  const [chartView, setChartView] = useState<ChartView>("value");
  const [useLogScale, setUseLogScale] = useState<boolean>(false);
  const [showBenchmark, setShowBenchmark] = useState(true);
  const [sortKey, setSortKey] = useState<BreakdownSortKey>("weightPct");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [showAllHoldings, setShowAllHoldings] = useState(false);

  const handleExportCsv = () => {
    if (!result) return;
    const headers = [
      "Date",
      "Portfolio Value",
      "Contributed",
      "Portfolio Return %",
      "Portfolio Drawdown %",
      `${benchmarkSymbol} Value`,
      `${benchmarkSymbol} Return %`,
    ];
    const rows = result.equityCurve.map((pt) => [
      pt.date,
      pt.value.toFixed(2),
      pt.invested.toFixed(2),
      pt.returnPct.toFixed(2),
      pt.drawdownPct.toFixed(2),
      pt.benchmarkValue !== undefined ? pt.benchmarkValue.toFixed(2) : "",
      pt.benchmarkReturnPct !== undefined
        ? pt.benchmarkReturnPct.toFixed(2)
        : "",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `portfoliolab-${range}-${result.metrics.startDate}-to-${result.metrics.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSort = (key: BreakdownSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir(key === "symbol" ? "asc" : "desc");
    }
  };

  const sortedBreakdown = useMemo(() => {
    const rows = result?.assetBreakdown ?? [];
    return [...rows].sort((a, b) => {
      if (sortKey === "symbol") {
        return sortDir === "asc"
          ? a.symbol.localeCompare(b.symbol)
          : b.symbol.localeCompare(a.symbol);
      }
      const diff = a[sortKey] - b[sortKey];
      return sortDir === "asc" ? diff : -diff;
    });
  }, [result?.assetBreakdown, sortKey, sortDir]);

  const visibleBreakdown =
    showAllHoldings || sortedBreakdown.length <= 8
      ? sortedBreakdown
      : sortedBreakdown.slice(0, 8);

  if (isLoading && !result) {
    return (
      <div className="space-y-6">
        <div className="surface-card rounded-2xl p-6 space-y-6 animate-pulse">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-2.5">
              <div className="h-3 w-36 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-10 w-56 rounded-lg bg-slate-200 dark:bg-slate-800" />
            </div>
            <div className="flex gap-6">
              <div className="h-10 w-20 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-10 w-20 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-10 w-16 rounded-lg bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
          <div className="h-[340px] rounded-xl bg-slate-100 dark:bg-slate-800/50" />
        </div>
        <div className="surface-card rounded-2xl p-6 h-52 animate-pulse bg-slate-100/50 dark:bg-slate-900/50" />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="surface-card rounded-2xl border-dashed p-16 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] flex items-center justify-center mx-auto mb-3.5 text-slate-400 dark:text-slate-500">
          <ChartLineUp size={24} weight="duotone" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Add a holding to preview performance
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm mx-auto leading-relaxed">
          Search a stock or ETF on the left, or choose a starter template to
          inspect historical returns and risk metrics.
        </p>
      </div>
    );
  }

  const { metrics, equityCurve, assetBreakdown } = result;
  const isPositive = metrics.totalGainDollars >= 0;
  const hasDca = metrics.monthlyContribution > 0;
  const isWithdrawing = metrics.monthlyContribution < 0;
  const canUseLog =
    chartView === "value" &&
    equityCurve.every(
      (pt) =>
        pt.value > 0 &&
        (!showBenchmark || pt.benchmarkValue === undefined || pt.benchmarkValue > 0)
    );
  const effectiveLog = useLogScale && canUseLog;
  const benchmarkDelta =
    metrics.benchmarkTotalReturnPct !== undefined
      ? metrics.totalReturnPct - metrics.benchmarkTotalReturnPct
      : null;

  return (
    <div className="space-y-6">
      {/* Primary Hero Performance Canvas */}
      <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-6">
        {/* Hero Valuation & Summary KPIs */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Portfolio value</span>
              {hasDca && (
                <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                  · {formatCurrency(metrics.totalInvested)} contributed
                </span>
              )}
              {isWithdrawing && (
                <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                  · {formatCurrency(Math.abs(metrics.monthlyContribution))}/mo withdrawn
                </span>
              )}
              {metrics.inflationAdjusted && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/45 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                  Real ({metrics.annualInflationPct}% CPI)
                </span>
              )}
              {metrics.moneyWeightedReturnPct !== undefined && (
                <span
                  title="Money-weighted annualized return (IRR) accounting for cashflow timing"
                  className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300"
                >
                  IRR {formatPct(metrics.moneyWeightedReturnPct)}/yr
                </span>
              )}
            </div>

            {metrics.depletedDate && (
              <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/45 border border-red-500/25 text-[11px] font-semibold text-red-700 dark:text-red-300">
                <WarningCircle size={13} weight="fill" />
                Portfolio depleted on {metrics.depletedDate} under current withdrawal rate
              </div>
            )}

            <div className="mt-2 flex items-baseline gap-3 flex-wrap">
              <AnimatedNumber
                value={metrics.finalValue}
                format={(v) => formatCurrency(v)}
                className="font-mono text-3xl sm:text-[42px] leading-none font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-50"
              />

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-xs font-bold tabular-nums ${
                  isPositive
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                }`}
              >
                {isPositive ? (
                  <ArrowUpRight size={14} weight="bold" />
                ) : (
                  <ArrowDownRight size={14} weight="bold" />
                )}
                <AnimatedNumber
                  value={metrics.totalGainDollars}
                  format={(v) => `${v >= 0 ? "+" : ""}${formatCurrency(v)}`}
                />{" "}
                (
                <AnimatedNumber
                  value={metrics.totalReturnPct}
                  format={(v) => formatPct(v)}
                />
                )
              </span>

              {benchmarkDelta !== null && (
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      benchmarkDelta >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {formatPct(benchmarkDelta)}
                  </span>{" "}
                  vs {benchmarkLabel}
                </span>
              )}
            </div>
          </div>

          {/* 3 Quiet High-Signal KPIs */}
          <div className="grid grid-cols-3 w-full sm:w-auto sm:flex items-center divide-x divide-[var(--border-subtle)] bg-[var(--surface-bg)] rounded-xl border border-[var(--border-subtle)] px-1 py-2.5 sm:py-2">
            <div className="px-2.5 sm:px-4 text-center sm:text-right">
              <div className="inline-flex items-center justify-center sm:justify-end gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                <span>Annualized</span>
                <MetricInfo
                  label="Annualized return (CAGR)"
                  description="The steady yearly growth rate required to reach your final value over this period, smoothed across compounding."
                  benchmark="S&P 500 long-term avg: ~10%/yr"
                  align="left"
                />
              </div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-slate-50">
                <AnimatedNumber
                  value={metrics.annualReturnPct}
                  format={(v) => formatPct(v)}
                />
              </div>
            </div>
            <div className="px-2.5 sm:px-4 text-center sm:text-right">
              <div className="inline-flex items-center justify-center sm:justify-end gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                <span className="truncate">Max DD</span>
                <MetricInfo
                  label="Maximum drawdown"
                  description="The largest peak-to-trough drop experienced during this window. Measures worst-case historical pain."
                  benchmark="Lower is smoother; -15% to -35% is typical for equities"
                />
              </div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-red-600 dark:text-red-400">
                <AnimatedNumber
                  value={metrics.maxDrawdownPct}
                  format={(v) => `-${v.toFixed(1)}%`}
                />
              </div>
            </div>
            <div className="px-2.5 sm:px-4 text-center sm:text-right">
              <div className="inline-flex items-center justify-center sm:justify-end gap-1 text-[11px] text-slate-400 dark:text-slate-500">
                <span>Sharpe</span>
                <MetricInfo
                  label="Sharpe ratio"
                  description="Excess return earned per unit of total volatility. Higher values mean better risk-adjusted efficiency."
                  benchmark="> 1.0 strong · > 1.5 very strong"
                  align="right"
                />
              </div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-slate-50">
                <AnimatedNumber
                  value={metrics.sharpeRatio}
                  format={(v) => v.toFixed(2)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Chart Controls Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-4 border-t border-[var(--border-subtle)]">
          {/* Timeframe Pills */}
          <div className="grid grid-cols-6 sm:inline-flex items-center gap-0.5 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
            {TIME_RANGES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => onRangeChange(t.value)}
                className={`px-2.5 py-1.5 sm:py-1 rounded-lg text-xs font-mono font-semibold text-center transition-all cursor-pointer ${
                  range === t.value
                    ? "bg-white dark:bg-[#1e2638] text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
            {/* Switchable Benchmark Pill */}
            <div
              className={`inline-flex items-center rounded-xl border transition-all shrink-0 ${
                showBenchmark
                  ? "border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/35 text-blue-700 dark:text-blue-300"
                  : "border-[var(--border-subtle)] bg-transparent text-slate-500 dark:text-slate-400"
              }`}
            >
              <button
                type="button"
                role="switch"
                aria-checked={showBenchmark}
                aria-label={`Toggle ${benchmarkLabel} benchmark`}
                onClick={() => setShowBenchmark((s) => !s)}
                className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <span
                  className={`w-2 h-2 rounded-full transition-colors ${
                    showBenchmark
                      ? "bg-blue-600 dark:bg-blue-400"
                      : "bg-slate-300 dark:bg-slate-600"
                  }`}
                />
                <span className="sr-only">Toggle benchmark</span>
              </button>
              <select
                aria-label="Select benchmark"
                value={benchmarkSymbol}
                onChange={(e) => {
                  onBenchmarkChange(e.target.value);
                  if (!showBenchmark) setShowBenchmark(true);
                }}
                className="bg-transparent pr-2 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer dark:bg-transparent"
              >
                {BENCHMARK_TICKERS.map((b) => (
                  <option
                    key={b.symbol}
                    value={b.symbol}
                    className="bg-white dark:bg-[#111622] text-slate-900 dark:text-slate-100"
                  >
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Linear / Log Scale Toggle (Value view only) */}
            {chartView === "value" && (
              <button
                type="button"
                disabled={!canUseLog}
                aria-pressed={effectiveLog}
                onClick={() => setUseLogScale((v) => !v)}
                title="Toggle logarithmic Y-axis scale for multi-year compounding"
                className={`px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold border transition-all disabled:opacity-40 cursor-pointer ${
                  effectiveLog
                    ? "border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/35 text-blue-700 dark:text-blue-300"
                    : "border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {effectiveLog ? "Log" : "Linear"}
              </button>
            )}

            {/* Segmented Chart Mode */}
            <div className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs">
              {(
                [
                  { id: "value", label: "Value" },
                  { id: "return", label: "Return %" },
                  { id: "drawdown", label: "Drawdown" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartView(tab.id)}
                  className={`px-2 sm:px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                    chartView === tab.id
                      ? "bg-white dark:bg-[#1e2638] text-slate-900 dark:text-slate-50 shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* One-click CSV Export */}
            <button
              type="button"
              onClick={handleExportCsv}
              title="Export equity curve to CSV"
              aria-label="Export equity curve to CSV"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition-all active:scale-[0.98] cursor-pointer"
            >
              <DownloadSimple size={14} weight="bold" />
              <span className="hidden xl:inline">CSV</span>
            </button>
          </div>
        </div>

        {/* Spacious Hero Chart */}
        <div className="h-[250px] sm:h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={equityCurve}
              margin={{ top: 10, right: 8, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id="portfolioGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={chartView === "drawdown" ? "#dc2626" : "#2563eb"}
                    stopOpacity={0.22}
                  />
                  <stop
                    offset="95%"
                    stopColor={chartView === "drawdown" ? "#dc2626" : "#2563eb"}
                    stopOpacity={0.0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-slate-200/70 dark:text-slate-800/80"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tickFormatter={formatDateShort}
                minTickGap={48}
                padding={{ left: 10, right: 10 }}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={62}
                scale={effectiveLog ? "log" : "auto"}
                domain={effectiveLog ? ["auto", "auto"] : undefined}
                padding={{ top: 12, bottom: 12 }}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) =>
                  chartView === "value"
                    ? formatCurrency(v, true)
                    : `${v.toFixed(0)}%`
                }
              />
              {chartView !== "value" && (
                <ReferenceLine
                  y={0}
                  stroke="#94a3b8"
                  strokeDasharray="3 3"
                  strokeOpacity={0.6}
                />
              )}
              <Tooltip
                cursor={{
                  stroke: "#94a3b8",
                  strokeWidth: 1,
                  strokeDasharray: "3 3",
                }}
                content={
                  <OverviewTooltip
                    chartView={chartView}
                    benchmarkLabel={benchmarkLabel}
                    benchmarkSymbol={benchmarkSymbol}
                  />
                }
              />
              {hasDca && chartView === "value" && (
                <Area
                  type="monotone"
                  dataKey="invested"
                  name="invested"
                  stroke="#64748b"
                  strokeWidth={1.5}
                  strokeDasharray="2 3"
                  fill="none"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              {showBenchmark && (
                <Area
                  type="monotone"
                  dataKey={
                    chartView === "value"
                      ? "benchmarkValue"
                      : chartView === "return"
                      ? "benchmarkReturnPct"
                      : "benchmarkDrawdownPct"
                  }
                  name="benchmark"
                  stroke="#94a3b8"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                  fill="none"
                  dot={false}
                  isAnimationActive={false}
                />
              )}
              <Area
                type="monotone"
                dataKey={
                  chartView === "value"
                    ? "value"
                    : chartView === "return"
                    ? "returnPct"
                    : "drawdownPct"
                }
                name="portfolio"
                stroke={chartView === "drawdown" ? "#dc2626" : "#2563eb"}
                strokeWidth={2.4}
                fill="url(#portfolioGrad)"
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Legend & Date Span */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 dark:text-slate-500">
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
              <span
                className="w-3 h-[2.5px] rounded-full inline-block"
                style={{
                  backgroundColor:
                    chartView === "drawdown" ? "#dc2626" : "#2563eb",
                }}
              />
              Your portfolio
            </span>
            {showBenchmark && (
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" />
                {benchmarkLabel}
              </span>
            )}
            {hasDca && chartView === "value" && (
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-0.5 border-t-2 border-dotted border-slate-500 inline-block" />
                Contributed
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span>
              {metrics.startDate} → {metrics.endDate}
            </span>
            {metrics.limitingSymbol && (
              <span
                title={`Common history starts on ${metrics.startDate} because ${metrics.limitingSymbol} has the shortest price history`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400 font-sans text-[10px] font-medium"
              >
                <Info size={11} />
                Constrained by{" "}
                <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                  {metrics.limitingSymbol}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Holdings Breakdown Table */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Holdings breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Individual asset performance over the selected window
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-subtle)] text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
            {assetBreakdown.length}{" "}
            {assetBreakdown.length === 1 ? "asset" : "assets"}
          </span>
        </div>

        {/* Zero-horizontal-scroll mobile cards */}
        <div className="sm:hidden divide-y divide-[var(--border-subtle)]/70">
          {visibleBreakdown.map((row) => (
            <div key={row.symbol} className="py-3.5 first:pt-1 last:pb-0 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: row.color }}
                  />
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-slate-50">
                      {row.symbol}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {row.name}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <Sparkline
                    data={row.sparkline}
                    positive={row.totalReturnPct >= 0}
                    width={54}
                    height={20}
                  />
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono text-xs tabular-nums font-bold ${
                      row.totalReturnPct >= 0
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                    }`}
                  >
                    {formatPct(row.totalReturnPct)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg bg-[var(--surface-bg)] px-2.5 py-1.5 text-[11px]">
                <div>
                  <span className="text-slate-400 dark:text-slate-500">Weight </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {row.weightPct.toFixed(1)}%
                  </span>
                </div>
                <div className="text-center">
                  <span className="text-slate-400 dark:text-slate-500">CAGR </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {formatPct(row.annualReturnPct)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 dark:text-slate-500">DD </span>
                  <span className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                    -{row.maxDrawdownPct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Tablet & Desktop Table */}
        <div className="hidden sm:block overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-slate-400 dark:text-slate-500">
                <th className="pb-3 pr-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("symbol")}
                    className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    Asset
                    {sortKey === "symbol" &&
                      (sortDir === "asc" ? (
                        <CaretUp size={11} weight="bold" />
                      ) : (
                        <CaretDown size={11} weight="bold" />
                      ))}
                  </button>
                </th>
                <th className="pb-3 px-2 font-semibold text-center hidden md:table-cell">
                  Trend
                </th>
                {(
                  [
                    { key: "weightPct", label: "Weight", pad: "px-2.5" },
                    { key: "totalReturnPct", label: "Return", pad: "px-2.5" },
                    { key: "annualReturnPct", label: "CAGR", pad: "px-2.5" },
                    { key: "maxDrawdownPct", label: "Max DD", pad: "pl-2.5" },
                  ] as const
                ).map((col) => (
                  <th
                    key={col.key}
                    className={`pb-3 ${col.pad} font-semibold text-right whitespace-nowrap`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className={`inline-flex items-center justify-end gap-1 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer ${
                        sortKey === col.key
                          ? "text-slate-700 dark:text-slate-200"
                          : ""
                      }`}
                    >
                      {col.label}
                      {sortKey === col.key &&
                        (sortDir === "asc" ? (
                          <CaretUp size={11} weight="bold" />
                        ) : (
                          <CaretDown size={11} weight="bold" />
                        ))}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/70">
              {visibleBreakdown.map((row) => (
                <tr
                  key={row.symbol}
                  className="hover:bg-[var(--surface-bg)]/80 transition-colors"
                >
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-50 shrink-0">
                        {row.symbol}
                      </span>
                      <span
                        title={row.name}
                        className="text-slate-500 dark:text-slate-400 truncate max-w-[130px] xl:max-w-[190px]"
                      >
                        {row.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-2 text-center hidden md:table-cell">
                    <Sparkline
                      data={row.sparkline}
                      positive={row.totalReturnPct >= 0}
                      width={64}
                      height={22}
                    />
                  </td>
                  <td className="py-3 px-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      <div className="hidden xl:block w-12 h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, row.weightPct)}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                      <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 w-11 text-right">
                        {row.weightPct.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-2.5 text-right whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md font-mono tabular-nums font-semibold ${
                        row.totalReturnPct >= 0
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                      }`}
                    >
                      {formatPct(row.totalReturnPct)}
                    </span>
                  </td>
                  <td className="py-3 px-2.5 text-right font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {formatPct(row.annualReturnPct)}
                  </td>
                  <td className="py-3 pl-2.5 text-right font-mono tabular-nums font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
                    -{row.maxDrawdownPct.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {sortedBreakdown.length > 8 && (
          <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] text-center">
            <button
              type="button"
              onClick={() => setShowAllHoldings((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50/70 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
            >
              {showAllHoldings
                ? "Show top 8 holdings"
                : `Show all ${sortedBreakdown.length} holdings`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
