"use client";

import React from "react";
import { ChartBar } from "@phosphor-icons/react";
import { BacktestResult } from "@/lib/quant/types";
import { formatPct } from "@/lib/format";

interface AnalyticsTabProps {
  result: BacktestResult | null;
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
    return "text-slate-300 dark:text-zinc-700 bg-transparent";
  }
  if (val >= 5) {
    return "bg-teal-600/20 dark:bg-teal-500/25 text-teal-800 dark:text-teal-200 font-semibold";
  }
  if (val >= 1.5) {
    return "bg-teal-500/12 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300";
  }
  if (val > 0) {
    return "bg-teal-500/6 dark:bg-teal-500/8 text-teal-700 dark:text-teal-400";
  }
  if (val <= -5) {
    return "bg-red-600/18 dark:bg-red-500/25 text-red-800 dark:text-red-200 font-semibold";
  }
  if (val <= -1.5) {
    return "bg-red-500/12 dark:bg-red-500/15 text-red-700 dark:text-red-300";
  }
  if (val < 0) {
    return "bg-red-500/6 dark:bg-red-500/8 text-red-700 dark:text-red-400";
  }
  return "text-slate-500 dark:text-zinc-400";
}

export function AnalyticsTab({ result }: AnalyticsTabProps) {
  if (!result) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#101216] p-14 text-center">
        <ChartBar
          size={32}
          className="mx-auto text-slate-400 dark:text-zinc-500 mb-3"
        />
        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          Add holdings to view risk analytics
        </h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
          Market capture, beta, asset class exposure, and monthly returns will
          appear here.
        </p>
      </div>
    );
  }

  const { metrics, calendarReturns, assetClassMix } = result;

  return (
    <div className="space-y-6">
      {/* Risk Profile & Ratios Strip */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#eef0f4] dark:divide-[#1e2636]">
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            Market Beta (vs SPY)
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
            {metrics.beta !== undefined ? metrics.beta.toFixed(2) : "N/A"}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
            {metrics.riskProfile} volatility ({metrics.volatilityPct.toFixed(1)}%)
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            Sortino Ratio
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
            {metrics.sortinoRatio.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
            Downside risk-adjusted
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            Calmar Ratio
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
            {metrics.calmarRatio.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
            CAGR relative to max drawdown
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            Daily Win Rate
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
            {metrics.winRatePct}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-zinc-500">
            Best +{metrics.bestDayPct.toFixed(1)}% | Worst{" "}
            {metrics.worstDayPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Market Capture + Asset Class Exposure */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#eef0f4] dark:divide-[#1e2636]">
        <div className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Market Capture
            </h3>
            <span className="text-xs text-slate-400 dark:text-zinc-500">
              vs S&amp;P 500
            </span>
          </div>

          {metrics.upCapturePct !== undefined &&
          metrics.downCapturePct !== undefined ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-zinc-400">
                    Up-Market Capture
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-teal-600 dark:text-teal-400">
                    {metrics.upCapturePct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#f0f2f6] dark:bg-[#1a202e] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
                    style={{
                      width: `${Math.min(100, Math.max(4, metrics.upCapturePct * 0.7))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-zinc-400">
                    Down-Market Capture
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                    {metrics.downCapturePct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#f0f2f6] dark:bg-[#1a202e] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-red-600 dark:bg-red-400"
                    style={{
                      width: `${Math.min(100, Math.max(4, metrics.downCapturePct * 0.7))}%`,
                    }}
                  />
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                Captured{" "}
                <span className="font-mono font-semibold text-slate-800 dark:text-zinc-200">
                  {metrics.upCapturePct}%
                </span>{" "}
                of S&amp;P 500 gains on up days while absorbing{" "}
                <span className="font-mono font-semibold text-slate-800 dark:text-zinc-200">
                  {metrics.downCapturePct}%
                </span>{" "}
                of market selloffs.
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Benchmark data unavailable.
            </p>
          )}
        </div>

        <div className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Asset Class Exposure
            </h3>
            <span className="text-xs text-slate-400 dark:text-zinc-500">
              {assetClassMix.length}{" "}
              {assetClassMix.length === 1 ? "class" : "classes"}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden flex gap-0.5">
            {assetClassMix.map((c) => (
              <div
                key={c.label}
                style={{ width: `${c.weightPct}%`, backgroundColor: c.color }}
                title={`${c.label}: ${c.weightPct}%`}
                className="h-full rounded-full"
              />
            ))}
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 pt-1">
            {assetClassMix.map((c) => (
              <div
                key={c.label}
                className="flex items-center justify-between text-xs"
              >
                <span className="inline-flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: c.color }}
                  />
                  {c.label}
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                  {c.weightPct.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar & Monthly Returns Heatmap */}
      {calendarReturns.length > 0 && (
        <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-6 overflow-hidden">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Monthly &amp; Annual Returns
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Time-weighted monthly returns (%) compared to S&amp;P 500
            </p>
          </div>

          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full text-[11px] border-separate border-spacing-[3px]">
              <thead>
                <tr className="text-slate-400 dark:text-zinc-500">
                  <th className="py-1.5 px-2 text-left font-medium">Year</th>
                  {MONTH_LABELS.map((m) => (
                    <th key={m} className="py-1.5 px-1 text-center font-medium">
                      {m}
                    </th>
                  ))}
                  <th className="py-1.5 px-2 text-right font-semibold text-slate-700 dark:text-zinc-200">
                    Annual
                  </th>
                  <th className="py-1.5 px-2 text-right font-medium">
                    S&amp;P 500
                  </th>
                </tr>
              </thead>
              <tbody>
                {calendarReturns.map((row) => (
                  <tr key={row.year}>
                    <td className="py-2 px-2 font-mono font-semibold text-slate-900 dark:text-zinc-100">
                      {row.year}
                    </td>
                    {row.months.map((val, idx) => (
                      <td
                        key={`${row.year}-${idx}`}
                        className={`py-2 px-1 text-center font-mono tabular-nums rounded-md ${getHeatmapCellStyle(
                          val
                        )}`}
                      >
                        {val === null
                          ? "-"
                          : `${val > 0 ? "+" : ""}${val.toFixed(1)}`}
                      </td>
                    ))}
                    <td
                      className={`py-2 px-2 text-right font-mono tabular-nums font-bold ${
                        row.annualPct >= 0
                          ? "text-teal-600 dark:text-teal-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {formatPct(row.annualPct)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                      {row.benchmarkAnnualPct !== undefined
                        ? formatPct(row.benchmarkAnnualPct)
                        : "-"}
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
