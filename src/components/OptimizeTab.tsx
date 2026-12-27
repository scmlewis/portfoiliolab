"use client";

import React, { useState } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import {
  Check,
  Lightning,
  MagicWand,
  ShieldCheck,
} from "@phosphor-icons/react";
import { OptimizationResult } from "@/lib/quant/types";

interface OptimizeTabProps {
  optimization: OptimizationResult | null;
  onApplyWeights: (weights: Record<string, number>) => void;
}

interface FrontierTooltipPayload {
  name?: string;
  payload?: {
    volatilityPct?: number;
    returnPct?: number;
    label?: string;
  };
}

function FrontierTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: FrontierTooltipPayload[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  const data = item.payload;
  if (!data) return null;

  const title = data.label || item.name || "Portfolio";

  return (
    <div className="surface-elevated rounded-xl px-3.5 py-2.5 text-xs min-w-[160px]">
      <div className="font-bold text-slate-900 dark:text-slate-50 mb-1.5 pb-1 border-b border-[var(--border-subtle)]">
        {title}
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Exp. return</span>
          <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {Number(data.returnPct ?? 0).toFixed(1)}%
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500 dark:text-slate-400">Volatility</span>
          <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {Number(data.volatilityPct ?? 0).toFixed(1)}%
          </span>
        </div>
      </div>
    </div>
  );
}

