"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CaretDown,
  CaretUp,
  CheckCircle,
  MagnifyingGlass,
  Plus,
  Scales,
  SlidersHorizontal,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { Holding, RebalanceFrequency } from "@/lib/quant/types";
import { PORTFOLIO_PRESETS } from "@/lib/quant/presets";
import { CURATED_SYMBOLS } from "@/lib/symbols";
import { formatCurrency } from "@/lib/format";

interface SearchOption {
  symbol: string;
  name: string;
  category: string;
  exchange?: string;
}

interface PortfolioBuilderProps {
  holdings: Holding[];
  onAddHolding: (symbol: string, name?: string) => void;
  onRemoveHolding: (symbol: string) => void;
  onWeightChange: (symbol: string, weight: number) => void;
  onEqualize: () => void;
  onNormalize: () => void;
  onApplyPreset: (presetId: string) => void;
  activePresetId: string | null;
  initialCapital: number;
  onInitialCapitalChange: (val: number) => void;
  monthlyContribution: number;
  onMonthlyContributionChange: (val: number) => void;
  rebalance: RebalanceFrequency;
  onRebalanceChange: (freq: RebalanceFrequency) => void;
}

const REBALANCE_OPTIONS: Array<{ value: RebalanceFrequency; label: string }> = [
  { value: "never", label: "None" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "annually", label: "Yearly" },
];

const REBALANCE_SHORT: Record<RebalanceFrequency, string> = {
  never: "No rebalance",
  monthly: "Monthly",
  quarterly: "Quarterly",
  annually: "Yearly",
};

const CAPITAL_PRESETS = [10000, 50000, 100000, 250000];
const DCA_PRESETS = [0, 500, 1000, 2500];

