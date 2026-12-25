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

export function OptimizeTab({
  optimization,
  onApplyWeights,
}: OptimizeTabProps) {
  const [goal, setGoal] = useState<"sharpe" | "minvar">("sharpe");
  const [justApplied, setJustApplied] = useState(false);

  if (!optimization) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-12 text-center">
        <MagicWand
          size={36}
          className="mx-auto text-slate-400 dark:text-zinc-500 mb-3"
        />
        <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
          Add at least 2 assets to run portfolio optimization
        </h3>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 max-w-md mx-auto">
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

  const handleApply = () => {
    onApplyWeights(target.weights);
    setJustApplied(true);
    setTimeout(() => setJustApplied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Unified Optimizer Header + Current vs Optimal Split */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] overflow-hidden divide-y divide-[#eef0f4] dark:divide-[#1e2636]">
        <div className="p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Modern Portfolio Theory Optimizer
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Optimal weights computed from historical covariance and returns
            </p>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-[#f0f2f6] dark:bg-[#0b0e14] border border-[#e4e7ec] dark:border-[#232b3b]">
            <button
              type="button"
              onClick={() => setGoal("sharpe")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                goal === "sharpe"
                  ? "bg-white dark:bg-[#1a202e] text-blue-700 dark:text-blue-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Lightning size={14} weight="fill" />
              Max Sharpe
            </button>
            <button
              type="button"
              onClick={() => setGoal("minvar")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                goal === "minvar"
                  ? "bg-white dark:bg-[#1a202e] text-blue-700 dark:text-blue-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <ShieldCheck size={14} weight="fill" />
              Min Risk
            </button>
          </div>
        </div>

        {/* Hairline 2-column Current vs Optimal Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 dark:divide-zinc-800">
          <div className="p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-zinc-400 mb-3">
              Your Current Mix
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Exp. Return
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                  {current.expectedReturnPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Volatility
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                  {current.volatilityPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Sharpe
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                  {current.sharpeRatio.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 bg-blue-50/40 dark:bg-blue-950/20">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                {goal === "sharpe"
                  ? "Optimal Max-Sharpe Mix"
                  : "Optimal Minimum-Risk Mix"}
              </span>
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white transition-all active:scale-[0.98] cursor-pointer"
              >
                {justApplied ? (
                  <>
                    <Check size={13} weight="bold" />
                    Applied
                  </>
                ) : (
                  "Apply Weights"
                )}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  Exp. Return
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-300">
                  {target.expectedReturnPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  Volatility
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-300">
                  {target.volatilityPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  Sharpe
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-300">
                  {target.sharpeRatio.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recommended Weights Strip */}
        <div className="px-5 py-3.5 bg-slate-50/60 dark:bg-zinc-950/40 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 mr-1">
            Target weights:
          </span>
          {Object.entries(target.weights)
            .sort((a, b) => b[1] - a[1])
            .map(([sym, w]) => (
              <div
                key={sym}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs"
              >
                <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                  {sym}
                </span>
                <span className="font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                  {w.toFixed(1)}%
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Efficient Frontier Chart */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Efficient Frontier (Risk vs. Return)
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Upper-left is more efficient (higher expected return per unit of
            volatility)
          </p>
        </div>

        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart margin={{ top: 12, right: 24, bottom: 24, left: 6 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-slate-200 dark:text-zinc-800"
              />
              <XAxis
                type="number"
                dataKey="volatilityPct"
                name="Volatility"
                domain={["dataMin - 1", "dataMax + 1"]}
                padding={{ left: 16, right: 16 }}
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
                label={{
                  value: "Annualized Volatility (Risk %)",
                  position: "insideBottom",
                  offset: -14,
                  fontSize: 11,
                  fill: "#71717a",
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
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <ZAxis range={[64, 120]} />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                contentStyle={{
                  backgroundColor: "var(--surface-card)",
                  borderColor: "var(--border-subtle)",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
                formatter={(v: unknown, name: string) => [
                  `${Number(v).toFixed(1)}%`,
                  name,
                ]}
              />
              <Line
                data={frontier}
                type="monotone"
                dataKey="returnPct"
                name="Efficient Frontier"
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
              <Scatter
                name="Individual Assets"
                data={assets.map((a) => ({
                  volatilityPct: a.volatilityPct,
                  returnPct: a.returnPct,
                  label: a.symbol,
                }))}
                fill="#64748b"
                isAnimationActive={false}
              />
              <Scatter
                name="Your Current Mix"
                data={[
                  {
                    volatilityPct: current.volatilityPct,
                    returnPct: current.expectedReturnPct,
                  },
                ]}
                fill="#d97706"
                isAnimationActive={false}
              />
              <Scatter
                name="Optimal Portfolio"
                data={[
                  {
                    volatilityPct: target.volatilityPct,
                    returnPct: target.expectedReturnPct,
                  },
                ]}
                fill="#0d9488"
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-5 mt-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" />
            Optimal Portfolio
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
            Your Current Mix
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" />
            Individual Assets
          </span>
        </div>
      </div>

      {/* Correlation Matrix */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-5 overflow-x-auto">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Asset Correlation Matrix
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Lower correlation (closer to 0 or negative) provides stronger
            diversification
          </p>
        </div>

        <table className="w-full text-xs border-collapse">
          <thead>
            <tr>
              <th className="p-2 text-left text-slate-500 font-medium">
                Asset
              </th>
              {correlationMatrix.symbols.map((s) => (
                <th
                  key={s}
                  className="p-2 text-center font-mono font-semibold text-slate-700 dark:text-zinc-300"
                >
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {correlationMatrix.symbols.map((rowSym, i) => (
              <tr key={rowSym}>
                <td className="p-2 font-mono font-semibold text-slate-700 dark:text-zinc-300">
                  {rowSym}
                </td>
                {correlationMatrix.values[i].map((val, j) => {
                  const isDiag = i === j;
                  const bg = isDiag
                    ? "bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400"
                    : val > 0.7
                    ? "bg-rose-100/80 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300"
                    : val < 0.25
                    ? "bg-emerald-100/80 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
                    : "bg-slate-50 dark:bg-zinc-900 text-slate-700 dark:text-zinc-300";
                  return (
                    <td
                      key={`${rowSym}-${j}`}
                      className={`p-2 text-center font-mono tabular-nums rounded-md border border-white dark:border-zinc-950 ${bg}`}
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
