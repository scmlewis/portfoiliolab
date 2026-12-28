"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  ComposedChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowsClockwise, DiceFive, Target } from "@phosphor-icons/react";
import { MonteCarloResult } from "@/lib/quant/types";
import { formatCurrency, formatPct } from "@/lib/format";
import { AnimatedNumber } from "./ui/AnimatedNumber";
import { MetricInfo } from "./ui/MetricInfo";

interface MonteCarloTabProps {
  result: MonteCarloResult | null;
  horizonYears: number;
  onHorizonChange: (years: number) => void;
  numSimulations: number;
  onSimulationsChange: (n: number) => void;
  onRerun: () => void;
}

interface McTooltipPayloadItem {
  name?: string;
  value?: number | [number, number];
}

function MonteCarloTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: McTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="surface-elevated rounded-xl px-3.5 py-2.5 text-xs min-w-[215px]">
      <div className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2 pb-1.5 border-b border-[var(--border-subtle)]">
        {label}
      </div>
      <div className="space-y-1.5">
        {payload.map((entry) => {
          if (Array.isArray(entry.value) && entry.value.length === 2) {
            const bandLabel =
              entry.name === "outerBand" ? "10th–90th band" : "25th–75th band";
            return (
              <div
                key={entry.name}
                className="flex items-center justify-between gap-3"
              >
                <span className="text-slate-500 dark:text-slate-400">
                  {bandLabel}
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {formatCurrency(Number(entry.value[0]), true)} –{" "}
                  {formatCurrency(Number(entry.value[1]), true)}
                </span>
              </div>
            );
          }
          const isMedian = entry.name === "p50";
          return (
            <div
              key={entry.name}
              className="flex items-center justify-between gap-3"
            >
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isMedian ? "bg-blue-600" : "bg-red-600"
                  }`}
                />
                {isMedian ? "Median (50th)" : "Bear case (10th)"}
              </span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-50">
                {formatCurrency(Number(entry.value ?? 0))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MonteCarloTab({
  result,
  horizonYears,
  onHorizonChange,
  numSimulations,
  onSimulationsChange,
  onRerun,
}: MonteCarloTabProps) {
  const [goalInput, setGoalInput] = useState<string>("");

  const goalAmount = useMemo(() => {
    const cleaned = Number(goalInput.replace(/[^0-9.]/g, ""));
    return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : null;
  }, [goalInput]);

  const goalProbabilityPct = useMemo(() => {
    if (!result || !goalAmount || result.finalValues.length === 0) return null;
    const hits = result.finalValues.filter((v) => v >= goalAmount).length;
    return Number(((hits / result.finalValues.length) * 100).toFixed(1));
  }, [result, goalAmount]);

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
      <div className="surface-card rounded-2xl border-dashed p-14 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] flex items-center justify-center mx-auto mb-3.5 text-slate-400 dark:text-slate-500">
          <DiceFive size={24} weight="duotone" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Add holdings to simulate future outcomes
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
          Monte Carlo simulation models thousands of correlated market paths
          using your historical volatility and asset correlations.
        </p>
      </div>
    );
  }

  const { stats } = result;
  const isWithdrawing = result.monthlyCashflow < 0;
  const isContributing = result.monthlyCashflow > 0;

  return (
    <div className="space-y-6">
      {/* Unified Controls + Risk KPI Strip */}
      <div className="surface-card rounded-2xl divide-y divide-[var(--border-subtle)]">
        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Monte Carlo risk projection
              </h3>
              {result.inflationAdjusted && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/45 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                  Real (2.8% CPI)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {numSimulations.toLocaleString()} correlated paths projected{" "}
              {horizonYears} {horizonYears === 1 ? "year" : "years"} ahead
              {isContributing
                ? ` · +${formatCurrency(result.monthlyCashflow)}/mo deposits`
                : isWithdrawing
                ? ` · ${formatCurrency(Math.abs(result.monthlyCashflow))}/mo withdrawals`
                : ""}
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Horizon
              </span>
              <div className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
                {[1, 3, 5, 10].map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => onHorizonChange(yr)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                      horizonYears === yr
                        ? "bg-white dark:bg-[#1e2638] text-blue-600 dark:text-blue-400 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                    }`}
                  >
                    {`${yr}Y`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Paths
              </span>
              <div className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
                {[500, 1000, 2500].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onSimulationsChange(n)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-all cursor-pointer ${
                      numSimulations === n
                        ? "bg-white dark:bg-[#1e2638] text-blue-600 dark:text-blue-400 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all active:scale-[0.98] cursor-pointer"
            >
              <ArrowsClockwise size={14} weight="bold" />
              Re-run
            </button>
          </div>
        </div>

        {/* Unified 4-Column Risk Stat Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)]">
          <div className="p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Median outcome (50th)
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
              <AnimatedNumber
                value={stats.medianFinalValue}
                format={(v) => formatCurrency(v)}
              />
            </div>
            <div className="mt-1.5 text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              <AnimatedNumber
                value={stats.medianReturnPct}
                format={(v) => formatPct(v)}
              />{" "}
              projected
            </div>
          </div>

          <div className="p-5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>
                {isWithdrawing ? "Portfolio survival rate" : "Probability of profit"}
              </span>
              {isWithdrawing && (
                <MetricInfo
                  label="Portfolio survival rate"
                  description="Percentage of simulated market paths where your portfolio stays above $0 through the full withdrawal horizon."
                  benchmark="> 90% high confidence · > 95% conservative retirement floor"
                />
              )}
            </div>
            <div
              className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
                isWithdrawing
                  ? stats.survivalRatePct >= 85
                    ? "text-emerald-600 dark:text-emerald-400"
                    : stats.survivalRatePct >= 65
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-red-600 dark:text-red-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              <AnimatedNumber
                value={
                  isWithdrawing ? stats.survivalRatePct : stats.probabilityOfGainPct
                }
                format={(v) => `${v.toFixed(1)}%`}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
              {isWithdrawing
                ? `Funded through Year ${horizonYears}`
                : `Above ${formatCurrency(result.initialCapital)}`}
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Strong upside (90th)
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
              <AnimatedNumber
                value={stats.p90FinalValue}
                format={(v) => formatCurrency(v)}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
              Top 10% market scenario
            </div>
          </div>

          <div className="p-5">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Downside risk (95% VaR)</span>
              <MetricInfo
                label="95% Value at Risk (VaR)"
                description="The portfolio value threshold exceeded in 95% of simulated paths. CVaR (below) averages the worst 5% of outcomes."
                benchmark="Stress-test floor for adverse markets"
                align="right"
              />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
              <AnimatedNumber
                value={stats.var95Value}
                format={(v) => formatCurrency(v)}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
              Worst 5% avg: {formatCurrency(stats.cvar95Value)}
            </div>
          </div>
        </div>
      </div>

      {/* Percentile Fan Chart (True Bounded Confidence Bands) */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Projected wealth cone (10th to 90th percentile)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Shaded bands span the 10th–90th and 25th–75th percentile outcomes
              over the next {horizonYears}{" "}
              {horizonYears === 1 ? "year" : "years"}
            </p>
          </div>

          {/* Optional Target Goal Overlay */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex items-center">
              <Target
                size={14}
                weight="duotone"
                className="absolute left-2.5 text-amber-600 dark:text-amber-400 pointer-events-none"
              />
              <input
                type="number"
                min={0}
                step={10000}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                aria-label="Target wealth goal in dollars"
                placeholder={`Goal (e.g. ${Math.round(result.initialCapital * 1.5)})`}
                className="no-spinner w-44 pl-8 pr-2.5 py-1.5 font-mono text-xs font-semibold tabular-nums rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-bg)] text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0d111a] focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all"
              />
            </div>
            {goalProbabilityPct !== null && goalAmount !== null && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <span className="font-mono font-bold tabular-nums">
                  {goalProbabilityPct.toFixed(1)}%
                </span>
                <span className="text-[11px] font-medium">
                  chance of {formatCurrency(goalAmount, true)}
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="h-[330px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 6, bottom: 6 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-slate-200/70 dark:text-slate-800/80"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                minTickGap={28}
                padding={{ left: 16, right: 12 }}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={66}
                padding={{ top: 12, bottom: 12 }}
                tickFormatter={(v: number) => formatCurrency(v, true)}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{
                  stroke: "#94a3b8",
                  strokeWidth: 1,
                  strokeDasharray: "3 3",
                }}
                content={<MonteCarloTooltip />}
              />
              <Area
                type="monotone"
                dataKey="outerBand"
                name="outerBand"
                stroke="none"
                fill="#3b82f6"
                fillOpacity={0.13}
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
                stroke="#dc2626"
                strokeWidth={1.6}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              {goalAmount !== null && (
                <ReferenceLine
                  y={goalAmount}
                  stroke="#d97706"
                  strokeWidth={1.75}
                  strokeDasharray="5 4"
                  label={{
                    value: `Goal ${formatCurrency(goalAmount, true)}`,
                    position: "insideTopRight",
                    fill: "#d97706",
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-5 mt-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
            <span className="w-3 h-[2.5px] rounded-full bg-blue-600 inline-block" />
            Median (50th)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-xs bg-blue-600/30 inline-block" />
            25th–75th band
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2.5 rounded-xs bg-blue-500/15 border border-blue-500/30 inline-block" />
            10th–90th band
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-red-600 inline-block" />
            Bear case (10th)
          </span>
        </div>
      </div>
    </div>
  );
}
