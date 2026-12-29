"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BookmarkSimple,
  BookOpen,
  ChartBar,
  ChartLineUp,
  GitDiff,
  MagnifyingGlass,
  Moon,
  Plus,
  Scales,
  ShareNetwork,
  Sliders,
  Sparkle,
  Sun,
  Waves,
} from "@phosphor-icons/react";
import { PORTFOLIO_PRESETS } from "@/lib/quant/presets";
import { CURATED_SYMBOLS } from "@/lib/symbols";

export type CommandTab =
  | "overview"
  | "analytics"
  | "optimize"
  | "montecarlo"
  | "compare";

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  existingSymbols: Set<string>;
  isDark: boolean;
  onAddHolding: (symbol: string, name?: string) => void;
  onApplyPreset: (presetId: string) => void;
  onSelectTab: (tab: CommandTab) => void;
  onEqualize: () => void;
  onNormalize: () => void;
  onShare: () => void;
  onOpenSaved: () => void;
  onToggleTheme: () => void;
  onOpenGuide?: () => void;
}

interface PaletteItem {
  id: string;
  group: "Tickers" | "Templates" | "Navigate" | "Actions";
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ReactNode;
  onSelect: () => void;
}

interface SearchOption {
  symbol: string;
  name: string;
  category: string;
}

