"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookmarkSimple,
  FloppyDisk,
  Moon,
  Sun,
  Trash,
  TrendUp,
  X,
} from "@phosphor-icons/react";
import {
  Holding,
  PriceSeries,
  RebalanceFrequency,
  SavedPortfolio,
  TimeRange,
} from "@/lib/quant/types";
import { PORTFOLIO_PRESETS } from "@/lib/quant/presets";
import { ASSET_COLORS, getSymbolName } from "@/lib/symbols";
import {
  runPortfolioBacktest,
  runStrategyComparison,
} from "@/lib/quant/backtester";
import { runPortfolioOptimization } from "@/lib/quant/optimizer";
import { runMonteCarloSimulation } from "@/lib/quant/monteCarlo";
import { PortfolioBuilder } from "./PortfolioBuilder";
import { OverviewTab } from "./OverviewTab";
import { AnalyticsTab } from "./AnalyticsTab";
import { OptimizeTab } from "./OptimizeTab";
import { MonteCarloTab } from "./MonteCarloTab";
import { CompareTab } from "./CompareTab";

type ActiveTab = "overview" | "analytics" | "optimize" | "montecarlo" | "compare";

const STORAGE_KEY = "portfoliolab_saved_v2";
const THEME_KEY = "portfoliolab_theme";

function buildHoldingsFromPreset(presetId: string): Holding[] {
  const preset =
    PORTFOLIO_PRESETS.find((p) => p.id === presetId) ?? PORTFOLIO_PRESETS[0];
  return preset.holdings.map((h, i) => ({
    symbol: h.symbol,
    name: getSymbolName(h.symbol),
    weight: h.weight,
    color: ASSET_COLORS[i % ASSET_COLORS.length],
  }));
}

