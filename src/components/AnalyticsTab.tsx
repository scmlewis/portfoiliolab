"use client";

import React, { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartBar, ClockCounterClockwise, ShieldWarning } from "@phosphor-icons/react";
import { BacktestResult } from "@/lib/quant/types";
import { formatDateShort, formatPct } from "@/lib/format";
import { MetricInfo } from "./ui/MetricInfo";

interface AnalyticsTabProps {
  result: BacktestResult | null;
  benchmarkSymbol?: string;
  benchmarkLabel?: string;
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function getHeatmapCellStyle(val: number | null): string {
  if (val === null) {
    return "text-slate-300 dark:text-slate-700 bg-transparent";
  }
  if (val >= 5) {
    return "bg-emerald-600/20 dark:bg-emerald-500/25 text-emerald-800 dark:text-emerald-200 font-bold";
  }
  if (val >= 1.5) {
    return "bg-emerald-500/12 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium";
  }
  if (val > 0) {
    return "bg-emerald-500/6 dark:bg-emerald-500/8 text-emerald-700 dark:text-emerald-400";
  }
  if (val <= -5) {
    return "bg-red-600/18 dark:bg-red-500/25 text-red-800 dark:text-red-200 font-bold";
  }
  if (val <= -1.5) {
    return "bg-red-500/12 dark:bg-red-500/15 text-red-700 dark:text-red-300 font-medium";
  }
  if (val < 0) {
    return "bg-red-500/6 dark:bg-red-500/8 text-red-700 dark:text-red-400";
  }
  return "text-slate-500 dark:text-slate-400";
}

interface RollingTooltipItem {
  name?: string;
  value?: number;
  color?: string;
}

function RollingTooltip({
  active,
  payload,
  label,
  benchmarkLabel,
}: {
  active?: boolean;
  payload?: RollingTooltipItem[];
  label?: string;
  benchmarkLabel: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="surface-elevated rounded-xl px-3.5 py-2.5 text-xs min-w-[185px]">
      <div className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2 pb-1.5 border-b border-[var(--border-subtle)]">
        Ending {label}
      </div>
      <div className="space-y-1.5">
        {payload.map((entry) => (
          <div
            key={entry.name}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name === "portfolio" ? "Your portfolio" : benchmarkLabel}
            </span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {formatPct(Number(entry.value ?? 0))}/yr
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnalyticsTab({
  result,
  benchmarkSymbol = "SPY",
  benchmarkLabel = "S&P 500",
}: AnalyticsTabProps) {
  const [selectedRollingYear, setSelectedRollingYear] = useState<1 | 3 | 5>(1);

  const activeRolling = useMemo(() => {
    if (!result || result.rollingReturns.length === 0) return null;
    return (
      result.rollingReturns.find(
        (w) => w.windowYears === selectedRollingYear
      ) ?? result.rollingReturns[0]
    );
  }, [result, selectedRollingYear]);

  if (!result) {
    return (
      <div className="surface-card rounded-2xl border-dashed p-14 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] flex items-center justify-center mx-auto mb-3.5 text-slate-400 dark:text-slate-500">
          <ChartBar size={24} weight="duotone" />
        </div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
          Add holdings to view risk analytics
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm mx-auto">
          Market capture, drawdown recovery, historical stress tests, rolling
          returns, and monthly heatmaps will appear here.
        </p>
      </div>
    );
  }

  const { metrics, calendarReturns, assetClassMix, stressTests, rollingReturns } =
    result;

  return (
    <div className="space-y-6">
      {/* Risk Profile & Ratios Strip */}
      <div className="surface-card rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
        <div className="p-5">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Market beta (vs {benchmarkSymbol})</span>
            <MetricInfo
              label="Market beta"
              description={`Measures how strongly your portfolio moves relative to ${benchmarkLabel}. A beta of 1.0 moves in lockstep with the benchmark.`}
              benchmark="< 0.8 defensive · 1.0 market · > 1.2 aggressive"
              align="left"
            />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {metrics.beta !== undefined ? metrics.beta.toFixed(2) : "N/A"}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            {metrics.riskProfile} · {metrics.volatilityPct.toFixed(1)}% vol
          </div>
        </div>

        <div className="p-5">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Sortino ratio</span>
            <MetricInfo
              label="Sortino ratio"
              description="Like Sharpe, but only penalizes downside volatility instead of upside swings."
              benchmark="> 1.5 strong · > 2.0 excellent"
            />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {metrics.sortinoRatio.toFixed(2)}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            Downside risk-adjusted
          </div>
        </div>

        <div className="p-5">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Longest recovery</span>
            <MetricInfo
              label="Longest time underwater"
              description="The longest continuous stretch spent below a prior all-time high before recovering. Measures psychological endurance."
              benchmark="Shorter recovery = easier to stay invested"
            />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {metrics.longestDrawdownMonths >= 1
              ? `${metrics.longestDrawdownMonths.toFixed(1)} mo`
              : `${metrics.longestDrawdownDays}d`}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            {metrics.isCurrentlyUnderwater
              ? `Underwater ${metrics.currentDrawdownDays}d now`
              : `Calmar ${metrics.calmarRatio.toFixed(2)} · At peak`}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Daily win rate
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {metrics.winRatePct}%
          </div>
          <div className="mt-1.5 text-[11px] font-mono text-slate-400 dark:text-slate-500">
            +{metrics.bestDayPct.toFixed(1)}% / {metrics.worstDayPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Historical Crisis Stress Tests */}
      {stressTests.length > 0 && (
        <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5">
                <ShieldWarning
                  size={15}
                  weight="duotone"
                  className="text-amber-600 dark:text-amber-400"
                />
                <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  Historical stress tests
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                How your portfolio weathered major market shocks inside the
                selected timeframe
              </p>
            </div>
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
              vs {benchmarkLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stressTests.map((crisis) => {
              const delta =
                crisis.benchmarkReturnPct !== undefined
                  ? crisis.portfolioReturnPct - crisis.benchmarkReturnPct
                  : null;
              const outperformed = delta !== null && delta >= 0;
              return (
                <div
                  key={crisis.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-bg)]/70 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                        {crisis.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                        {crisis.period}
                      </div>
                    </div>
                    {delta !== null && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold shrink-0 ${
                          outperformed
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                        }`}
                      >
                        {formatPct(delta)} vs {benchmarkSymbol}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline justify-between pt-1 border-t border-[var(--border-subtle)]/70">
                    <div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500">
                        Portfolio
                      </div>
                      <div
                        className={`font-mono text-base font-bold tabular-nums ${
                          crisis.portfolioReturnPct >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-red-600 dark:text-red-400"
                        }`}
                      >
                        {formatPct(crisis.portfolioReturnPct)}
                      </div>
                    </div>
                    {crisis.benchmarkReturnPct !== undefined && (
                      <div className="text-right">
                        <div className="text-[10px] text-slate-400 dark:text-slate-500">
                          {benchmarkSymbol}
                        </div>
                        <div className="font-mono text-sm font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                          {formatPct(crisis.benchmarkReturnPct)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Rolling Returns & Start-Date Consistency */}
      <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5">
              <ClockCounterClockwise
                size={15}
                weight="duotone"
                className="text-blue-600 dark:text-blue-400"
              />
              <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Rolling returns &amp; start-date consistency
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Annualized return across every overlapping window—eliminates
              single-start-date luck
            </p>
          </div>

          {rollingReturns.length > 0 && (
            <div className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
              {rollingReturns.map((w) => (
                <button
                  key={w.windowYears}
                  type="button"
                  onClick={() => setSelectedRollingYear(w.windowYears)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                    activeRolling?.windowYears === w.windowYears
                      ? "bg-white dark:bg-[#1e2638] text-blue-600 dark:text-blue-400 shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  {w.windowYears}Y
                </button>
              ))}
            </div>
          )}
        </div>

        {activeRolling ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[var(--surface-bg)] border border-[var(--border-subtle)] px-3.5 py-2.5">
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Worst {activeRolling.windowYears}Y
                </div>
                <div
                  className={`mt-1 font-mono text-base font-bold tabular-nums ${
                    activeRolling.minPct >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-red-600 dark:text-red-400"
                  }`}
                >
                  {formatPct(activeRolling.minPct)}/yr
                </div>
              </div>
              <div className="rounded-xl bg-[var(--surface-bg)] border border-[var(--border-subtle)] px-3.5 py-2.5">
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Median {activeRolling.windowYears}Y
                </div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {formatPct(activeRolling.medianPct)}/yr
                </div>
              </div>
              <div className="rounded-xl bg-[var(--surface-bg)] border border-[var(--border-subtle)] px-3.5 py-2.5">
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Best {activeRolling.windowYears}Y
                </div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatPct(activeRolling.maxPct)}/yr
                </div>
              </div>
              <div className="rounded-xl bg-[var(--surface-bg)] border border-[var(--border-subtle)] px-3.5 py-2.5">
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Positive periods
                </div>
                <div className="mt-1 font-mono text-base font-bold tabular-nums text-blue-600 dark:text-blue-400">
                  {activeRolling.positivePct.toFixed(0)}%
                </div>
              </div>
            </div>

            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={activeRolling.points}
                  margin={{ top: 8, right: 10, left: 0, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="currentColor"
                    className="text-slate-200/70 dark:text-slate-800/80"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatDateShort}
                    minTickGap={40}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    width={52}
                    tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine
                    y={0}
                    stroke="#94a3b8"
                    strokeDasharray="3 3"
                    strokeOpacity={0.7}
                  />
                  <Tooltip
                    cursor={{
                      stroke: "#94a3b8",
                      strokeWidth: 1,
                      strokeDasharray: "3 3",
                    }}
                    content={<RollingTooltip benchmarkLabel={benchmarkLabel} />}
                  />
                  {activeRolling.benchmarkMedianPct !== undefined && (
                    <Line
                      type="monotone"
                      dataKey="benchmarkCagrPct"
                      name="benchmark"
                      stroke="#94a3b8"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="portfolioCagrPct"
                    name="portfolio"
                    stroke="#2563eb"
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-bg)]/60 p-5 text-center text-xs text-slate-500 dark:text-slate-400">
            Select a <span className="font-mono font-semibold">3Y</span>,{" "}
            <span className="font-mono font-semibold">5Y</span>,{" "}
            <span className="font-mono font-semibold">10Y</span>, or{" "}
            <span className="font-mono font-semibold">Max</span> timeframe on
            Overview to inspect rolling 1Y / 3Y / 5Y start-date consistency.
          </div>
        )}
      </div>

      {/* Market Capture + Asset Class Exposure */}
      <div className="surface-card rounded-2xl grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-subtle)] overflow-hidden">
        <div className="lg:col-span-6 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Market capture
            </h3>
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              vs {benchmarkLabel} (100% baseline)
            </span>
          </div>

          {metrics.upCapturePct !== undefined &&
          metrics.downCapturePct !== undefined ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Up-market capture
                  </span>
                  <span className="font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {metrics.upCapturePct}%
                  </span>
                </div>
                <div className="relative h-2.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(4, (metrics.upCapturePct / 150) * 100))}%`,
                    }}
                  />
                  <div
                    title="Benchmark (100%)"
                    className="absolute top-0 bottom-0 w-[1.5px] bg-slate-400/70 dark:bg-slate-500"
                    style={{ left: "66.67%" }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    Down-market capture
                  </span>
                  <span className="font-mono font-bold tabular-nums text-red-600 dark:text-red-400">
                    {metrics.downCapturePct}%
                  </span>
                </div>
                <div className="relative h-2.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-red-500 dark:bg-red-400 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(4, (metrics.downCapturePct / 150) * 100))}%`,
                    }}
                  />
                  <div
                    title="Benchmark (100%)"
                    className="absolute top-0 bottom-0 w-[1.5px] bg-slate-400/70 dark:bg-slate-500"
                    style={{ left: "66.67%" }}
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                Captured{" "}
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {metrics.upCapturePct}%
                </span>{" "}
                of {benchmarkLabel} gains on up days while absorbing{" "}
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {metrics.downCapturePct}%
                </span>{" "}
                of market selloffs.
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Benchmark data unavailable.
            </p>
          )}
        </div>

        <div className="lg:col-span-6 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Asset class exposure
            </h3>
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              {assetClassMix.length}{" "}
              {assetClassMix.length === 1 ? "class" : "classes"}
            </span>
          </div>

          <div className="h-3 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden flex gap-[2px] p-[2px]">
            {assetClassMix.map((c) => (
              <div
                key={c.label}
                style={{ width: `${c.weightPct}%`, backgroundColor: c.color }}
                title={`${c.label}: ${c.weightPct}%`}
                className="h-full rounded-full transition-all duration-300"
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-3 pt-1">
            {assetClassMix.map((c) => (
              <div
                key={c.label}
                className="flex items-center justify-between text-xs py-1 border-b border-[var(--border-subtle)]/60 last:border-b-0"
              >
                <span className="inline-flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: c.color }}
                  />
                  {c.label}
                </span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {c.weightPct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar & Monthly Returns Heatmap */}
      {calendarReturns.length > 0 && (
        <div className="surface-card rounded-2xl p-5 sm:p-6 overflow-hidden">
          <div className="mb-4">
            <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Monthly &amp; annual returns
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Time-weighted{" "}
              {metrics.inflationAdjusted ? "real (inflation-adjusted) " : ""}
              monthly returns (%) compared to {benchmarkLabel}
            </p>
          </div>

          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full text-[11px] border-separate border-spacing-[2px]">
              <thead>
                <tr className="text-slate-400 dark:text-slate-500">
                  <th className="py-1.5 px-1.5 text-left font-semibold whitespace-nowrap">
                    Year
                  </th>
                  {MONTH_LABELS.map((m) => (
                    <th
                      key={m}
                      className="py-1.5 px-0.5 text-center font-semibold"
                    >
                      {m}
                    </th>
                  ))}
                  <th className="py-1.5 px-1.5 text-right font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    Annual
                  </th>
                  <th className="py-1.5 px-1.5 text-right font-semibold whitespace-nowrap">
                    {benchmarkSymbol}
                  </th>
                </tr>
              </thead>
              <tbody>
                {calendarReturns.map((row) => (
                  <tr key={row.year}>
                    <td className="py-2 px-1.5 font-mono font-bold text-slate-900 dark:text-slate-50 whitespace-nowrap">
                      {row.year}
                    </td>
                    {row.months.map((val, idx) => (
                      <td
                        key={`${row.year}-${idx}`}
                        title={
                          val !== null
                            ? `${MONTH_LABELS[idx]} ${row.year}: ${formatPct(val)}`
                            : `${MONTH_LABELS[idx]} ${row.year}: No data`
                        }
                        className={`py-2 px-0.5 text-center font-mono tabular-nums rounded-md transition-transform hover:scale-[1.04] ${getHeatmapCellStyle(
                          val
                        )}`}
                      >
                        {val === null
                          ? "·"
                          : `${val > 0 ? "+" : ""}${val.toFixed(1)}`}
                      </td>
                    ))}
                    <td
                      className={`py-2 px-1.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                        row.annualPct >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {formatPct(row.annualPct)}
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {row.benchmarkAnnualPct !== undefined
                        ? formatPct(row.benchmarkAnnualPct)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
