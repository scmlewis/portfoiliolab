"use client";

import React, { useState } from "react";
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
  ChartLineUp,
} from "@phosphor-icons/react";
import { BacktestResult, TimeRange } from "@/lib/quant/types";
import { formatCurrency, formatDateShort, formatPct } from "@/lib/format";

interface OverviewTabProps {
  result: BacktestResult | null;
  isLoading: boolean;
  range: TimeRange;
  onRangeChange: (r: TimeRange) => void;
}

type ChartView = "value" | "return" | "drawdown";

const TIME_RANGES: Array<{ value: TimeRange; label: string }> = [
  { value: "6mo", label: "6M" },
  { value: "1y", label: "1Y" },
  { value: "3y", label: "3Y" },
  { value: "5y", label: "5Y" },
  { value: "10y", label: "10Y" },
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
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  chartView: ChartView;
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
              : "S&P 500 (SPY)";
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
}: OverviewTabProps) {
  const [chartView, setChartView] = useState<ChartView>("value");
  const [showBenchmark, setShowBenchmark] = useState(true);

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
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Portfolio value</span>
              {hasDca && (
                <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                  · {formatCurrency(metrics.totalInvested)} contributed
                </span>
              )}
            </div>

            <div className="mt-2 flex items-baseline gap-3 flex-wrap">
              <span className="font-mono text-3xl sm:text-[42px] leading-none font-bold tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
                {formatCurrency(metrics.finalValue)}
              </span>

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
                {isPositive ? "+" : ""}
                {formatCurrency(metrics.totalGainDollars)} (
                {formatPct(metrics.totalReturnPct)})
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
                  vs S&amp;P 500
                </span>
              )}
            </div>
          </div>

          {/* 3 Quiet High-Signal KPIs */}
          <div className="flex items-center divide-x divide-[var(--border-subtle)] bg-[var(--surface-bg)] rounded-xl border border-[var(--border-subtle)] px-1 py-2">
            <div className="px-4 text-right">
              <div className="text-[11px] text-slate-400 dark:text-slate-500">
                Annualized
              </div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-slate-50">
                {formatPct(metrics.annualReturnPct)}
              </div>
            </div>
            <div className="px-4 text-right">
              <div className="text-[11px] text-slate-400 dark:text-slate-500">
                Max drawdown
              </div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-red-600 dark:text-red-400">
                -{metrics.maxDrawdownPct.toFixed(1)}%
              </div>
            </div>
            <div className="px-4 text-right">
              <div className="text-[11px] text-slate-400 dark:text-slate-500">
                Sharpe
              </div>
              <div className="mt-0.5 font-mono text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-slate-50">
                {metrics.sharpeRatio.toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        {/* Chart Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
          {/* Timeframe Pills */}
          <div className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
            {TIME_RANGES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => onRangeChange(t.value)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                  range === t.value
                    ? "bg-white dark:bg-[#1e2638] text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Sleek Benchmark Toggle Pill */}
            <button
              type="button"
              role="switch"
              aria-checked={showBenchmark}
              onClick={() => setShowBenchmark((s) => !s)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all active:scale-[0.98] cursor-pointer ${
                showBenchmark
                  ? "border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/35 text-blue-700 dark:text-blue-300"
                  : "border-[var(--border-subtle)] bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full transition-colors ${
                  showBenchmark
                    ? "bg-blue-600 dark:bg-blue-400"
                    : "bg-slate-300 dark:bg-slate-600"
                }`}
              />
              S&amp;P 500
            </button>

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
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                    chartView === tab.id
                      ? "bg-white dark:bg-[#1e2638] text-slate-900 dark:text-slate-50 shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Spacious Hero Chart */}
        <div className="h-[340px] w-full">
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
                content={<OverviewTooltip chartView={chartView} />}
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
                S&amp;P 500
              </span>
            )}
            {hasDca && chartView === "value" && (
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-0.5 border-t-2 border-dotted border-slate-500 inline-block" />
                Contributed
              </span>
            )}
          </div>
          <span className="font-mono text-[11px]">
            {metrics.startDate} → {metrics.endDate}
          </span>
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

        <div className="overflow-x-auto -mx-2 px-2">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-slate-400 dark:text-slate-500">
                <th className="pb-3 pr-4 font-semibold">Asset</th>
                <th className="pb-3 px-3 font-semibold text-right">Weight</th>
                <th className="pb-3 px-3 font-semibold text-right">
                  Total return
                </th>
                <th className="pb-3 px-3 font-semibold text-right">
                  Annualized
                </th>
                <th className="pb-3 pl-3 font-semibold text-right">
                  Max drawdown
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]/70">
              {assetBreakdown.map((row) => (
                <tr
                  key={row.symbol}
                  className="hover:bg-[var(--surface-bg)]/80 transition-colors"
                >
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-50">
                        {row.symbol}
                      </span>
                      <span
                        title={row.name}
                        className="text-slate-500 dark:text-slate-400 truncate max-w-[260px]"
                      >
                        {row.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-2">
                      <div className="hidden sm:block w-14 h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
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
                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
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
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {formatPct(row.annualReturnPct)}
                  </td>
                  <td className="py-3.5 pl-3 text-right font-mono tabular-nums font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
                    -{row.maxDrawdownPct.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