export function PortfolioBuilder({
  holdings,
  onAddHolding,
  onRemoveHolding,
  onWeightChange,
  onEqualize,
  onNormalize,
  onApplyPreset,
  activePresetId,
  initialCapital,
  onInitialCapitalChange,
  monthlyContribution,
  onMonthlyContributionChange,
  rebalance,
  onRebalanceChange,
}: PortfolioBuilderProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchOption[]>([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isParamsOpen, setIsParamsOpen] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const templateMenuRef = useRef<HTMLDivElement>(null);

  const totalWeight = holdings.reduce((sum, h) => sum + h.weight, 0);
  const isBalanced = Math.abs(totalWeight - 100) < 0.5;
  const existingSymbols = new Set(holdings.map((h) => h.symbol));

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setIsSearchOpen(false);
      }
      if (
        templateMenuRef.current &&
        !templateMenuRef.current.contains(e.target as Node)
      ) {
        setIsTemplatesOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(
        CURATED_SYMBOLS.filter((s) => !existingSymbols.has(s.symbol))
          .slice(0, 8)
          .map((s) => ({
            symbol: s.symbol,
            name: s.name,
            category: s.category,
          }))
      );
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setResults(Array.isArray(data.results) ? data.results : []);
        }
      } catch {
        // ignore aborts
      } finally {
        setIsSearching(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, holdings.length]);

  const handleSelectSymbol = (symbol: string, name?: string) => {
    onAddHolding(symbol, name);
    setQuery("");
    setIsSearchOpen(false);
  };

  const activePresetName =
    PORTFOLIO_PRESETS.find((p) => p.id === activePresetId)?.name ?? "Templates";

  return (
    <aside className="rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] divide-y divide-[#eef0f4] dark:divide-[#1e2636]">
      {/* Main Holdings Area */}
      <div className="p-5 space-y-5">
        {/* Header with quiet Templates dropdown */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Holdings
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEqualize}
              disabled={holdings.length === 0}
              title="Equalize all weights"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800/70 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Scales size={13} />
              Equal
            </button>

            <div ref={templateMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsTemplatesOpen((o) => !o)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-300 bg-slate-100/80 dark:bg-zinc-800/70 hover:bg-slate-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <span>{activePresetName}</span>
                <CaretDown size={12} />
              </button>

              {isTemplatesOpen && (
                <div className="absolute right-0 z-30 mt-1.5 w-60 rounded-xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] shadow-lg py-1 overflow-hidden">
                  <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                    Starter Portfolios
                  </div>
                  {PORTFOLIO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onApplyPreset(preset.id);
                        setIsTemplatesOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left hover:bg-[#f7f8fa] dark:hover:bg-[#1a202e] transition-colors cursor-pointer ${
                        activePresetId === preset.id
                          ? "bg-blue-50/70 dark:bg-blue-950/35"
                          : ""
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                        {preset.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-snug">
                        {preset.tagline}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clean Ticker Search */}
        <div ref={searchBoxRef} className="relative">
          <label htmlFor="ticker-search" className="sr-only">
            Add stock or ETF ticker
          </label>
          <div className="relative flex items-center">
            <MagnifyingGlass
              size={15}
              className="absolute left-3.5 text-slate-400 dark:text-zinc-500 pointer-events-none"
            />
            <input
              id="ticker-search"
              type="text"
              value={query}
              onFocus={() => setIsSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setIsSearchOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && query.trim()) {
                  e.preventDefault();
                  const first = results[0];
                  if (first) {
                    handleSelectSymbol(first.symbol, first.name);
                  } else {
                    handleSelectSymbol(query.trim().toUpperCase());
                  }
                }
              }}
              placeholder="Add stock or ETF..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#e4e7ec] dark:border-[#232b3b] bg-[#f7f8fa] dark:bg-[#0b0e14] text-[#0c111d] dark:text-[#f2f4f7] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600 transition-all"
            />
          </div>

          {isSearchOpen && (
            <div className="absolute z-30 mt-1.5 w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg overflow-hidden max-h-64 overflow-y-auto">
              {!query.trim() && (
                <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400 dark:text-zinc-500 border-b border-slate-100 dark:border-zinc-800">
                  Popular Assets
                </div>
              )}
              {isSearching && (
                <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-zinc-400">
                  Searching tickers...
                </div>
              )}
              {!isSearching && results.length === 0 && query.trim() && (
                <button
                  type="button"
                  onClick={() => handleSelectSymbol(query.trim().toUpperCase())}
                  className="w-full px-3 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    Add &ldquo;{query.trim().toUpperCase()}&rdquo;
                  </span>
                  <Plus size={15} className="text-emerald-600" />
                </button>
              )}
              {results.map((item) => {
                const added = existingSymbols.has(item.symbol);
                return (
                  <button
                    key={item.symbol}
                    type="button"
                    disabled={added}
                    onClick={() => handleSelectSymbol(item.symbol, item.name)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-zinc-800/80 disabled:opacity-45 flex items-center justify-between gap-2 border-b last:border-b-0 border-slate-100 dark:border-zinc-800/60 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
                          {item.symbol}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-zinc-500">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {item.name}
                      </p>
                    </div>
                    {added ? (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 shrink-0">
                        Added
                      </span>
                    ) : (
                      <Plus
                        size={14}
                        className="text-slate-400 dark:text-zinc-500 shrink-0"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Quiet Stacked Allocation Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400">
              {isBalanced ? (
                <CheckCircle
                  size={14}
                  weight="fill"
                  className="text-teal-600 dark:text-teal-400"
                />
              ) : (
                <WarningCircle
                  size={14}
                  weight="fill"
                  className="text-amber-500"
                />
              )}
              <span>Allocated</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  isBalanced
                    ? "text-slate-900 dark:text-zinc-100"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {totalWeight.toFixed(0)}%
              </span>
            </div>
            {!isBalanced && holdings.length > 0 && (
              <button
                type="button"
                onClick={onNormalize}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Auto-fit 100%
              </button>
            )}
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden flex gap-0.5">
            {holdings.map((h) => {
              const widthPct =
                totalWeight > 0
                  ? (h.weight / Math.max(totalWeight, 100)) * 100
                  : 0;
              return (
                <div
                  key={h.symbol}
                  style={{
                    width: `${widthPct}%`,
                    backgroundColor: h.color,
                  }}
                  title={`${h.symbol}: ${h.weight.toFixed(1)}%`}
                  className="h-full rounded-full transition-all duration-150"
                />
              );
            })}
          </div>
        </div>

        {/* Spacious Holdings Slider List */}
        {holdings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 py-8 px-4 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
              No holdings yet
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
              Search a ticker above or choose a template.
            </p>
          </div>
        ) : (
          <div className="space-y-4 pt-1">
            {holdings.map((h) => (
              <div key={h.symbol} className="space-y-2 group">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: h.color }}
                    />
                    <span className="font-mono text-sm font-semibold text-slate-900 dark:text-zinc-100 shrink-0">
                      {h.symbol}
                    </span>
                    <span
                      title={h.name}
                      className="text-xs text-slate-400 dark:text-zinc-500 truncate"
                    >
                      {h.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <div className="relative flex items-center">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        aria-label={`${h.symbol} weight percentage`}
                        value={Math.round(h.weight * 10) / 10}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          onWeightChange(
                            h.symbol,
                            Number.isFinite(v)
                              ? Math.max(0, Math.min(100, v))
                              : 0
                          );
                        }}
                        className="no-spinner w-13 pr-4 pl-1.5 py-1 text-right font-mono text-xs font-semibold tabular-nums rounded-lg border border-transparent hover:border-[#d0d5dd] dark:hover:border-[#323d52] focus:border-blue-600 bg-[#f7f8fa] dark:bg-[#1a202e] text-[#0c111d] dark:text-[#f2f4f7] focus:outline-none transition-colors"
                      />
                      <span className="absolute right-1.5 text-[11px] text-slate-400 pointer-events-none">
                        %
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveHolding(h.symbol)}
                      aria-label={`Remove ${h.symbol}`}
                      className="p-1 rounded-lg text-slate-300 dark:text-zinc-600 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                </div>

                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label={`${h.symbol} allocation slider`}
                  value={h.weight}
                  onChange={(e) =>
                    onWeightChange(h.symbol, Number(e.target.value))
                  }
                  style={
                    {
                      "--slider-color": h.color,
                      "--slider-pct": `${Math.min(100, Math.max(0, h.weight))}%`,
                    } as React.CSSProperties
                  }
                  className="weight-slider w-full"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible Parameters Drawer (Capital, DCA, Rebalancing) */}
      <div>
        <button
          type="button"
          onClick={() => setIsParamsOpen((o) => !o)}
          className="w-full px-5 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50/70 dark:hover:bg-zinc-900/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal
              size={15}
              className="text-slate-400 dark:text-zinc-500 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                Parameters
              </div>
              <div className="text-[11px] font-mono text-slate-400 dark:text-zinc-500 truncate">
                {formatCurrency(initialCapital, true)} |{" "}
                {monthlyContribution > 0
                  ? `+${formatCurrency(monthlyContribution)}/mo`
                  : "$0/mo"}{" "}
                | {REBALANCE_SHORT[rebalance]}
              </div>
            </div>
          </div>
          {isParamsOpen ? (
            <CaretUp size={14} className="text-slate-400 shrink-0" />
          ) : (
            <CaretDown size={14} className="text-slate-400 shrink-0" />
          )}
        </button>

        {isParamsOpen && (
          <div className="px-5 pb-5 pt-1 space-y-4">
            {/* Starting Investment */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="initial-capital"
                  className="text-xs text-slate-500 dark:text-zinc-400"
                >
                  Starting Investment
                </label>
                <div className="flex gap-1">
                  {CAPITAL_PRESETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => onInitialCapitalChange(amt)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                        initialCapital === amt
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                          : "text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
                      }`}
                    >
                      ${amt / 1000}k
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-sm font-mono text-slate-400">
                  $
                </span>
                <input
                  id="initial-capital"
                  type="number"
                  min={1000}
                  step={1000}
                  value={initialCapital}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) {
                      onInitialCapitalChange(v);
                    }
                  }}
                  className="no-spinner w-full pl-7 pr-3 py-2 font-mono text-sm font-semibold tabular-nums rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              </div>
            </div>

            {/* Monthly Deposit (DCA) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="monthly-dca"
                  className="text-xs text-slate-500 dark:text-zinc-400"
                >
                  Monthly Deposit (DCA)
                </label>
                <div className="flex gap-1">
                  {DCA_PRESETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => onMonthlyContributionChange(amt)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                        monthlyContribution === amt
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                          : "text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200"
                      }`}
                    >
                      {amt === 0
                        ? "$0"
                        : amt >= 1000
                        ? `$${amt / 1000}k`
                        : `$${amt}`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-sm font-mono text-slate-400">
                  $
                </span>
                <input
                  id="monthly-dca"
                  type="number"
                  min={0}
                  step={100}
                  value={monthlyContribution}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) {
                      onMonthlyContributionChange(v);
                    }
                  }}
                  className="no-spinner w-full pl-7 pr-12 py-2 font-mono text-sm font-semibold tabular-nums rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                <span className="absolute right-3 text-xs text-slate-400 pointer-events-none">
                  / mo
                </span>
              </div>
            </div>

            {/* Rebalancing */}
            <div className="space-y-1.5">
              <label className="block text-xs text-slate-500 dark:text-zinc-400">
                Rebalancing
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-950">
                {REBALANCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onRebalanceChange(opt.value)}
                    className={`py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      rebalance === opt.value
                        ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs"
                        : "text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
