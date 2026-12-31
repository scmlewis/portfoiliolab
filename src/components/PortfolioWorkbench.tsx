"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  BookmarkSimple,
  BookOpen,
  ChartBar,
  ChartLineUp,
  CheckCircle,
  FloppyDisk,
  GitDiff,
  MagnifyingGlass,
  Moon,
  ShareNetwork,
  Sliders,
  Sparkle,
  Sun,
  Trash,
  TrendUp,
  WarningCircle,
  Waves,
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
import { ASSET_COLORS, BENCHMARK_TICKERS, getSymbolName } from "@/lib/symbols";
import {
  runPortfolioBacktest,
  runPortfolioComparison,
  runStrategyComparison,
} from "@/lib/quant/backtester";
import { runPortfolioOptimization } from "@/lib/quant/optimizer";
import { runMonteCarloSimulation } from "@/lib/quant/monteCarlo";
import { formatCurrency } from "@/lib/format";
import { PortfolioBuilder } from "./PortfolioBuilder";
import { OverviewTab } from "./OverviewTab";
import { AnalyticsTab } from "./AnalyticsTab";
import { OptimizeTab } from "./OptimizeTab";
import { MonteCarloTab } from "./MonteCarloTab";
import { ComparePortfolioOption, CompareTab } from "./CompareTab";
import { CommandPalette } from "./CommandPalette";

type ActiveTab = "overview" | "analytics" | "optimize" | "montecarlo" | "compare";

interface ToastState {
  message: string;
  action?: {
    label: string;
    onAction: () => void;
  };
}