export function OptimizeTab({
  optimization,
  onApplyWeights,
}: OptimizeTabProps) {
  const [goal, setGoal] = useState<"sharpe" | "minvar">("sharpe");
  const [justApplied, setJustApplied] = useState(false);

  if (!optimization) {
    return (
      <div className="surface-card rounded-2xl border-dashed p-14 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] flex items-center justify-center mx-auto mb-3.5 text-slate-400 dark:text-slate-500">
          <MagicWand size={24} weight="duotone" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Add at least 2 assets to run optimization
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
          Modern Portfolio Theory finds the mathematically optimal mix of your
          selected assets to maximize return per unit of risk or minimize
          volatility.
        </p>
      </div>
    );
  }

  const target =
    goal === "sharpe" ? optimization.maxSharpe : optimization.minVariance;
  const { current, frontier, assets, correlationMatrix } = optimization;

  const sharpeDelta = target.sharpeRatio - current.sharpeRatio;
  const volDelta = target.volatilityPct - current.volatilityPct;

  const handleApply = () => {
    onApplyWeights(target.weights);
    setJustApplied(true);
    setTimeout(() => setJustApplied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Unified Optimizer Header + Current vs Optimal Split */}
      <div className="surface-card rounded-2xl overflow-hidden divide-y divide-[var(--border-subtle)]">
        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Modern Portfolio Theory optimizer
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Optimal weights computed from historical covariance and returns
            </p>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setGoal("sharpe")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                goal === "sharpe"
                  ? "bg-white dark:bg-[#1e2638] text-blue-600 dark:text-blue-400 shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Lightning size={14} weight="fill" />
              Max Sharpe
            </button>
            <button
              type="button"
              onClick={() => setGoal("minvar")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                goal === "minvar"
                  ? "bg-white dark:bg-[#1e2638] text-blue-600 dark:text-blue-400 shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <ShieldCheck size={14} weight="fill" />
              Min risk
            </button>
          </div>
        </div>

        {/* Hairline 2-column Current vs Optimal Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)]">
          <div className="p-5 sm:p-6">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3.5">
              Your current mix
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Exp. return
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {current.expectedReturnPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Volatility
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {current.volatilityPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  Sharpe
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
                  {current.sharpeRatio.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 bg-blue-50/45 dark:bg-blue-950/20">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
                {goal === "sharpe"
                  ? "Optimal Max-Sharpe mix"
                  : "Optimal Minimum-Risk mix"}
              </span>
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all active:scale-[0.98] cursor-pointer"
              >
                {justApplied ? (
                  <>
                    <Check size={13} weight="bold" />
                    Applied
                  </>
                ) : (
                  "Apply weights"
                )}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Exp. return
                </div>
                <div className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-700 dark:text-blue-300">
                  {target.expectedReturnPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Volatility
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-xl font-bold tabular-nums text-blue-700 dark:text-blue-300">
                    {target.volatilityPct.toFixed(1)}%
                  </span>
                  {Math.abs(volDelta) >= 0.1 && (
                    <span
                      className={`font-mono text-[10px] font-semibold ${
                        volDelta < 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-slate-400"
                      }`}
                    >
                      {volDelta > 0 ? "+" : ""}
                      {volDelta.toFixed(1)}%
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sharpe
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="font-mono text-xl font-bold tabular-nums text-blue-700 dark:text-blue-300">
                    {target.sharpeRatio.toFixed(2)}
                  </span>
                  {sharpeDelta > 0.01 && (
                    <span className="font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      +{sharpeDelta.toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recommended Weights Strip */}
        <div className="px-5 sm:px-6 py-4 bg-[var(--surface-bg)]/60 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Target allocation:
          </span>
          {Object.entries(target.weights)
            .sort((a, b) => b[1] - a[1])
            .map(([sym, w]) => (
              <div
                key={sym}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-white dark:bg-[#111622] text-xs shadow-2xs"
              >
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {sym}
                </span>
                <span className="font-mono tabular-nums font-bold text-blue-600 dark:text-blue-400">
                  {w.toFixed(1)}%
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Efficient Frontier Chart */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Efficient frontier (risk vs. return)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Upper-left is more efficient — higher expected return per unit of
            volatility
          </p>
        </div>

        <div className="h-[310px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart margin={{ top: 12, right: 24, bottom: 26, left: 6 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-slate-200/70 dark:text-slate-800/80"
              />
              <XAxis
                type="number"
                dataKey="volatilityPct"
                name="Volatility"
                domain={["dataMin - 1", "dataMax + 1"]}
                padding={{ left: 16, right: 16 }}
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: "Annualized volatility (risk %)",
                  position: "insideBottom",
                  offset: -16,
                  fontSize: 11,
                  fill: "#64748b",
                }}
              />
              <YAxis
                type="number"
                dataKey="returnPct"
                name="Return"
                width={52}
                domain={["dataMin - 2", "dataMax + 2"]}
                padding={{ top: 12, bottom: 12 }}
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <ZAxis range={[70, 140]} />
              <Tooltip
                cursor={{ strokeDasharray: "3 3", stroke: "#94a3b8" }}
                content={<FrontierTooltip />}
              />
              <Line
                data={frontier}
                type="monotone"
                dataKey="returnPct"
                name="Efficient frontier"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Scatter
                name="Individual assets"
                data={assets.map((a) => ({
                  volatilityPct: a.volatilityPct,
                  returnPct: a.returnPct,
                  label: a.symbol,
                }))}
                fill="#64748b"
                isAnimationActive={false}
              />
              <Scatter
                name="Your current mix"
                data={[
                  {
                    volatilityPct: current.volatilityPct,
                    returnPct: current.expectedReturnPct,
                    label: "Your current mix",
                  },
                ]}
                fill="#d97706"
                isAnimationActive={false}
              />
              <Scatter
                name="Optimal portfolio"
                data={[
                  {
                    volatilityPct: target.volatilityPct,
                    returnPct: target.expectedReturnPct,
                    label:
                      goal === "sharpe"
                        ? "Optimal Max-Sharpe"
                        : "Optimal Min-Risk",
                  },
                ]}
                fill="#059669"
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-5 mt-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
            Optimal portfolio
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
            Your current mix
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" />
            Individual assets
          </span>
        </div>
      </div>

      {/* Correlation Matrix */}
      <div className="surface-card rounded-2xl p-5 sm:p-6 overflow-x-auto">
        <div className="mb-4">
          <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Asset correlation matrix
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Lower correlation (closer to 0 or negative) provides stronger
            diversification
          </p>
        </div>

        <table className="w-full text-xs border-separate border-spacing-[4px]">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-[var(--surface-card)] p-2 text-left text-slate-400 dark:text-slate-500 font-semibold">
                Asset
              </th>
              {correlationMatrix.symbols.map((s) => (
                <th
                  key={s}
                  className="p-2 text-center font-mono font-bold text-slate-700 dark:text-slate-300"
                >
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {correlationMatrix.symbols.map((rowSym, i) => (
              <tr key={rowSym}>
                <td className="sticky left-0 z-10 bg-[var(--surface-card)] p-2 font-mono font-bold text-slate-700 dark:text-slate-300">
                  {rowSym}
                </td>
                {correlationMatrix.values[i].map((val, j) => {
                  const isDiag = i === j;
                  const bg = isDiag
                    ? "bg-[var(--surface-subtle)] text-slate-400 dark:text-slate-500"
                    : val > 0.7
                    ? "bg-red-500/12 dark:bg-red-500/20 text-red-700 dark:text-red-300 font-semibold"
                    : val < 0.25
                    ? "bg-emerald-500/12 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-semibold"
                    : "bg-[var(--surface-bg)] text-slate-700 dark:text-slate-300";
                  return (
                    <td
                      key={`${rowSym}-${j}`}
                      className={`p-2.5 text-center font-mono tabular-nums rounded-lg ${bg}`}
                    >
                      {val.toFixed(2)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
