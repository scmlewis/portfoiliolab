"use client";

import React, { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Trophy } from "@phosphor-icons/react";
import { StrategyComparisonItem } from "@/lib/quant/types";
import { formatCurrency, formatDateShort, formatPct } from "@/lib/format";

interface CompareTabProps {
  items: StrategyComparisonItem[];
}

export function CompareTab({ items }: CompareTabProps) {
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());

  const toggleSeries = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < items.length - 1) {
        next.add(id);
      }
      return next;
    });
  };

  const chartData = useMemo(() => {
    if (items.length === 0) return [];
    const baseCurve = items[0].equityCurve;
    return baseCurve.map((pt, idx) => {
      const row: Record<string, string | number> = { date: pt.date };
      for (const item of items) {
        row[item.id] = item.equityCurve[idx]?.returnPct ?? 0;
      }
      return row;
    });
  }, [items]);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-12 text-center">
        <Trophy
          size={36}
          className="mx-auto text-slate-400 dark:text-zinc-500 mb-3"
        />
        <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
          Add holdings to compare strategies side by side
        </h3>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Automatically tests Buy &amp; Hold, Quarterly Rebalancing, Equal
          Weight, Momentum, RSI Mean Reversion, and S&amp;P 500 on the exact
          same dates.
        </p>
      </div>
    );
  }

  const bestReturn = items.reduce((a, b) =>
    b.metrics.totalReturnPct > a.metrics.totalReturnPct ? b : a
  );
  const bestSharpe = items.reduce((a, b) =>
    b.metrics.sharpeRatio > a.metrics.sharpeRatio ? b : a
  );
  const lowestDD = items.reduce((a, b) =>
    b.metrics.maxDrawdownPct < a.metrics.maxDrawdownPct ? b : a
  );

  return (
    <div className="space-y-4">
      {/* Unified Hairline Winner Strip */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#eef0f4] dark:divide-[#1e2636]">
        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            Highest Total Return
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
            {bestReturn.name}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-teal-600 dark:text-teal-400">
            {formatPct(bestReturn.metrics.totalReturnPct)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            Best Risk-Adjusted (Sharpe)
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
            {bestSharpe.name}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
            {bestSharpe.metrics.sharpeRatio.toFixed(2)}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500 dark:text-zinc-400">
            Smallest Drawdown
          </div>
          <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
            {lowestDD.name}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-zinc-50">
            -{lowestDD.metrics.maxDrawdownPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Multi-Strategy Chart with Interactive Legend */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-5">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Strategy Cumulative Return Comparison (%)
          </h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Click any strategy pill below to show or hide its curve
          </p>
        </div>

        {/* Interactive Legend */}
        <div className="flex flex-wrap gap-1.5 mb-4">
          {items.map((item) => {
            const hidden = hiddenIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleSeries(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                  hidden
                    ? "border-slate-200 dark:border-zinc-800 text-slate-400 dark:text-zinc-600 bg-transparent line-through"
                    : "border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 bg-slate-50 dark:bg-zinc-800/70"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: item.color,
                    opacity: hidden ? 0.3 : 1,
                  }}
                />
                <span>{item.name}</span>
              </button>
            );
          })}
        </div>

        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="currentColor"
                className="text-slate-200 dark:text-zinc-800"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tickFormatter={formatDateShort}
                minTickGap={40}
                padding={{ left: 10, right: 10 }}
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={54}
                padding={{ top: 10, bottom: 10 }}
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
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
                formatter={(value: unknown, name: string) => [
                  formatPct(Number(value)),
                  name,
                ]}
              />
              {items.map((item) =>
                hiddenIds.has(item.id) ? null : (
                  <Line
                    key={item.id}
                    type="monotone"
                    dataKey={item.id}
                    name={item.name}
                    stroke={item.color}
                    strokeWidth={item.id === "custom-rebalanced" ? 2.5 : 1.75}
                    strokeDasharray={
                      item.id === "spy-benchmark" ? "4 4" : undefined
                    }
                    dot={false}
                    isAnimationActive={false}
                  />
                )
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Comparison Table with Generous Column Spacing */}
      <div className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-zinc-800 text-slate-500 dark:text-zinc-400">
              <th className="pb-2.5 pr-4 font-medium">Strategy</th>
              <th className="pb-2.5 px-3 font-medium text-right">
                Final Value
              </th>
              <th className="pb-2.5 px-3 font-medium text-right">
                Total Return
              </th>
              <th className="pb-2.5 px-3 font-medium text-right">CAGR</th>
              <th className="pb-2.5 px-3 font-medium text-right">Max DD</th>
              <th className="pb-2.5 pl-3 font-medium text-right">Sharpe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/70">
            {items.map((item) => (
              <tr
                key={item.id}
                className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40"
              >
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-zinc-100">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                        {item.description}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-slate-800 dark:text-zinc-200 whitespace-nowrap">
                  {formatCurrency(item.metrics.finalValue)}
                </td>
                <td
                  className={`py-3 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                    item.metrics.totalReturnPct >= 0
                      ? "text-teal-600 dark:text-teal-400"
                      : "text-red-600 dark:text-red-400"
                  }`}
                >
                  {formatPct(item.metrics.totalReturnPct)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300 whitespace-nowrap">
                  {formatPct(item.metrics.annualReturnPct)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400 whitespace-nowrap">
                  -{item.metrics.maxDrawdownPct.toFixed(1)}%
                </td>
                <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                  {item.metrics.sharpeRatio.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