export function PortfolioWorkbench() {
  const [holdings, setHoldings] = useState<Holding[]>(() =>
    buildHoldingsFromPreset("boglehead")
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(
    "boglehead"
  );
  const [range, setRange] = useState<TimeRange>("3y");
  const [initialCapital, setInitialCapital] = useState<number>(100000);
  const [monthlyContribution, setMonthlyContribution] = useState<number>(0);
  const [rebalance, setRebalance] = useState<RebalanceFrequency>("quarterly");
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");

  const [seriesCache, setSeriesCache] = useState<Record<string, PriceSeries>>(
    {}
  );
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [mcHorizon, setMcHorizon] = useState<number>(3);
  const [mcSims, setMcSims] = useState<number>(1000);
  const [mcSeed, setMcSeed] = useState<number>(0);

  const [isDark, setIsDark] = useState<boolean>(false);
  const [savedPortfolios, setSavedPortfolios] = useState<SavedPortfolio[]>([]);
  const [isSavedOpen, setIsSavedOpen] = useState<boolean>(false);
  const [saveName, setSaveName] = useState<string>("");

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches;
    const dark = savedTheme ? savedTheme === "dark" : prefersDark;
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedPortfolios(parsed);
      }
    } catch {
      // ignore corrupted storage
    }
  }, []);

  useEffect(() => {
    if (!isSavedOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsSavedOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isSavedOpen]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem(THEME_KEY, next ? "dark" : "light");
  };

  // Fetch only user holdings + SPY benchmark (lean & fast)
  const requiredSymbols = useMemo(() => {
    const set = new Set<string>(holdings.map((h) => h.symbol));
    set.add("SPY");
    return Array.from(set);
  }, [holdings]);

  useEffect(() => {
    const missing = requiredSymbols.filter(
      (sym) => !seriesCache[`${range}:${sym}`]
    );
    if (missing.length === 0) {
      setIsLoadingData(false);
      return;
    }

    let cancelled = false;
    setIsLoadingData(true);
    setFetchError(null);

    (async () => {
      try {
        const res = await fetch(
          `/api/market-data?symbols=${encodeURIComponent(
            missing.join(",")
          )}&range=${encodeURIComponent(range)}`
        );
        if (!res.ok) throw new Error("Failed to load market data");
        const data = await res.json();
        if (cancelled) return;

        const incoming: Record<string, PriceSeries> = data.series ?? {};
        setSeriesCache((prev) => {
          const next = { ...prev };
          for (const [sym, series] of Object.entries(incoming)) {
            next[`${range}:${sym}`] = series;
          }
          return next;
        });

        setHoldings((prev) =>
          prev.map((h) =>
            incoming[h.symbol]?.name
              ? { ...h, name: incoming[h.symbol].name }
              : h
          )
        );
      } catch (err) {
        if (!cancelled) {
          setFetchError(
            err instanceof Error ? err.message : "Unable to fetch market data"
          );
        }
      } finally {
        if (!cancelled) setIsLoadingData(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [requiredSymbols, range, seriesCache]);

  const { currentSeriesMap, isSimulatedData } = useMemo(() => {
    const map: Record<string, PriceSeries> = {};
    let anySim = false;
    for (const sym of requiredSymbols) {
      const s = seriesCache[`${range}:${sym}`];
      if (s) {
        map[sym] = s;
        if (s.isSimulated) anySim = true;
      }
    }
    return { currentSeriesMap: map, isSimulatedData: anySim };
  }, [requiredSymbols, range, seriesCache]);

  const backtestResult = useMemo(
    () =>
      runPortfolioBacktest(
        holdings,
        currentSeriesMap,
        initialCapital,
        rebalance,
        "SPY",
        monthlyContribution
      ),
    [
      holdings,
      currentSeriesMap,
      initialCapital,
      rebalance,
      monthlyContribution,
    ]
  );

  const optimizationResult = useMemo(
    () =>
      activeTab === "optimize"
        ? runPortfolioOptimization(holdings, currentSeriesMap)
        : null,
    [activeTab, holdings, currentSeriesMap]
  );

  const monteCarloResult = useMemo(() => {
    if (activeTab !== "montecarlo") return null;
    void mcSeed;
    return runMonteCarloSimulation(
      holdings,
      currentSeriesMap,
      initialCapital,
      mcHorizon,
      mcSims
    );
  }, [
    activeTab,
    holdings,
    currentSeriesMap,
    initialCapital,
    mcHorizon,
    mcSims,
    mcSeed,
  ]);

  const strategyComparison = useMemo(
    () =>
      activeTab === "compare"
        ? runStrategyComparison(holdings, currentSeriesMap, initialCapital, "SPY")
        : [],
    [activeTab, holdings, currentSeriesMap, initialCapital]
  );

  const handleAddHolding = useCallback((rawSymbol: string, name?: string) => {
    const symbol = rawSymbol.trim().toUpperCase();
    if (!symbol) return;
    setActivePresetId(null);
    setHoldings((prev) => {
      if (prev.some((h) => h.symbol === symbol)) return prev;
      const usedColors = new Set(prev.map((h) => h.color));
      const color =
        ASSET_COLORS.find((c) => !usedColors.has(c)) ??
        ASSET_COLORS[prev.length % ASSET_COLORS.length];

      const currentTotal = prev.reduce((s, h) => s + h.weight, 0);
      const remaining = Math.max(0, 100 - currentTotal);
      const initialWeight =
        prev.length === 0 ? 100 : remaining >= 5 ? Math.round(remaining) : 10;

      return [
        ...prev,
        {
          symbol,
          name: name || getSymbolName(symbol),
          weight: initialWeight,
          color,
        },
      ];
    });
  }, []);

  const handleRemoveHolding = useCallback((symbol: string) => {
    setActivePresetId(null);
    setHoldings((prev) => prev.filter((h) => h.symbol !== symbol));
  }, []);

  const handleWeightChange = useCallback((symbol: string, weight: number) => {
    setActivePresetId(null);
    setHoldings((prev) =>
      prev.map((h) => (h.symbol === symbol ? { ...h, weight } : h))
    );
  }, []);

  const handleEqualize = useCallback(() => {
    setActivePresetId(null);
    setHoldings((prev) => {
      if (prev.length === 0) return prev;
      const base = Math.floor(1000 / prev.length) / 10;
      const remainder = Number((100 - base * prev.length).toFixed(1));
      return prev.map((h, i) => ({
        ...h,
        weight: i === 0 ? Number((base + remainder).toFixed(1)) : base,
      }));
    });
  }, []);

  const handleNormalize = useCallback(() => {
    setActivePresetId(null);
    setHoldings((prev) => {
      const total = prev.reduce((s, h) => s + h.weight, 0);
      if (total <= 0) return prev;
      return prev.map((h) => ({
        ...h,
        weight: Number(((h.weight / total) * 100).toFixed(1)),
      }));
    });
  }, []);

  const handleApplyPreset = useCallback((presetId: string) => {
    const preset = PORTFOLIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setRebalance(preset.rebalance);
    setHoldings(buildHoldingsFromPreset(preset.id));
  }, []);

  const handleApplyOptimalWeights = useCallback(
    (weights: Record<string, number>) => {
      setActivePresetId(null);
      setHoldings((prev) =>
        prev.map((h) => ({
          ...h,
          weight: weights[h.symbol] ?? 0,
        }))
      );
      setActiveTab("overview");
    },
    []
  );

  const handleSavePortfolio = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = saveName.trim();
    if (!trimmed || holdings.length === 0) return;

    const entry: SavedPortfolio = {
      id: `${Date.now()}`,
      name: trimmed,
      savedAt: new Date().toLocaleDateString(),
      initialCapital,
      monthlyContribution,
      range,
      rebalance,
      holdings,
    };
    const next = [entry, ...savedPortfolios].slice(0, 20);
    setSavedPortfolios(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSaveName("");
  };

  const handleLoadPortfolio = (saved: SavedPortfolio) => {
    setHoldings(saved.holdings);
    setInitialCapital(saved.initialCapital);
    setMonthlyContribution(saved.monthlyContribution ?? 0);
    setRange(saved.range);
    setRebalance(saved.rebalance);
    setActivePresetId(null);
    setIsSavedOpen(false);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedPortfolios.filter((p) => p.id !== id);
    setSavedPortfolios(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const TABS: Array<{ id: ActiveTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "analytics", label: "Analytics" },
    { id: "optimize", label: "Optimize" },
    { id: "montecarlo", label: "Forecast" },
    { id: "compare", label: "Compare" },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Calm, Minimal Top Header */}
      <header className="sticky top-0 z-20 h-15 border-b border-[#e4e7ec] dark:border-[#232b3b] bg-white/85 dark:bg-[#0b0e14]/85 backdrop-blur-md">
        <div className="max-w-[1380px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-blue-700 dark:bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <TrendUp size={16} weight="bold" />
            </div>
            <span className="text-sm font-bold tracking-tight text-[#0c111d] dark:text-[#f2f4f7]">
              PortfolioLab
            </span>
            {isSimulatedData && !isLoadingData && (
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400">
                Simulated
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSavedOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
            >
              <BookmarkSimple size={15} />
              <span>Saved</span>
              {savedPortfolios.length > 0 && (
                <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">
                  ({savedPortfolios.length})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800/80 transition-colors cursor-pointer"
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Spacious 2-Column Layout */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-5 sm:px-8 py-7">
        {fetchError && (
          <div className="mb-6 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
            {fetchError}
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-8 items-start">
          {/* Quiet Left Rail: Holdings & Collapsible Parameters */}
          <div className="w-full lg:w-[340px] xl:w-[360px] shrink-0">
            <PortfolioBuilder
              holdings={holdings}
              onAddHolding={handleAddHolding}
              onRemoveHolding={handleRemoveHolding}
              onWeightChange={handleWeightChange}
              onEqualize={handleEqualize}
              onNormalize={handleNormalize}
              onApplyPreset={handleApplyPreset}
              activePresetId={activePresetId}
              initialCapital={initialCapital}
              onInitialCapitalChange={setInitialCapital}
              monthlyContribution={monthlyContribution}
              onMonthlyContributionChange={setMonthlyContribution}
              rebalance={rebalance}
              onRebalanceChange={setRebalance}
            />
          </div>

          {/* Right Analysis Canvas with Clean Underline Navigation */}
          <section className="flex-1 min-w-0 w-full space-y-6">
            <nav
              aria-label="Portfolio analysis views"
              className="flex items-center gap-6 border-b border-[#e4e7ec] dark:border-[#232b3b] overflow-x-auto"
            >
              {TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`pb-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors cursor-pointer -mb-px ${
                      active
                        ? "border-blue-700 dark:border-blue-500 text-[#0c111d] dark:text-[#f2f4f7]"
                        : "border-transparent text-[#667085] dark:text-[#98a2b3] hover:text-[#0c111d] dark:hover:text-[#f2f4f7]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {activeTab === "overview" && (
              <OverviewTab
                result={backtestResult}
                isLoading={isLoadingData}
                range={range}
                onRangeChange={setRange}
              />
            )}

            {activeTab === "analytics" && (
              <AnalyticsTab result={backtestResult} />
            )}

            {activeTab === "optimize" && (
              <OptimizeTab
                optimization={optimizationResult}
                onApplyWeights={handleApplyOptimalWeights}
              />
            )}

            {activeTab === "montecarlo" && (
              <MonteCarloTab
                result={monteCarloResult}
                horizonYears={mcHorizon}
                onHorizonChange={setMcHorizon}
                numSimulations={mcSims}
                onSimulationsChange={setMcSims}
                onRerun={() => setMcSeed((s) => s + 1)}
              />
            )}

            {activeTab === "compare" && (
              <CompareTab items={strategyComparison} />
            )}
          </section>
        </div>
      </main>

      {/* Saved Portfolios Modal */}
      {isSavedOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsSavedOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#e4e7ec] dark:border-[#232b3b] bg-white dark:bg-[#121620] p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Saved Portfolios
              </h2>
              <button
                type="button"
                aria-label="Close saved portfolios"
                onClick={() => setIsSavedOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePortfolio} className="flex gap-2">
              <input
                type="text"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Name current portfolio..."
                className="flex-1 px-3 py-2 text-sm rounded-xl border border-[#e4e7ec] dark:border-[#232b3b] bg-[#f7f8fa] dark:bg-[#0b0e14] text-[#0c111d] dark:text-[#f2f4f7] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <button
                type="submit"
                disabled={!saveName.trim() || holdings.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white disabled:opacity-40 cursor-pointer"
              >
                <FloppyDisk size={15} />
                Save
              </button>
            </form>

            {savedPortfolios.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-zinc-400 py-4 text-center">
                No saved portfolios yet. Save your current mix above to reload
                it anytime.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800 max-h-64 overflow-y-auto">
                {savedPortfolios.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadPortfolio(item)}
                      className="text-left min-w-0 flex-1 group cursor-pointer"
                    >
                      <div className="text-sm font-medium text-[#0c111d] dark:text-[#f2f4f7] group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                        {item.holdings
                          .map((h) => `${h.symbol} ${h.weight}%`)
                          .join(" | ")}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
