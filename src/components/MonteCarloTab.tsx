"use client";

import React, { useMemo } from "react";
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowsClockwise, DiceFive } from "@phosphor-icons/react";
import { MonteCarloResult } from "@/lib/quant/types";
import { formatCurrency, formatPct } from "@/lib/format";

interface MonteCarloTabProps {
  result: MonteCarloResult | null;
  horizonYears: number;
  onHorizonChange: (years: number) => void;
  numSimulations: number;
  onSimulationsChange: (n: number) => void;
  onRerun: () => void;
}

export function MonteCarloTab({
  result,
  horizonYears,
  onHorizonChange,
  numSimulations,
  onSimulationsChange,
  onRerun,
}: MonteCarloTabProps) {
  // Build true range-band data so shading ONLY fills between P10-P90 and P25-P75 (never down to $0)
  const chartData = useMemo(() => {
    if (!result) return [];
    return result.paths.map((p) => ({
      ...p,
      outerBand: [p.p10, p.p90] as [number, number],
      innerBand: [p.p25, p.p75] as [number, number],
    }));
  }, [result]);

  if (!result) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-12 text-center">
        <DiceFive
          size={36}
          className="mx-auto text-slate-400 dark:text-zinc-500 mb-3"
        />
        <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
          Add holdings to simulate future outcomes
        </h3>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Monte Carlo simulation models thousands of correlated market paths
          using your historical volatility and asset correlations.
        </p>
      </div>
    );
  }

  const { stats } = result;

  return (
    <div className="space-y-4">
      {/* Unified Controls + Risk KPI Strip */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] overflow-hidden divide-y divide-[#eef0f4] dark:divide-[#1e2636]">
        <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Monte Carlo Risk Projection
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {numSimulations.toLocaleString()} correlated paths projected{" "}
              {horizonYears} {horizonYears === 1 ? "year" : "years"} ahead
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Horizon:
              </span>
              <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-zinc-950 border border-slate-200/70 dark:border-zinc-800">
                {[1, 3, 5].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => onHorizonChange(yr)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      horizonYears === yr
                        ? "bg-white dark:bg-[#1a202e] text-blue-700 dark:text-blue-400 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {`${yr}Y`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Paths:
              </span>
              <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-zinc-950 border border-slate-200/70 dark:border-zinc-800">
                {[500, 1000, 2500].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onSimulationsChange(n)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      numSimulations === n
                        ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs"
                        : "text-slate-600 dark:text-zinc-400"
                    }`}
                  >
                    {n.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onRerun}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-all active:scale-[0.98] cursor-pointer"
            >
              <ArrowsClockwise size={14} />
              Re-run
            </button>
          </div>
        </div>

        {/* Unified 4-Column Risk Stat Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-zinc-800">
          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              Median Outcome (50th)
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
              {formatCurrency(stats.medianFinalValue)}
            </div>
            <div className="mt-1 text-[11px] font-mono font-semibold text-teal-600 dark:text-teal-400">
              {formatPct(stats.medianReturnPct)} projected
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Probability of Profit
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-teal-600 dark:text-teal-400">
              {stats.probabilityOfGainPct.toFixed(1)}%
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
              Ending above {formatCurrency(result.initialCapital)}
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              Strong Upside (90th)
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
              {formatCurrency(stats.p90FinalValue)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
              Top 10% market scenario
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-slate-500 dark:text-zinc-400">
              Downside Risk (95% VaR)
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {formatCurrency(stats.var95Value)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
              Worst 5% tail avg: {formatCurrency(stats.cvar95Value)}
            </div>
          </div>
        </div>
      </div>

      {/* Percentile Fan Chart (True Bounded Confidence Bands) */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Projected Wealth Cone (10th to 90th Percentile)
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Shaded bands span the 10th-90th and 25th-75th percentile outcomes
            over the next {horizonYears}{" "}
            {horizonYears === 1 ? "year" : "years"}
          </p>
        </div>

        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 6, bottom: 6 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-slate-200 dark:text-zinc-800"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                minTickGap={28}
                padding={{ left: 16, right: 12 }}
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={66}
                padding={{ top: 12, bottom: 12 }}
                tickFormatter={(v: number) => formatCurrency(v, true)}
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--surface-card)",
                  borderColor: "var(--border-subtle)",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
                formatter={(value: unknown, name: string) => {
                  if (Array.isArray(value) && value.length === 2) {
                    const label =
                      name === "outerBand"
                        ? "10th-90th Range"
                        : "25th-75th Range";
                    return [
                      `${formatCurrency(Number(value[0]))} to ${formatCurrency(
                        Number(value[1])
                      )}`,
                      label,
                    ];
                  }
                  const labels: Record<string, string> = {
                    p50: "Median (50th)",
                    p10: "Bear Case (10th)",
                  };
                  return [formatCurrency(Number(value)), labels[name] ?? name];
                }}
              />
              <Area
                type="monotone"
                dataKey="outerBand"
                name="outerBand"
                stroke="none"
                fill="#3b82f6"
                fillOpacity={0.14}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="innerBand"
                name="innerBand"
                stroke="none"
                fill="#2563eb"
                fillOpacity={0.22}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="p50"
                name="p50"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="p10"
                name="p10"
                stroke="#d92d20"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-5 mt-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-blue-600 inline-block" />
            Median (50th)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-xs bg-blue-600/30 inline-block" />
            25th-75th Band
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-xs bg-blue-500/15 border border-blue-500/30 inline-block" />
            10th-90th Band
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-red-600 inline-block" />
            Bear Case (10th)
          </span>
        </div>
      </div>
    </div>
  );
}