const STORAGE_KEY = "portfoliolab_saved_v2";
const THEME_KEY = "portfoliolab_theme";
const INTRO_DISMISSED_KEY = "portfoliolab_intro_dismissed_v1";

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
  const router = useRouter();
  const [holdings, setHoldings] = useState<Holding[]>(() =>
    buildHoldingsFromPreset("boglehead")
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(
    "boglehead"
  );
  const [activePortfolioName, setActivePortfolioName] =
    useState<string>("Three-Fund Core");
  const [range, setRange] = useState<TimeRange>("3y");
  const [initialCapital, setInitialCapital] = useState<number>(100000);
  const [monthlyContribution, setMonthlyContribution] = useState<number>(0);
  const [inflationAdjusted, setInflationAdjusted] = useState<boolean>(false);
  const [rebalance, setRebalance] = useState<RebalanceFrequency>("quarterly");
  const [benchmarkSymbol, setBenchmarkSymbol] = useState<string>("SPY");
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([
    "preset:classic-60-40",
  ]);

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
  const [toast, setToast] = useState<ToastState | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(false);
  const [isCommandOpen, setIsCommandOpen] = useState<boolean>(false);

  const showToast = useCallback(
    (message: string, action?: ToastState["action"]) => {
      setToast({ message, action });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 4200 : 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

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
      const introDismissed = localStorage.getItem(INTRO_DISMISSED_KEY);
      if (introDismissed !== "true") {
        setShowIntro(true);
      }
    } catch {
      // ignore corrupted storage
    }

    // Hydrate shared portfolio from URL query params (?p=VTI:50,BND:50&cap=100000&dca=500&r=5y&reb=quarterly&bm=QQQ)
    try {
      const params = new URLSearchParams(window.location.search);
      const rawP = params.get("p");
      if (rawP) {
        const parsedHoldings: Holding[] = [];
        rawP.split(",").forEach((entry, idx) => {
          const [symRaw, wtRaw] = entry.split(":");
          const symbol = (symRaw ?? "").trim().toUpperCase();
          const weight = Number(wtRaw);
          if (
            symbol &&
            /^[A-Z0-9.-]{1,12}$/.test(symbol) &&
            Number.isFinite(weight) &&
            weight >= 0 &&
            weight <= 100
          ) {
            parsedHoldings.push({
              symbol,
              name: getSymbolName(symbol),
              weight,
              color: ASSET_COLORS[idx % ASSET_COLORS.length],
            });
          }
        });
        if (parsedHoldings.length > 0) {
          setHoldings(parsedHoldings);
          setActivePresetId(null);
          setActivePortfolioName("Shared Portfolio");
        }
      } else {
        const presetParam = params.get("preset");
        if (presetParam) {
          const matchedPreset = PORTFOLIO_PRESETS.find(
            (p) => p.id === presetParam
          );
          if (matchedPreset) {
            setHoldings(buildHoldingsFromPreset(matchedPreset.id));
            setActivePresetId(matchedPreset.id);
            setActivePortfolioName(matchedPreset.name);
            setRebalance(matchedPreset.rebalance);
          }
        }
      }
      const cap = Number(params.get("cap"));
      if (Number.isFinite(cap) && cap >= 1000) setInitialCapital(cap);
      const dca = Number(params.get("dca"));
      if (Number.isFinite(dca)) setMonthlyContribution(dca);
      if (params.get("real") === "1") setInflationAdjusted(true);
      const r = params.get("r") as TimeRange | null;
      if (r && ["6mo", "1y", "3y", "5y", "10y", "max"].includes(r)) setRange(r);
      const reb = params.get("reb") as RebalanceFrequency | null;
      if (
        reb &&
        ["never", "monthly", "quarterly", "annually", "threshold5"].includes(reb)
      ) {
        setRebalance(reb);
      }
      const bm = params.get("bm")?.toUpperCase();
      if (bm && BENCHMARK_TICKERS.some((b) => b.symbol === bm)) {
        setBenchmarkSymbol(bm);
      }
    } catch {
      // ignore malformed URL params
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

  const compareOptions = useMemo<ComparePortfolioOption[]>(() => {
    const presetOpts: ComparePortfolioOption[] = PORTFOLIO_PRESETS.map((p) => ({
      id: `preset:${p.id}`,
      name: p.name,
      group: "Preset",
    }));
    const savedOpts: ComparePortfolioOption[] = savedPortfolios.map((s) => ({
      id: `saved:${s.id}`,
      name: s.name,
      group: "Saved",
    }));
    return [...savedOpts, ...presetOpts];
  }, [savedPortfolios]);

  const handleToggleCompareId = useCallback((id: string) => {
    setSelectedCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 2
        ? [...prev, id]
        : prev
    );
  }, []);

  // Fetch user holdings + benchmark (+ comparison portfolio tickers when on Compare tab)
  const requiredSymbols = useMemo(() => {
    const set = new Set<string>(holdings.map((h) => h.symbol));
    set.add(benchmarkSymbol);
    if (activeTab === "compare") {
      for (const cid of selectedCompareIds) {
        if (cid.startsWith("preset:")) {
          const preset = PORTFOLIO_PRESETS.find(
            (p) => p.id === cid.slice("preset:".length)
          );
          preset?.holdings.forEach((h) => set.add(h.symbol));
        } else if (cid.startsWith("saved:")) {
          const saved = savedPortfolios.find(
            (s) => s.id === cid.slice("saved:".length)
          );
          saved?.holdings.forEach((h) => set.add(h.symbol));
        }
      }
    }
    return Array.from(set);
  }, [
    holdings,
    benchmarkSymbol,
    activeTab,
    selectedCompareIds,
    savedPortfolios,
  ]);

  const benchmarkLabel = useMemo(
    () =>
      BENCHMARK_TICKERS.find((b) => b.symbol === benchmarkSymbol)?.label ??
      benchmarkSymbol,
    [benchmarkSymbol]
  );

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
        benchmarkSymbol,
        monthlyContribution,
        inflationAdjusted
      ),
    [
      holdings,
      currentSeriesMap,
      initialCapital,
      rebalance,
      benchmarkSymbol,
      monthlyContribution,
      inflationAdjusted,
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
      mcSims,
      monthlyContribution,
      inflationAdjusted
    );
  }, [
    activeTab,
    holdings,
    currentSeriesMap,
    initialCapital,
    mcHorizon,
    mcSims,
    mcSeed,
    monthlyContribution,
    inflationAdjusted,
  ]);

  const strategyComparison = useMemo(
    () =>
      activeTab === "compare"
        ? runStrategyComparison(
            holdings,
            currentSeriesMap,
            initialCapital,
            benchmarkSymbol,
            inflationAdjusted
          )
        : [],
    [
      activeTab,
      holdings,
      currentSeriesMap,
      initialCapital,
      benchmarkSymbol,
      inflationAdjusted,
    ]
  );

  const portfolioComparison = useMemo(() => {
    if (activeTab !== "compare" || holdings.length === 0) return [];
    const compareColors = ["#0d9488", "#d97706"];
    const entries: Array<{
      id: string;
      name: string;
      description: string;
      color: string;
      holdings: Array<{ symbol: string; weight: number }>;
    }> = [
      {
        id: "current-portfolio",
        name: `${activePortfolioName} (Current)`,
        description: `${holdings.length} holdings · active allocation`,
        color: "#2563eb",
        holdings: holdings.map((h) => ({ symbol: h.symbol, weight: h.weight })),
      },
    ];

    selectedCompareIds.forEach((cid, idx) => {
      const color = compareColors[idx % compareColors.length];
      if (cid.startsWith("preset:")) {
        const preset = PORTFOLIO_PRESETS.find(
          (p) => p.id === cid.slice("preset:".length)
        );
        if (preset) {
          entries.push({
            id: cid,
            name: preset.name,
            description: preset.tagline,
            color,
            holdings: preset.holdings,
          });
        }
      } else if (cid.startsWith("saved:")) {
        const saved = savedPortfolios.find(
          (s) => s.id === cid.slice("saved:".length)
        );
        if (saved) {
          entries.push({
            id: cid,
            name: saved.name,
            description: `Saved snapshot · ${saved.holdings.length} holdings`,
            color,
            holdings: saved.holdings.map((h) => ({
              symbol: h.symbol,
              weight: h.weight,
            })),
          });
        }
      }
    });

    return runPortfolioComparison(
      entries,
      currentSeriesMap,
      initialCapital,
      rebalance,
      monthlyContribution,
      inflationAdjusted
    );
  }, [
    activeTab,
    holdings,
    activePortfolioName,
    selectedCompareIds,
    savedPortfolios,
    currentSeriesMap,
    initialCapital,
    rebalance,
    monthlyContribution,
    inflationAdjusted,
  ]);

  const handleAddHolding = useCallback((rawSymbol: string, name?: string) => {
    const symbol = rawSymbol.trim().toUpperCase();
    if (!symbol) return;
    setActivePresetId(null);
    setActivePortfolioName("Custom Portfolio");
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

  const handleRemoveHolding = useCallback(
    (symbol: string) => {
      const snapshot = holdings;
      const prevName = activePortfolioName;
      const prevPreset = activePresetId;
      setActivePresetId(null);
      setActivePortfolioName("Custom Portfolio");
      setHoldings((prev) => prev.filter((h) => h.symbol !== symbol));
      showToast(`Removed ${symbol}`, {
        label: "Undo",
        onAction: () => {
          setHoldings(snapshot);
          setActivePortfolioName(prevName);
          setActivePresetId(prevPreset);
        },
      });
    },
    [holdings, activePortfolioName, activePresetId, showToast]
  );

  const handleRemoveZeroWeight = useCallback(() => {
    const zeroCount = holdings.filter((h) => h.weight <= 0).length;
    if (zeroCount === 0) return;
    const snapshot = holdings;
    const prevName = activePortfolioName;
    const prevPreset = activePresetId;
    setActivePresetId(null);
    setActivePortfolioName("Custom Portfolio");
    setHoldings((prev) => prev.filter((h) => h.weight > 0));
    showToast(
      `Removed ${zeroCount} zero-weight ${zeroCount === 1 ? "holding" : "holdings"}`,
      {
        label: "Undo",
        onAction: () => {
          setHoldings(snapshot);
          setActivePortfolioName(prevName);
          setActivePresetId(prevPreset);
        },
      }
    );
  }, [holdings, activePortfolioName, activePresetId, showToast]);

  const handleWeightChange = useCallback((symbol: string, weight: number) => {
    setActivePresetId(null);
    setActivePortfolioName("Custom Portfolio");
    setHoldings((prev) =>
      prev.map((h) => (h.symbol === symbol ? { ...h, weight } : h))
    );
  }, []);

  const handleEqualize = useCallback(() => {
    if (holdings.length === 0) return;
    const snapshot = holdings;
    const prevName = activePortfolioName;
    const prevPreset = activePresetId;
    setActivePresetId(null);
    setActivePortfolioName("Custom Portfolio");
    setHoldings((prev) => {
      if (prev.length === 0) return prev;
      const base = Math.floor(1000 / prev.length) / 10;
      const remainder = Number((100 - base * prev.length).toFixed(1));
      return prev.map((h, i) => ({
        ...h,
        weight: i === 0 ? Number((base + remainder).toFixed(1)) : base,
      }));
    });
    showToast("Equalized weights across holdings", {
      label: "Undo",
      onAction: () => {
        setHoldings(snapshot);
        setActivePortfolioName(prevName);
        setActivePresetId(prevPreset);
      },
    });
  }, [holdings, activePortfolioName, activePresetId, showToast]);

  const handleNormalize = useCallback(() => {
    const total = holdings.reduce((s, h) => s + h.weight, 0);
    if (total <= 0) return;
    const snapshot = holdings;
    const prevName = activePortfolioName;
    const prevPreset = activePresetId;
    setActivePresetId(null);
    setActivePortfolioName("Custom Portfolio");
    setHoldings((prev) => {
      const sum = prev.reduce((s, h) => s + h.weight, 0);
      if (sum <= 0) return prev;
      const scaled = prev.map((h) => ({
        ...h,
        weight: Number(((h.weight / sum) * 100).toFixed(1)),
      }));
      const scaledSum = scaled.reduce((s, h) => s + h.weight, 0);
      const diff = Number((100 - scaledSum).toFixed(1));
      if (diff !== 0) {
        const largestIdx = scaled.reduce(
          (best, h, idx) => (h.weight > scaled[best].weight ? idx : best),
          0
        );
        scaled[largestIdx] = {
          ...scaled[largestIdx],
          weight: Number((scaled[largestIdx].weight + diff).toFixed(1)),
        };
      }
      return scaled;
    });
    showToast("Scaled allocation to 100%", {
      label: "Undo",
      onAction: () => {
        setHoldings(snapshot);
        setActivePortfolioName(prevName);
        setActivePresetId(prevPreset);
      },
    });
  }, [holdings, activePortfolioName, activePresetId, showToast]);

  const handleApplyPreset = useCallback(
    (presetId: string) => {
      const preset = PORTFOLIO_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setActivePresetId(preset.id);
      setActivePortfolioName(preset.name);
      setRebalance(preset.rebalance);
      setHoldings(buildHoldingsFromPreset(preset.id));
      showToast(`Loaded ${preset.name}`);
    },
    [showToast]
  );

  const handleApplyOptimalWeights = useCallback(
    (weights: Record<string, number>) => {
      const snapshot = holdings;
      const prevName = activePortfolioName;
      const prevPreset = activePresetId;
      setActivePresetId(null);
      setActivePortfolioName("Optimized Portfolio");
      setHoldings((prev) =>
        prev.map((h) => ({
          ...h,
          weight: weights[h.symbol] ?? 0,
        }))
      );
      setActiveTab("overview");
      showToast("Applied optimal portfolio weights", {
        label: "Undo",
        onAction: () => {
          setHoldings(snapshot);
          setActivePortfolioName(prevName);
          setActivePresetId(prevPreset);
        },
      });
    },
    [holdings, activePortfolioName, activePresetId, showToast]
  );

  const handleBulkImport = useCallback(
    (entries: Array<{ symbol: string; weight: number }>) => {
      if (entries.length === 0) return;
      const snapshot = holdings;
      const prevName = activePortfolioName;
      const prevPreset = activePresetId;
      setActivePresetId(null);
      setActivePortfolioName("Imported Portfolio");
      setHoldings(
        entries.slice(0, 50).map((item, idx) => ({
          symbol: item.symbol,
          name: getSymbolName(item.symbol),
          weight: item.weight,
          color: ASSET_COLORS[idx % ASSET_COLORS.length],
        }))
      );
      showToast(`Imported ${Math.min(entries.length, 50)} holdings`, {
        label: "Undo",
        onAction: () => {
          setHoldings(snapshot);
          setActivePortfolioName(prevName);
          setActivePresetId(prevPreset);
        },
      });
    },
    [holdings, activePortfolioName, activePresetId, showToast]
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
      inflationAdjusted,
      range,
      rebalance,
      holdings,
    };
    const next = [entry, ...savedPortfolios].slice(0, 20);
    setSavedPortfolios(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setActivePortfolioName(trimmed);
    setSaveName("");
    showToast(`Saved "${trimmed}"`);
  };

  const handleLoadPortfolio = (saved: SavedPortfolio) => {
    setHoldings(saved.holdings);
    setInitialCapital(saved.initialCapital);
    setMonthlyContribution(saved.monthlyContribution ?? 0);
    setInflationAdjusted(Boolean(saved.inflationAdjusted));
    setRange(saved.range);
    setRebalance(saved.rebalance);
    setActivePresetId(null);
    setActivePortfolioName(saved.name);
    setIsSavedOpen(false);
    showToast(`Loaded "${saved.name}"`);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedPortfolios.filter((p) => p.id !== id);
    setSavedPortfolios(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const handleDismissIntro = () => {
    setShowIntro(false);
    try {
      localStorage.setItem(INTRO_DISMISSED_KEY, "true");
    } catch {
      // ignore storage errors
    }
  };

  const handleSharePortfolio = useCallback(async () => {
    if (holdings.length === 0) return;
    const params = new URLSearchParams();
    params.set(
      "p",
      holdings
        .map((h) => `${h.symbol}:${Math.round(h.weight * 10) / 10}`)
        .join(",")
    );
    params.set("cap", String(initialCapital));
    if (monthlyContribution !== 0) params.set("dca", String(monthlyContribution));
    if (inflationAdjusted) params.set("real", "1");
    params.set("r", range);
    params.set("reb", rebalance);
    if (benchmarkSymbol !== "SPY") params.set("bm", benchmarkSymbol);

    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", `?${params.toString()}`);

    try {
      await navigator.clipboard.writeText(url);
      showToast("Share link copied to clipboard");
    } catch {
      showToast("Updated URL with shareable portfolio link");
    }
  }, [
    holdings,
    initialCapital,
    monthlyContribution,
    inflationAdjusted,
    range,
    rebalance,
    benchmarkSymbol,
    showToast,
  ]);

  const TABS: Array<{
    id: ActiveTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: "overview", label: "Overview", icon: <ChartLineUp size={15} /> },
    { id: "analytics", label: "Analytics", icon: <ChartBar size={15} /> },
    { id: "optimize", label: "Optimize", icon: <Sliders size={15} /> },
    { id: "montecarlo", label: "Forecast", icon: <Waves size={15} /> },
    { id: "compare", label: "Compare", icon: <GitDiff size={15} /> },
  ];

  return (
    <div className="min-h-[100dvh] w-full overflow-x-clip flex flex-col app-canvas">
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3.5 focus:py-2 focus:rounded-lg focus:bg-blue-600 focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to content
      </a>

      {/* Refined Consumer Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-white/80 dark:bg-[#090c12]/80 backdrop-blur-xl">
        {/* Subtle live fetch progress bar */}
        <div className="h-[2px] w-full overflow-hidden bg-transparent">
          {isLoadingData && (
            <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-blue-500 to-transparent loading-shimmer-bar" />
          )}
        </div>

        <div className="max-w-[1400px] w-full mx-auto h-14 sm:h-15 px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 sm:gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded-lg shrink-0"
              aria-label="PortfolioLab Home"
            >
              <div className="w-7.5 h-7.5 sm:w-8 sm:h-8 rounded-[10px] bg-gradient-to-br from-blue-600 to-blue-700 text-white flex items-center justify-center shadow-sm shadow-blue-600/20 shrink-0">
                <TrendUp size={16} weight="bold" />
              </div>
              <span className="text-sm sm:text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                PortfolioLab
              </span>
            </Link>
            <div className="hidden sm:flex items-center gap-2.5 min-w-0">
              <span className="h-4 w-px bg-slate-200 dark:bg-slate-800" />
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    isLoadingData
                      ? "bg-blue-500 animate-pulse"
                      : isSimulatedData
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                />
                <span>
                  {isLoadingData
                    ? "Syncing market data"
                    : isSimulatedData
                    ? "Simulated feed"
                    : "Live market data"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              aria-label="Open quick command palette"
              className="sm:hidden w-8 h-8 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-200 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border-subtle)] transition-all active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <MagnifyingGlass size={15} />
            </button>

            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              aria-label="Open quick command palette"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] hover:text-slate-800 dark:hover:text-slate-100 border border-[var(--border-subtle)] transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <MagnifyingGlass size={14} />
              <span>Quick actions</span>
              <kbd className="ml-1 px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-300 shadow-2xs">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleSharePortfolio}
              disabled={holdings.length === 0}
              aria-label="Copy shareable portfolio link"
              className="w-8 h-8 sm:w-auto sm:h-auto inline-flex items-center justify-center gap-1.5 sm:px-3 sm:py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border-subtle)] disabled:opacity-40 transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <ShareNetwork size={15} weight="duotone" />
              <span className="hidden sm:inline">Share</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSaveName(
                  activePortfolioName === "Custom Portfolio"
                    ? ""
                    : activePortfolioName
                );
                setIsSavedOpen(true);
              }}
              aria-label="Saved portfolios"
              className="relative w-8 h-8 sm:w-auto sm:h-auto inline-flex items-center justify-center gap-1.5 sm:px-3 sm:py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border-subtle)] transition-all active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <BookmarkSimple size={15} weight="duotone" />
              <span className="hidden sm:inline">Saved</span>
              {savedPortfolios.length > 0 && (
                <span className="absolute -top-1 -right-1 sm:static sm:ml-0.5 min-w-[16px] h-4 px-1 sm:px-1.5 sm:py-0.5 rounded-full sm:rounded-md bg-blue-600 sm:bg-white dark:sm:bg-slate-800 font-mono text-[9px] sm:text-[10px] font-bold sm:font-semibold text-white sm:text-slate-600 dark:sm:text-slate-300 flex items-center justify-center shadow-2xs">
                  {savedPortfolios.length}
                </span>
              )}
            </button>

            <Link
              href="/guide"
              aria-label="Open Guide and Methodology"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border-subtle)] transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <BookOpen size={15} weight="duotone" />
              <span>Guide</span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                isDark ? "Switch to light mode" : "Switch to dark mode"
              }
              className="w-8 h-8 sm:w-8.5 sm:h-8.5 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-200 bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border-subtle)] transition-all active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              {isDark ? <Sun size={16} weight="duotone" /> : <Moon size={16} weight="duotone" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main
        id="main-content"
        className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-8 pt-6 pb-12"
      >
        {fetchError && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-2.5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/80 dark:bg-red-950/30 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300"
          >
            <WarningCircle size={16} weight="fill" className="shrink-0" />
            <span>{fetchError}</span>
          </div>
        )}

        {/* Dismissible First-Visit Welcome Banner */}
        <AnimatePresence initial={false}>
          {showIntro && (
            <motion.section
              aria-label="Welcome to PortfolioLab"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="mb-6 overflow-hidden"
            >
              <div className="surface-card relative rounded-2xl px-5 py-4 sm:px-6 sm:py-5 overflow-hidden bg-gradient-to-r from-blue-50/70 via-white to-white dark:from-blue-950/30 dark:via-[#111622] dark:to-[#111622]">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pr-7">
                  <div className="space-y-1 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                      <Sparkle size={12} weight="fill" />
                      <span>Interactive portfolio workbench</span>
                    </div>
                    <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                      Build, backtest, and stress-test ETF &amp; stock
                      portfolios with live market data.
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Drag allocation sliders on the left to compare against the
                      S&amp;P 500, find mathematically optimal weights, or
                      project future outcomes — no account needed.{" "}
                      <Link
                        href="/guide"
                        className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Read the guide →
                      </Link>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        handleApplyPreset("classic-60-40");
                        setActiveTab("overview");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#1a2234] text-slate-700 dark:text-slate-200 border border-[var(--border-subtle)] hover:border-blue-500/40 hover:text-blue-700 dark:hover:text-blue-300 shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <Sparkle
                        size={13}
                        weight="duotone"
                        className="text-blue-600 dark:text-blue-400"
                      />
                      Try Classic 60/40
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("optimize")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#1a2234] text-slate-700 dark:text-slate-200 border border-[var(--border-subtle)] hover:border-blue-500/40 hover:text-blue-700 dark:hover:text-blue-300 shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <Sliders
                        size={13}
                        weight="duotone"
                        className="text-blue-600 dark:text-blue-400"
                      />
                      Optimize weights
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMcHorizon(5);
                        setActiveTab("montecarlo");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <Waves size={13} weight="bold" />
                      Run 5Y forecast
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDismissIntro}
                  aria-label="Dismiss welcome banner"
                  className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Quiet Portfolio Context Bar */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                {activePortfolioName}
              </h1>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300">
                {holdings.length}{" "}
                {holdings.length === 1 ? "holding" : "holdings"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Starting with{" "}
              <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                {formatCurrency(initialCapital)}
              </span>
              {monthlyContribution > 0 && (
                <>
                  {" "}
                  +{" "}
                  <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                    {formatCurrency(monthlyContribution)}/mo
                  </span>
                </>
              )}
              {monthlyContribution < 0 && (
                <>
                  {" "}
                  −{" "}
                  <span className="font-mono font-medium text-amber-700 dark:text-amber-300">
                    {formatCurrency(Math.abs(monthlyContribution))}/mo
                  </span>
                </>
              )}{" "}
              against the {benchmarkLabel} benchmark
              {inflationAdjusted && " · Real (CPI-adjusted)"}
            </p>
          </div>

          {/* Animated Segmented Navigation (Desktop & Tablet) */}
          <nav
            aria-label="Portfolio analysis views"
            role="tablist"
            className="hidden md:inline-flex items-center gap-0.5 p-1 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] overflow-x-auto max-w-full"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                    active
                      ? "text-slate-900 dark:text-slate-50"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="active-workbench-tab"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-white dark:bg-[#1e2638] shadow-xs border border-slate-200/70 dark:border-slate-700/60"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <span
                      className={
                        active
                          ? "text-blue-600 dark:text-blue-400"
                          : "opacity-75"
                      }
                    >
                      {tab.icon}
                    </span>
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* 2-Column Consumer Layout (Chart-first on mobile, Allocation rail left on desktop) */}
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-7 items-start">
          {/* Left Portfolio Builder Rail (below chart on mobile, sticky left on desktop) */}
          <div className="order-2 lg:order-1 w-full lg:w-[356px] xl:w-[372px] shrink-0 lg:sticky lg:top-[84px]">
            <PortfolioBuilder
              holdings={holdings}
              onAddHolding={handleAddHolding}
              onRemoveHolding={handleRemoveHolding}
              onRemoveZeroWeight={handleRemoveZeroWeight}
              onWeightChange={handleWeightChange}
              onEqualize={handleEqualize}
              onNormalize={handleNormalize}
              onApplyPreset={handleApplyPreset}
              onBulkImport={handleBulkImport}
              activePresetId={activePresetId}
              initialCapital={initialCapital}
              onInitialCapitalChange={setInitialCapital}
              monthlyContribution={monthlyContribution}
              onMonthlyContributionChange={setMonthlyContribution}
              rebalance={rebalance}
              onRebalanceChange={setRebalance}
              inflationAdjusted={inflationAdjusted}
              onInflationAdjustedChange={setInflationAdjusted}
            />
          </div>

          {/* Right Analysis Canvas (first above-the-fold on mobile) */}
          <section className="order-1 lg:order-2 flex-1 min-w-0 w-full">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: "easeOut" }}
              >
                {activeTab === "overview" && (
                  <OverviewTab
                    result={backtestResult}
                    isLoading={isLoadingData}
                    range={range}
                    onRangeChange={setRange}
                    benchmarkSymbol={benchmarkSymbol}
                    benchmarkLabel={benchmarkLabel}
                    onBenchmarkChange={setBenchmarkSymbol}
                  />
                )}

                {activeTab === "analytics" && (
                  <AnalyticsTab
                    result={backtestResult}
                    benchmarkSymbol={benchmarkSymbol}
                    benchmarkLabel={benchmarkLabel}
                  />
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
                  <CompareTab
                    strategyItems={strategyComparison}
                    portfolioItems={portfolioComparison}
                    compareOptions={compareOptions}
                    selectedCompareIds={selectedCompareIds}
                    onToggleCompareId={handleToggleCompareId}
                    isLoadingCompare={isLoadingData}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </section>
        </div>
      </main>

      {/* Restrained Consumer Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-white/40 dark:bg-[#090c12]/40 pb-20 md:pb-0">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-400 dark:text-slate-500">
          <p>
            Historical backtests and Monte Carlo simulations are for analytical
            and educational purposes only. Past performance does not guarantee
            future results.
          </p>
          <span className="font-mono shrink-0">PortfolioLab</span>
        </div>
      </footer>

      {/* Native-Style Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-white/90 dark:bg-[#090c12]/92 backdrop-blur-xl pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-15 px-1">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-full bg-blue-600 dark:bg-blue-400" />
                )}
                <span className="scale-110">{tab.icon}</span>
                <span className="leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Saved Portfolios Slide-Over Drawer */}
      <AnimatePresence>
        {isSavedOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="Saved portfolios"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-950/35 dark:bg-black/60 backdrop-blur-xs"
              onClick={() => setIsSavedOpen(false)}
            />

            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              className="relative z-10 w-full max-w-md h-full bg-white dark:bg-[#111622] border-l border-[var(--border-subtle)] shadow-2xl flex flex-col"
            >
              <div className="px-6 py-5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    Saved portfolios
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Save snapshots of your allocations locally
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close saved portfolios"
                  onClick={() => setIsSavedOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 border-b border-[var(--border-subtle)] bg-[var(--surface-bg)]/60">
                <form onSubmit={handleSavePortfolio} className="space-y-2.5">
                  <label
                    htmlFor="save-portfolio-name"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Save current mix ({holdings.length} holdings)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="save-portfolio-name"
                      type="text"
                      value={saveName}
                      onChange={(e) => setSaveName(e.target.value)}
                      placeholder="e.g. Retirement Core 2026"
                      className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-[var(--border-subtle)] bg-white dark:bg-[#090c12] text-slate-900 dark:text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={!saveName.trim() || holdings.length === 0}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs disabled:opacity-40 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <FloppyDisk size={15} weight="bold" />
                      Save
                    </button>
                  </div>
                </form>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {savedPortfolios.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center">
                    <BookmarkSimple
                      size={28}
                      weight="duotone"
                      className="mx-auto text-slate-400 dark:text-slate-500 mb-2.5"
                    />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      No saved portfolios yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      Give your current allocation a name above to bookmark and
                      revisit it anytime.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {savedPortfolios.map((item) => (
                      <div
                        key={item.id}
                        className="group rounded-xl border border-[var(--border-subtle)] hover:border-blue-500/40 bg-[var(--surface-bg)]/50 hover:bg-white dark:hover:bg-[#161d2c] p-3.5 transition-all"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => handleLoadPortfolio(item)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                                {item.name}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {item.savedAt}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1 mt-2">
                              {item.holdings.map((h) => (
                                <span
                                  key={h.symbol}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white dark:bg-[#0d111a] border border-[var(--border-subtle)] text-[10px] font-mono text-slate-600 dark:text-slate-300"
                                >
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: h.color }}
                                  />
                                  {h.symbol} {Math.round(h.weight)}%
                                </span>
                              ))}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSaved(item.id)}
                            aria-label={`Delete ${item.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                          >
                            <Trash size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Command Palette (Cmd+K / Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        existingSymbols={new Set(holdings.map((h) => h.symbol))}
        isDark={isDark}
        onAddHolding={handleAddHolding}
        onApplyPreset={handleApplyPreset}
        onSelectTab={setActiveTab}
        onEqualize={handleEqualize}
        onNormalize={handleNormalize}
        onShare={handleSharePortfolio}
        onOpenSaved={() => {
          setSaveName(
            activePortfolioName === "Custom Portfolio"
              ? ""
              : activePortfolioName
          );
          setIsSavedOpen(true);
        }}
        onToggleTheme={toggleTheme}
        onOpenGuide={() => router.push("/guide")}
      />

      {/* Actionable Consumer Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.message}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            className="fixed bottom-20 md:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 inline-flex items-center justify-center sm:justify-start gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-lg"
          >
            <CheckCircle
              size={15}
              weight="fill"
              className="text-emerald-400 dark:text-emerald-600 shrink-0"
            />
            <span>{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onAction();
                  setToast(null);
                }}
                className="ml-1 px-2 py-0.5 rounded-md bg-white/15 dark:bg-slate-900/12 hover:bg-white/25 dark:hover:bg-slate-900/20 text-white dark:text-slate-900 font-bold transition-colors cursor-pointer"
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
