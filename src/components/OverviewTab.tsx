"use client";

import React, { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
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
      <div className="space-y-6 animate-pulse">
        <div className="h-[460px] rounded-2xl bg-slate-200/60 dark:bg-zinc-800/50" />
        <div className="h-48 rounded-2xl bg-slate-200/60 dark:bg-zinc-800/50" />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#101216] p-16 text-center">
        <ChartLineUp
          size={36}
          className="mx-auto text-slate-400 dark:text-zinc-500 mb-3"
        />
        <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
          Add a holding to preview performance
        </h3>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto">
          Search a stock or ETF on the left, or pick a starter template to see
          historical growth immediately.
        </p>
      </div>
    );
  }

  const { metrics, equityCurve, assetBreakdown } = result;
  const isPositive = metrics.totalGainDollars >= 0;
  const hasDca = metrics.monthlyContribution > 0;

  return (
    <div className="space-y-6">
      {/* Primary Hero Canvas: Valuation + 3 Quiet Stats + Spacious Chart */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-6 space-y-6">
        {/* Calm Hero Valuation Header */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              Projected Portfolio Value
              {hasDca && (
                <span className="ml-2 font-mono text-slate-400 dark:text-zinc-500">
                  ({formatCurrency(metrics.totalInvested)} contributed)
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-baseline gap-3 flex-wrap">
              <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-zinc-50">
                {formatCurrency(metrics.finalValue)}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 font-mono text-sm font-semibold tabular-nums ${
                  isPositive
                    ? "text-teal-600 dark:text-teal-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {isPositive ? (
                  <ArrowUpRight size={15} weight="bold" />
                ) : (
                  <ArrowDownRight size={15} weight="bold" />
                )}
                {isPositive ? "+" : ""}
                {formatCurrency(metrics.totalGainDollars)} (
                {formatPct(metrics.totalReturnPct)})
              </span>
            </div>
          </div>

          {/* Just 3 quiet, high-signal summary metrics */}
          <div className="flex items-center gap-7 text-right">
            <div>
              <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                Annualized
              </div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                {formatPct(metrics.annualReturnPct)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                Max Drawdown
              </div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-red-600 dark:text-red-400">
                -{metrics.maxDrawdownPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                Sharpe
              </div>
              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                {metrics.sharpeRatio.toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        {/* Clean Chart Controls Row: Timeframe on Left, View Mode on Right */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#eef0f4] dark:border-[#1e2636]">
          <div className="inline-flex items-center gap-1">
            {TIME_RANGES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => onRangeChange(t.value)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                  range === t.value
                    ? "bg-blue-700 text-white dark:bg-blue-600 dark:text-white"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-[#f0f2f6] dark:hover:bg-[#1a202e]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showBenchmark}
                onChange={(e) => setShowBenchmark(e.target.checked)}
                className="accent-blue-700 dark:accent-blue-500 rounded cursor-pointer"
              />
              S&amp;P 500
            </label>

            <div className="inline-flex items-center gap-1 text-xs">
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
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                    chartView === tab.id
                      ? "bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100"
                      : "text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Spacious, Uncluttered Hero Chart */}
        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={equityCurve}
              margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
            >
              <defs>
                <linearGradient id="portfolioGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={chartView === "drawdown" ? "#d92d20" : "#2563eb"}
                    stopOpacity={0.18}
                  />
                  <stop
                    offset="95%"
                    stopColor={chartView === "drawdown" ? "#d92d20" : "#2563eb"}
                    stopOpacity={0.0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-slate-100 dark:text-zinc-800/80"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tickFormatter={formatDateShort}
                minTickGap={48}
                padding={{ left: 10, right: 10 }}
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={60}
                padding={{ top: 10, bottom: 10 }}
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) =>
                  chartView === "value"
                    ? formatCurrency(v, true)
                    : `${v.toFixed(0)}%`
                }
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--surface-card)",
                  borderColor: "var(--border-subtle)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  boxShadow: "0 10px 25px -5px rgba(0,0,0,0.12)",
                }}
                labelStyle={{ fontWeight: 600, marginBottom: 4 }}
                formatter={(value: unknown, name: string) => {
                  const num = Number(value);
                  const label =
                    name === "portfolio"
                      ? "Your Portfolio"
                      : name === "invested"
                      ? "Total Contributed"
                      : "S&P 500 (SPY)";
                  if (chartView === "value") {
                    return [formatCurrency(num), label];
                  }
                  return [formatPct(num), label];
                }}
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
                  strokeWidth={1.5}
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
                stroke={chartView === "drawdown" ? "#d92d20" : "#2563eb"}
                strokeWidth={2.25}
                fill="url(#portfolioGrad)"
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Minimal Footer Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 dark:text-zinc-500">
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-zinc-300">
              <span
                className="w-3 h-0.5 rounded-full inline-block"
                style={{
                  backgroundColor:
                    chartView === "drawdown" ? "#d92d20" : "#2563eb",
                }}
              />
              Your Portfolio
            </span>
            {showBenchmark && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" />
                S&amp;P 500
              </span>
            )}
            {hasDca && chartView === "value" && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-t-2 border-dotted border-slate-500 inline-block" />
                Contributed
              </span>
            )}
          </div>
          <span className="font-mono text-[11px]">
            {metrics.startDate} to {metrics.endDate}
          </span>
        </div>
      </div>

      {/* Clean, Airy Holdings Performance Table */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Holdings Breakdown
          </h3>
          <span className="text-xs text-slate-400 dark:text-zinc-500">
            {assetBreakdown.length}{" "}
            {assetBreakdown.length === 1 ? "asset" : "assets"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-zinc-800 text-slate-400 dark:text-zinc-500">
                <th className="pb-3 pr-4 font-medium">Asset</th>
                <th className="pb-3 px-3 font-medium text-right">Weight</th>
                <th className="pb-3 px-3 font-medium text-right">
                  Total Return
                </th>
                <th className="pb-3 px-3 font-medium text-right">Annualized</th>
                <th className="pb-3 pl-3 font-medium text-right">
                  Max Drawdown
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/60">
              {assetBreakdown.map((row) => (
                <tr
                  key={row.symbol}
                  className="hover:bg-slate-50/60 dark:hover:bg-zinc-900/50 transition-colors"
                >
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                        {row.symbol}
                      </span>
                      <span
                        title={row.name}
                        className="text-slate-400 dark:text-zinc-500 truncate max-w-[240px]"
                      >
                        {row.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300 whitespace-nowrap">
                    {row.weightPct.toFixed(1)}%
                  </td>
                  <td
                    className={`py-3.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                      row.totalReturnPct >= 0
                        ? "text-teal-600 dark:text-teal-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {formatPct(row.totalReturnPct)}
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {formatPct(row.annualReturnPct)}
                  </td>
                  <td className="py-3.5 pl-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400 whitespace-nowrap">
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
