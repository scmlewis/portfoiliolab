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
import { Trophy } from "@phosphor-icons/react";
import { StrategyComparisonItem } from "@/lib/quant/types";
import { formatCurrency, formatDateShort, formatPct } from "@/lib/format";

interface CompareTabProps {
  items: StrategyComparisonItem[];
}

interface CompareTooltipItem {
  name?: string;
  value?: number;
  color?: string;
}

function CompareTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: CompareTooltipItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  const sorted = [...payload].sort(
    (a, b) => Number(b.value ?? 0) - Number(a.value ?? 0)
  );

  return (
    <div className="surface-elevated rounded-xl px-3.5 py-2.5 text-xs min-w-[210px]">
      <div className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2 pb-1.5 border-b border-[var(--border-subtle)]">
        {label}
      </div>
      <div className="space-y-1.5">
        {sorted.map((entry) => (
          <div
            key={entry.name}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate max-w-[140px]">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              <span className="truncate">{entry.name}</span>
            </span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-50">
              {formatPct(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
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
      <div className="surface-card rounded-2xl border-dashed p-14 text-center">
        <div className="w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] flex items-center justify-center mx-auto mb-3.5 text-slate-400 dark:text-slate-500">
          <Trophy size={24} weight="duotone" />
        </div>
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Add holdings to compare strategies side by side
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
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
    <div className="space-y-6">
      {/* Unified Hairline Winner Strip */}
      <div className="surface-card rounded-2xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)] overflow-hidden">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Highest total return
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: bestReturn.color }}
            />
            <span className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
              {bestReturn.name}
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatPct(bestReturn.metrics.totalReturnPct)}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Best risk-adjusted (Sharpe)
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: bestSharpe.color }}
            />
            <span className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
              {bestSharpe.name}
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            {bestSharpe.metrics.sharpeRatio.toFixed(2)}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Smallest drawdown
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: lowestDD.color }}
            />
            <span className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
              {lowestDD.name}
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-50">
            -{lowestDD.metrics.maxDrawdownPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Multi-Strategy Chart with Interactive Legend */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Strategy cumulative return comparison (%)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Click any strategy pill below to toggle its curve on the chart
          </p>
        </div>

        {/* Interactive Legend */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {items.map((item) => {
            const hidden = hiddenIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={!hidden}
                onClick={() => toggleSeries(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all active:scale-[0.98] cursor-pointer ${
                  hidden
                    ? "border-[var(--border-subtle)] text-slate-400 dark:text-slate-600 bg-transparent line-through opacity-70"
                    : "border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 bg-[var(--surface-bg)] hover:bg-[var(--surface-subtle)]"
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

        <div className="h-[330px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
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
                padding={{ left: 10, right: 10 }}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={54}
                padding={{ top: 10, bottom: 10 }}
                tickFormatter={(v: number) => `${v.toFixed(0)}%`}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <ReferenceLine
                y={0}
                stroke="#94a3b8"
                strokeDasharray="3 3"
                strokeOpacity={0.6}
              />
              <Tooltip
                cursor={{
                  stroke: "#94a3b8",
                  strokeWidth: 1,
                  strokeDasharray: "3 3",
                }}
                content={<CompareTooltip />}
              />
              {items.map((item) =>
                hiddenIds.has(item.id) ? null : (
                  <Line
                    key={item.id}
                    type="monotone"
                    dataKey={item.id}
                    name={item.name}
                    stroke={item.color}
                    strokeWidth={item.id === "custom-rebalanced" ? 2.6 : 1.8}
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

      {/* Comparison Table */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Performance ledger
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Side-by-side results across the identical historical date range
          </p>
        </div>

        {/* Zero-horizontal-scroll mobile cards */}
        <div className="sm:hidden divide-y divide-[var(--border-subtle)]/70">
          {items.map((item) => {
            const isBestRet = item.id === bestReturn.id;
            const isBestSh = item.id === bestSharpe.id;
            return (
              <div key={item.id} className="py-3.5 first:pt-1 last:pb-0 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                      style={{ backgroundColor: item.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-50 truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.description}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono text-xs tabular-nums font-bold shrink-0 ${
                      isBestRet
                        ? "bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : item.metrics.totalReturnPct >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    {formatPct(item.metrics.totalReturnPct)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-lg bg-[var(--surface-bg)] px-2.5 py-1.5 text-[11px]">
                  <div>
                    <span className="text-slate-400 dark:text-slate-500">End </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                      {formatCurrency(item.metrics.finalValue, true)}
                    </span>
                  </div>
                  <div className="text-center">
                    <span className="text-slate-400 dark:text-slate-500">DD </span>
                    <span className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
                      -{item.metrics.maxDrawdownPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 dark:text-slate-500">Sharpe </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        isBestSh
                          ? "text-blue-600 dark:text-blue-400"
                          : "text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {item.metrics.sharpeRatio.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tablet & Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-slate-400 dark:text-slate-500">
              <th className="pb-3 pr-4 font-semibold">Strategy</th>
              <th className="pb-3 px-3 font-semibold text-right">
                Final value
              </th>
              <th className="pb-3 px-3 font-semibold text-right">
                Total return
              </th>
              <th className="pb-3 px-3 font-semibold text-right">CAGR</th>
              <th className="pb-3 px-3 font-semibold text-right">Max DD</th>
              <th className="pb-3 pl-3 font-semibold text-right">Sharpe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]/70">
            {items.map((item) => {
              const isBestRet = item.id === bestReturn.id;
              const isBestSh = item.id === bestSharpe.id;
              const isBestDD = item.id === lowestDD.id;
              return (
                <tr
                  key={item.id}
                  className="hover:bg-[var(--surface-bg)]/80 transition-colors"
                >
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div>
                        <div className="font-bold text-slate-900 dark:text-slate-50">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.description}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {formatCurrency(item.metrics.finalValue)}
                  </td>
                  <td className="py-3.5 px-3 text-right whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md font-mono tabular-nums font-semibold ${
                        isBestRet
                          ? "bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : item.metrics.totalReturnPct >= 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {formatPct(item.metrics.totalReturnPct)}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {formatPct(item.metrics.annualReturnPct)}
                  </td>
                  <td
                    className={`py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                      isBestDD
                        ? "font-bold text-slate-900 dark:text-slate-100"
                        : "text-red-600 dark:text-red-400"
                    }`}
                  >
                    -{item.metrics.maxDrawdownPct.toFixed(1)}%
                  </td>
                  <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md font-mono tabular-nums font-bold ${
                        isBestSh
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                          : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {item.metrics.sharpeRatio.toFixed(2)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}
