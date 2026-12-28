"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowsDownUp,
  CaretDown,
  Check,
  CheckCircle,
  ClipboardText,
  Funnel,
  MagnifyingGlass,
  Plus,
  Rows,
  Scales,
  SlidersHorizontal,
  Sparkle,
  Trash,
  WarningCircle,
  X,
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
  onRemoveZeroWeight: () => void;
  onWeightChange: (symbol: string, weight: number) => void;
  onEqualize: () => void;
  onNormalize: () => void;
  onApplyPreset: (presetId: string) => void;
  onBulkImport: (entries: Array<{ symbol: string; weight: number }>) => void;
  activePresetId: string | null;
  initialCapital: number;
  onInitialCapitalChange: (val: number) => void;
  monthlyContribution: number;
  onMonthlyContributionChange: (val: number) => void;
  rebalance: RebalanceFrequency;
  onRebalanceChange: (freq: RebalanceFrequency) => void;
  inflationAdjusted: boolean;
  onInflationAdjustedChange: (val: boolean) => void;
}

const REBALANCE_OPTIONS: Array<{ value: RebalanceFrequency; label: string }> = [
  { value: "never", label: "None" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "annually", label: "Yearly" },
  { value: "threshold5", label: "±5% Drift" },
];

const REBALANCE_SHORT: Record<RebalanceFrequency, string> = {
  never: "No rebalance",
  monthly: "Monthly",
  quarterly: "Quarterly",
  annually: "Yearly",
  threshold5: "±5% Drift",
};

const CAPITAL_PRESETS = [10000, 50000, 100000, 250000];
const DCA_PRESETS = [0, 500, 1000, 2500];
const WITHDRAW_PRESETS = [500, 1000, 2000, 4000];