export function CommandPalette({
  isOpen,
  onClose,
  existingSymbols,
  isDark,
  onAddHolding,
  onApplyPreset,
  onSelectTab,
  onEqualize,
  onNormalize,
  onShare,
  onOpenSaved,
  onToggleTheme,
  onOpenGuide,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [remoteTickers, setRemoteTickers] = useState<SearchOption[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setRemoteTickers([]);
      setActiveIndex(0);
      return;
    }
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setRemoteTickers([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setRemoteTickers(
            Array.isArray(data.results) ? data.results.slice(0, 6) : []
          );
        }
      } catch {
        // ignore abort
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    // 1. Ticker matches (remote when typing, curated suggestions when empty)
    const tickerPool: SearchOption[] = q
      ? remoteTickers.length > 0
        ? remoteTickers
        : CURATED_SYMBOLS.filter(
            (s) =>
              s.symbol.toLowerCase().includes(q) ||
              s.name.toLowerCase().includes(q)
          ).slice(0, 6)
      : CURATED_SYMBOLS.filter((s) => !existingSymbols.has(s.symbol)).slice(
          0,
          4
        );

    for (const t of tickerPool) {
      if (existingSymbols.has(t.symbol)) continue;
      list.push({
        id: `ticker-${t.symbol}`,
        group: "Tickers",
        title: `Add ${t.symbol}`,
        subtitle: t.name,
        badge: t.category,
        icon: <Plus size={14} weight="bold" />,
        onSelect: () => {
          onAddHolding(t.symbol, t.name);
          onClose();
        },
      });
    }

    if (
      q &&
      /^[a-zA-Z0-9.-]{1,10}$/.test(q) &&
      !tickerPool.some((t) => t.symbol.toLowerCase() === q) &&
      !existingSymbols.has(q.toUpperCase())
    ) {
      const sym = q.toUpperCase();
      list.push({
        id: `custom-ticker-${sym}`,
        group: "Tickers",
        title: `Add "${sym}"`,
        subtitle: "Add custom ticker symbol",
        icon: <Plus size={14} weight="bold" />,
        onSelect: () => {
          onAddHolding(sym);
          onClose();
        },
      });
    }

    // 2. Starter templates
    for (const p of PORTFOLIO_PRESETS) {
      if (
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        "template".includes(q)
      ) {
        list.push({
          id: `preset-${p.id}`,
          group: "Templates",
          title: p.name,
          subtitle: p.tagline,
          icon: <Sparkle size={14} weight="duotone" />,
          onSelect: () => {
            onApplyPreset(p.id);
            onClose();
          },
        });
      }
    }

    // 3. Navigation tabs
    const navs: Array<{
      id: CommandTab;
      title: string;
      subtitle: string;
      icon: React.ReactNode;
    }> = [
      {
        id: "overview",
        title: "Overview",
        subtitle: "Historical value, return %, and drawdown chart",
        icon: <ChartLineUp size={14} />,
      },
      {
        id: "analytics",
        title: "Analytics",
        subtitle: "Beta, Sortino, Calmar, market capture, and monthly heatmap",
        icon: <ChartBar size={14} />,
      },
      {
        id: "optimize",
        title: "Optimize",
        subtitle: "MPT Max Sharpe & Minimum Risk efficient frontier",
        icon: <Sliders size={14} />,
      },
      {
        id: "montecarlo",
        title: "Forecast",
        subtitle: "Monte Carlo wealth cone and 95% VaR",
        icon: <Waves size={14} />,
      },
      {
        id: "compare",
        title: "Compare",
        subtitle: "Side-by-side strategy backtest ledger",
        icon: <GitDiff size={14} />,
      },
    ];

    for (const n of navs) {
      if (
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.subtitle.toLowerCase().includes(q)
      ) {
        list.push({
          id: `nav-${n.id}`,
          group: "Navigate",
          title: `Go to ${n.title}`,
          subtitle: n.subtitle,
          icon: n.icon,
          onSelect: () => {
            onSelectTab(n.id);
            onClose();
          },
        });
      }
    }

    if (
      onOpenGuide &&
      (!q ||
        "guide".includes(q) ||
        "about".includes(q) ||
        "tutorial".includes(q) ||
        "help".includes(q) ||
        "methodology".includes(q))
    ) {
      list.push({
        id: "nav-guide",
        group: "Navigate",
        title: "Open Guide & Methodology",
        subtitle: "Walkthrough, metric glossary, data sources, and math",
        icon: <BookOpen size={14} weight="duotone" />,
        onSelect: () => {
          onClose();
          onOpenGuide();
        },
      });
    }

    // 4. Quick actions
    const actions: PaletteItem[] = [
      {
        id: "action-equal",
        group: "Actions",
        title: "Equalize weights",
        subtitle: "Split allocation evenly across all holdings",
        icon: <Scales size={14} />,
        onSelect: () => {
          onEqualize();
          onClose();
        },
      },
      {
        id: "action-normalize",
        group: "Actions",
        title: "Auto-fit to 100%",
        subtitle: "Proportionally scale current weights to 100%",
        icon: <Sliders size={14} />,
        onSelect: () => {
          onNormalize();
          onClose();
        },
      },
      {
        id: "action-share",
        group: "Actions",
        title: "Copy shareable link",
        subtitle: "Copy a URL with your exact holdings and settings",
        icon: <ShareNetwork size={14} />,
        onSelect: () => {
          onShare();
          onClose();
        },
      },
      {
        id: "action-saved",
        group: "Actions",
        title: "Open Saved portfolios",
        subtitle: "Save or reload bookmarked allocations",
        icon: <BookmarkSimple size={14} />,
        onSelect: () => {
          onClose();
          onOpenSaved();
        },
      },
      {
        id: "action-theme",
        group: "Actions",
        title: isDark ? "Switch to Light mode" : "Switch to Dark mode",
        subtitle: "Toggle appearance theme",
        icon: isDark ? <Sun size={14} /> : <Moon size={14} />,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];

    for (const a of actions) {
      if (
        !q ||
        a.title.toLowerCase().includes(q) ||
        (a.subtitle && a.subtitle.toLowerCase().includes(q))
      ) {
        list.push(a);
      }
    }

    return list;
  }, [
    query,
    remoteTickers,
    existingSymbols,
    isDark,
    onAddHolding,
    onApplyPreset,
    onSelectTab,
    onEqualize,
    onNormalize,
    onShare,
    onOpenSaved,
    onToggleTheme,
    onOpenGuide,
    onClose,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, items.length]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        items.length ? (i - 1 + items.length) % items.length : 0
      );
    } else if (e.key === "Enter" && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  };

  // Group items while preserving flat index for keyboard highlight
  const grouped = useMemo(() => {
    const map = new Map<
      PaletteItem["group"],
      Array<{ item: PaletteItem; flatIndex: number }>
    >();
    items.forEach((item, idx) => {
      const arr = map.get(item.group) ?? [];
      arr.push({ item, flatIndex: idx });
      map.set(item.group, arr);
    });
    return Array.from(map.entries());
  }, [items]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 bg-slate-950/40 dark:bg-black/65 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="surface-elevated relative z-10 w-full max-w-lg rounded-2xl overflow-hidden"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
              <MagnifyingGlass
                size={17}
                className="text-slate-400 dark:text-slate-500 shrink-0"
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Add ticker, switch template, or jump to a tab..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
              <kbd className="px-1.5 py-0.5 rounded-md bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-mono text-[10px] text-slate-400 dark:text-slate-500">
                ESC
              </kbd>
            </div>

            {/* Results List */}
            <div className="max-h-[360px] overflow-y-auto p-2 space-y-2">
              {grouped.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching commands or tickers.
                </div>
              ) : (
                grouped.map(([groupName, entries]) => (
                  <div key={groupName}>
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {groupName}
                    </div>
                    <div className="space-y-0.5">
                      {entries.map(({ item, flatIndex }) => {
                        const isActive = flatIndex === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(flatIndex)}
                            onClick={item.onSelect}
                            className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                              isActive
                                ? "bg-blue-50/90 dark:bg-blue-950/50 text-blue-700 dark:text-blue-200"
                                : "text-slate-700 dark:text-slate-200 hover:bg-[var(--surface-subtle)]"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                  isActive
                                    ? "bg-blue-600 text-white"
                                    : "bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                {item.icon}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate">
                                  {item.title}
                                </div>
                                {item.subtitle && (
                                  <div className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                                    {item.subtitle}
                                  </div>
                                )}
                              </div>
                            </div>
                            {item.badge && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[var(--surface-subtle)] text-[10px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Hints */}
            <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--surface-bg)]/60 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
              <div className="flex items-center gap-3">
                <span>
                  <kbd className="font-mono">↑↓</kbd> navigate
                </span>
                <span>
                  <kbd className="font-mono">↵</kbd> select
                </span>
              </div>
              <span className="font-mono">PortfolioLab</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