export function PortfolioBuilder({
  holdings,
  onAddHolding,
  onRemoveHolding,
  onRemoveZeroWeight,
  onWeightChange,
  onEqualize,
  onNormalize,
  onApplyPreset,
  onBulkImport,
  activePresetId,
  initialCapital,
  onInitialCapitalChange,
  monthlyContribution,
  onMonthlyContributionChange,
  rebalance,
  onRebalanceChange,
  inflationAdjusted,
  onInflationAdjustedChange,
}: PortfolioBuilderProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchOption[]>([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isParamsOpen, setIsParamsOpen] = useState(false);
  const [sortMode, setSortMode] = useState<"default" | "weight" | "alpha">(
    "default"
  );
  const [isCompact, setIsCompact] = useState(false);
  const [holdingFilter, setHoldingFilter] = useState("");
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const templateMenuRef = useRef<HTMLDivElement>(null);

  const totalWeight = holdings.reduce((sum, h) => sum + h.weight, 0);
  const isBalanced = Math.abs(totalWeight - 100) < 0.5;
  const zeroWeightCount = holdings.filter((h) => h.weight <= 0).length;
  const existingSymbols = new Set(holdings.map((h) => h.symbol));

  const displayedHoldings = useMemo(() => {
    const q = holdingFilter.trim().toLowerCase();
    const filtered = q
      ? holdings.filter(
          (h) =>
            h.symbol.toLowerCase().includes(q) ||
            h.name.toLowerCase().includes(q)
        )
      : holdings;
    if (sortMode === "weight") {
      return [...filtered].sort((a, b) => b.weight - a.weight);
    }
    if (sortMode === "alpha") {
      return [...filtered].sort((a, b) => a.symbol.localeCompare(b.symbol));
    }
    return filtered;
  }, [holdings, sortMode, holdingFilter]);

  const handleSubmitImport = (e: React.FormEvent) => {
    e.preventDefault();
    const tokens = importText
      .split(/[\n,;]+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const parsed: Array<{ symbol: string; weight: number }> = [];
    const seen = new Set<string>();
    for (const token of tokens) {
      // Matches "VTI 40", "VTI:40%", "VTI = 40.5", or just "VTI"
      const match = token.match(
        /^([A-Za-z0-9.\-^=]{1,12})(?:[\s:=]+([0-9]+(?:\.[0-9]+)?)%?)?$/
      );
      if (!match) continue;
      const symbol = match[1].toUpperCase();
      if (seen.has(symbol)) continue;
      seen.add(symbol);
      const rawWeight = match[2] !== undefined ? Number(match[2]) : NaN;
      parsed.push({
        symbol,
        weight: Number.isFinite(rawWeight)
          ? Math.max(0, Math.min(100, rawWeight))
          : -1,
      });
    }

    if (parsed.length === 0) return;

    // If weights were omitted, distribute equally
    const hasMissing = parsed.some((p) => p.weight < 0);
    const finalized = hasMissing
      ? parsed.map((p, idx) => {
          const base = Math.floor(1000 / parsed.length) / 10;
          const rem = Number((100 - base * parsed.length).toFixed(1));
          return {
            symbol: p.symbol,
            weight: idx === 0 ? Number((base + rem).toFixed(1)) : base,
          };
        })
      : parsed;

    onBulkImport(finalized);
    setImportText("");
    setIsImportOpen(false);
  };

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
    <aside className="surface-card rounded-2xl divide-y divide-[var(--border-subtle)] overflow-visible">
      {/* Main Holdings Area */}
      <div className="p-5 space-y-5">
        {/* Header with Equalize & Templates */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Allocation
            </h2>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsImportOpen((o) => !o)}
              title="Paste or bulk import tickers"
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-all active:scale-[0.97] cursor-pointer ${
                isImportOpen
                  ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-[var(--surface-subtle)]"
              }`}
            >
              <ClipboardText size={13} />
              <span className="hidden xl:inline">Paste</span>
            </button>

            <button
              type="button"
              onClick={onEqualize}
              disabled={holdings.length === 0}
              title="Split weights equally"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-[var(--surface-subtle)] disabled:opacity-40 transition-all active:scale-[0.97] cursor-pointer"
            >
              <Scales size={13} />
              Equal
            </button>

            <div ref={templateMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsTemplatesOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition-all active:scale-[0.98] cursor-pointer"
              >
                <Sparkle
                  size={12}
                  weight="fill"
                  className="text-blue-600 dark:text-blue-400"
                />
                <span className="max-w-[110px] truncate">
                  {activePresetName}
                </span>
                <CaretDown
                  size={12}
                  className={`transition-transform duration-150 ${
                    isTemplatesOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {isTemplatesOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="surface-elevated absolute right-0 z-30 mt-2 w-68 rounded-xl py-1.5 overflow-hidden"
                  >
                    <div className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Starter portfolios
                    </div>
                    {PORTFOLIO_PRESETS.map((preset) => {
                      const isSelected = activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onApplyPreset(preset.id);
                            setIsTemplatesOpen(false);
                          }}
                          className={`w-full px-3.5 py-2.5 text-left flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-blue-50/75 dark:bg-blue-950/35"
                              : "hover:bg-[var(--surface-subtle)]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              className={`text-xs font-semibold ${
                                isSelected
                                  ? "text-blue-700 dark:text-blue-300"
                                  : "text-slate-900 dark:text-slate-100"
                              }`}
                            >
                              {preset.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                              {preset.tagline}
                            </div>
                          </div>
                          {isSelected && (
                            <Check
                              size={14}
                              weight="bold"
                              className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
                            />
                          )}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Bulk Paste / Import Drawer */}
        <AnimatePresence initial={false}>
          {isImportOpen && (
            <motion.form
              onSubmit={handleSubmitImport}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-bg)] p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    Bulk paste tickers (up to 50)
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsImportOpen(false)}
                    aria-label="Close bulk import"
                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="VTI 30, VXUS 20, BND 20, QQQ 15, GLD 15&#10;or one ticker per line (weights optional)"
                  className="w-full px-2.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-white dark:bg-[#0d111a] font-mono text-[11px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 resize-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsImportOpen(false)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!importText.trim()}
                    className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 cursor-pointer"
                  >
                    Import portfolio
                  </button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Ticker Search */}
        <div ref={searchBoxRef} className="relative">
          <label htmlFor="ticker-search" className="sr-only">
            Add stock or ETF ticker
          </label>
          <div className="relative flex items-center">
            <MagnifyingGlass
              size={15}
              className="absolute left-3.5 text-slate-400 dark:text-slate-500 pointer-events-none"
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
                } else if (e.key === "Escape") {
                  setIsSearchOpen(false);
                }
              }}
              placeholder="Search ticker or ETF (e.g. VOO, AAPL)..."
              className="w-full pl-9.5 pr-3.5 py-2.5 text-xs font-medium rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-bg)] text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#0d111a] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 transition-all"
            />
          </div>

          <AnimatePresence>
            {isSearchOpen && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.12 }}
                className="surface-elevated absolute z-30 mt-1.5 w-full rounded-xl overflow-hidden max-h-68 overflow-y-auto"
              >
                {!query.trim() && (
                  <div className="px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-[var(--border-subtle)] bg-[var(--surface-bg)]/60">
                    Popular ETFs &amp; stocks
                  </div>
                )}
                {isSearching && (
                  <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
                    Searching tickers...
                  </div>
                )}
                {!isSearching && results.length === 0 && query.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectSymbol(query.trim().toUpperCase())
                    }
                    className="w-full px-3.5 py-3 text-left text-xs hover:bg-[var(--surface-subtle)] flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                      Add &ldquo;{query.trim().toUpperCase()}&rdquo;
                    </span>
                    <Plus
                      size={14}
                      weight="bold"
                      className="text-blue-600 dark:text-blue-400"
                    />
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
                      className="w-full px-3.5 py-2.5 text-left hover:bg-[var(--surface-subtle)] disabled:opacity-45 flex items-center justify-between gap-2 border-b last:border-b-0 border-[var(--border-subtle)]/60 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                            {item.symbol}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400">
                            {item.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {item.name}
                        </p>
                      </div>
                      {added ? (
                        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                          Added
                        </span>
                      ) : (
                        <span className="w-6 h-6 rounded-lg bg-[var(--surface-subtle)] flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0">
                          <Plus size={13} weight="bold" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Stacked Allocation Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              {isBalanced ? (
                <CheckCircle
                  size={15}
                  weight="fill"
                  className="text-emerald-600 dark:text-emerald-400"
                />
              ) : (
                <WarningCircle
                  size={15}
                  weight="fill"
                  className="text-amber-500"
                />
              )}
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                Allocated
              </span>
              <span
                className={`font-mono font-bold tabular-nums ${
                  isBalanced
                    ? "text-slate-900 dark:text-slate-50"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                {totalWeight.toFixed(0)}%
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {zeroWeightCount > 0 && zeroWeightCount < holdings.length && (
                <button
                  type="button"
                  onClick={onRemoveZeroWeight}
                  className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                >
                  Remove 0% ({zeroWeightCount})
                </button>
              )}
              {!isBalanced && holdings.length > 0 ? (
                <button
                  type="button"
                  onClick={onNormalize}
                  className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
                >
                  Auto-fit 100%
                </button>
              ) : (
                <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {formatCurrency(initialCapital)}
                </span>
              )}
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden flex gap-[2px] p-[2px]">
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

        {/* Large-Portfolio Controls (appears automatically at 6+ holdings) */}
        {holdings.length >= 6 && (
          <div className="space-y-2 pt-0.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={() =>
                  setSortMode((m) =>
                    m === "default"
                      ? "weight"
                      : m === "weight"
                      ? "alpha"
                      : "default"
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 font-medium transition-colors cursor-pointer"
              >
                <ArrowsDownUp size={12} />
                <span>
                  Sort:{" "}
                  {sortMode === "default"
                    ? "Added"
                    : sortMode === "weight"
                    ? "Weight ↓"
                    : "A–Z"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsCompact((c) => !c)}
                aria-pressed={isCompact}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                  isCompact
                    ? "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300"
                    : "bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
                }`}
              >
                <Rows size={12} />
                <span>{isCompact ? "Compact" : "Standard"}</span>
              </button>
            </div>

            {holdings.length >= 10 && (
              <div className="relative flex items-center">
                <Funnel
                  size={12}
                  className="absolute left-2.5 text-slate-400 dark:text-slate-500 pointer-events-none"
                />
                <input
                  type="text"
                  value={holdingFilter}
                  onChange={(e) => setHoldingFilter(e.target.value)}
                  placeholder={`Filter ${holdings.length} holdings...`}
                  className="w-full pl-7 pr-7 py-1.5 text-[11px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-bg)] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                />
                {holdingFilter && (
                  <button
                    type="button"
                    onClick={() => setHoldingFilter("")}
                    aria-label="Clear filter"
                    className="absolute right-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Consumer-Grade Holdings Slider List (scroll-bounded on desktop, zero horizontal overflow) */}
        {holdings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] py-9 px-4 text-center bg-[var(--surface-bg)]/50">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No holdings yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Search a stock or ETF above, paste a list, or pick a template.
            </p>
          </div>
        ) : displayedHoldings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] py-6 px-3 text-center text-xs text-slate-500 dark:text-slate-400">
            No holdings match &ldquo;{holdingFilter}&rdquo;
          </div>
        ) : (
          <div
            className={`${
              isCompact ? "space-y-1" : "space-y-2.5"
            } pt-0.5 lg:max-h-[calc(100dvh-390px)] lg:overflow-y-auto overflow-x-hidden lg:pr-1`}
          >
            {displayedHoldings.map((h) => {
              const effectiveShare =
                totalWeight > 0 ? h.weight / totalWeight : 0;
              const dollarValue = initialCapital * effectiveShare;

              if (isCompact) {
                return (
                  <div
                    key={h.symbol}
                    className="group rounded-lg px-2 py-1.5 hover:bg-[var(--surface-bg)]/90 transition-colors flex items-center gap-2"
                  >
                    <span
                      className="w-1 h-4 rounded-full shrink-0"
                      style={{ backgroundColor: h.color }}
                    />
                    <span
                      title={`${h.name} (${formatCurrency(dollarValue)})`}
                      className="font-mono text-xs font-bold text-slate-900 dark:text-slate-50 w-12 shrink-0 truncate"
                    >
                      {h.symbol}
                    </span>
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
                      className="weight-slider flex-1 min-w-0"
                    />
                    <div className="relative flex items-center shrink-0">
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
                        className="no-spinner w-13 pr-4 pl-1.5 py-0.5 text-right font-mono text-[11px] font-bold tabular-nums rounded-md border border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus:border-blue-500 bg-white dark:bg-[#0d111a] text-slate-900 dark:text-slate-50 focus:outline-none"
                      />
                      <span className="absolute right-1.5 text-[10px] font-mono text-slate-400 pointer-events-none">
                        %
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveHolding(h.symbol)}
                      aria-label={`Remove ${h.symbol}`}
                      className="p-1 rounded-md text-slate-300 dark:text-slate-600 opacity-60 group-hover:opacity-100 hover:text-red-600 dark:hover:text-red-400 transition-all cursor-pointer shrink-0"
                    >
                      <Trash size={12} />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={h.symbol}
                  className="group rounded-xl p-2 hover:bg-[var(--surface-bg)]/90 transition-colors space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-1 h-7 rounded-full shrink-0"
                        style={{ backgroundColor: h.color }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[13px] font-bold text-slate-900 dark:text-slate-50 shrink-0">
                            {h.symbol}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                            {formatCurrency(dollarValue, true)}
                          </span>
                        </div>
                        <p
                          title={h.name}
                          className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5"
                        >
                          {h.name}
                        </p>
                      </div>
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
                          className="no-spinner w-14 pr-4.5 pl-2 py-1 text-right font-mono text-xs font-bold tabular-nums rounded-lg border border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus:border-blue-500 bg-white dark:bg-[#0d111a] text-slate-900 dark:text-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                        />
                        <span className="absolute right-1.5 text-[10px] font-mono text-slate-400 pointer-events-none">
                          %
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveHolding(h.symbol)}
                        aria-label={`Remove ${h.symbol}`}
                        className="p-1.5 rounded-lg text-slate-300 dark:text-slate-600 opacity-70 group-hover:opacity-100 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-all cursor-pointer"
                      >
                        <Trash size={13} />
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
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible Investment Parameters Drawer */}
      <div>
        <button
          type="button"
          onClick={() => setIsParamsOpen((o) => !o)}
          aria-expanded={isParamsOpen}
          className="w-full px-5 py-4 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-bg)]/60 transition-colors cursor-pointer rounded-b-2xl"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[var(--surface-subtle)] flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0">
              <SlidersHorizontal size={14} />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Investment settings
              </div>
              <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate mt-0.5">
                {formatCurrency(initialCapital, true)} ·{" "}
                {monthlyContribution > 0
                  ? `+${formatCurrency(monthlyContribution)}/mo`
                  : monthlyContribution < 0
                  ? `-${formatCurrency(Math.abs(monthlyContribution))}/mo`
                  : "$0/mo"}{" "}
                · {REBALANCE_SHORT[rebalance]}
                {inflationAdjusted ? " · Real" : ""}
              </div>
            </div>
          </div>
          <CaretDown
            size={14}
            className={`text-slate-400 shrink-0 transition-transform duration-200 ${
              isParamsOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        <AnimatePresence initial={false}>
          {isParamsOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="px-5 pb-5 pt-1 space-y-4">
                {/* Starting Investment */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="initial-capital"
                      className="text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Starting capital
                    </label>
                    <div className="flex gap-1">
                      {CAPITAL_PRESETS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => onInitialCapitalChange(amt)}
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono transition-colors cursor-pointer ${
                            initialCapital === amt
                              ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                              : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[var(--surface-subtle)]"
                          }`}
                        >
                          ${amt / 1000}k
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-xs font-mono text-slate-400">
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
                      className="no-spinner w-full pl-7 pr-3 py-2 font-mono text-sm font-semibold tabular-nums rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-bg)] text-slate-900 dark:text-slate-50 focus:bg-white dark:focus:bg-[#0d111a] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 transition-all"
                    />
                  </div>
                </div>

                {/* Monthly Cashflow: Deposit (+DCA) or Withdrawal (-Retirement) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="monthly-dca"
                      className="text-xs font-medium text-slate-600 dark:text-slate-300"
                    >
                      Monthly cashflow
                    </label>
                    <div className="inline-flex p-0.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[10px]">
                      <button
                        type="button"
                        onClick={() => {
                          if (monthlyContribution < 0) {
                            onMonthlyContributionChange(
                              Math.abs(monthlyContribution)
                            );
                          }
                        }}
                        className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                          monthlyContribution >= 0
                            ? "bg-white dark:bg-[#1e2638] text-emerald-700 dark:text-emerald-300 shadow-2xs"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        Deposit (+)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (monthlyContribution >= 0) {
                            onMonthlyContributionChange(
                              monthlyContribution > 0
                                ? -monthlyContribution
                                : -1000
                            );
                          }
                        }}
                        className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                          monthlyContribution < 0
                            ? "bg-white dark:bg-[#1e2638] text-amber-700 dark:text-amber-300 shadow-2xs"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        Withdraw (−)
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1">
                    {(monthlyContribution < 0
                      ? WITHDRAW_PRESETS
                      : DCA_PRESETS
                    ).map((amt) => {
                      const signed = monthlyContribution < 0 ? -amt : amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => onMonthlyContributionChange(signed)}
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono transition-colors cursor-pointer ${
                            monthlyContribution === signed
                              ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold"
                              : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[var(--surface-subtle)]"
                          }`}
                        >
                          {amt === 0
                            ? "$0"
                            : `${monthlyContribution < 0 ? "-" : "+"}${
                                amt >= 1000 ? `$${amt / 1000}k` : `$${amt}`
                              }`}
                        </button>
                      );
                    })}
                  </div>

                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-xs font-mono text-slate-400">
                      {monthlyContribution < 0 ? "-$" : "$"}
                    </span>
                    <input
                      id="monthly-dca"
                      type="number"
                      min={0}
                      step={100}
                      value={Math.abs(monthlyContribution)}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 0) {
                          onMonthlyContributionChange(
                            monthlyContribution < 0 ? -v : v
                          );
                        }
                      }}
                      className="no-spinner w-full pl-8 pr-12 py-2 font-mono text-sm font-semibold tabular-nums rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-bg)] text-slate-900 dark:text-slate-50 focus:bg-white dark:focus:bg-[#0d111a] focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 transition-all"
                    />
                    <span className="absolute right-3 text-xs text-slate-400 pointer-events-none">
                      / mo
                    </span>
                  </div>
                </div>

                {/* Rebalancing */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Rebalancing schedule
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
                    {REBALANCE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onRebalanceChange(opt.value)}
                        className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                          rebalance === opt.value
                            ? "bg-white dark:bg-[#1e2638] text-slate-900 dark:text-slate-50 shadow-xs"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inflation-Adjusted (Real Returns) Toggle */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
                      Inflation-adjusted (Real)
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500">
                      Deflates values by 2.8%/yr CPI
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={inflationAdjusted}
                    aria-label="Toggle inflation-adjusted real returns"
                    onClick={() =>
                      onInflationAdjustedChange(!inflationAdjusted)
                    }
                    className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      inflationAdjusted
                        ? "bg-blue-600"
                        : "bg-slate-200 dark:bg-slate-700"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                        inflationAdjusted ? "translate-x-5" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}
