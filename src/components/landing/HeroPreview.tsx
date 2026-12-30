"use client";

import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SlidersHorizontal } from "@phosphor-icons/react";

interface PreviewPreset {
  id: string;
  label: string;
  equityWeight: number;
  bondWeight: number;
  goldWeight: number;
}

const PREVIEW_PRESETS: PreviewPreset[] = [
  {
    id: "boglehead",
    label: "Three-Fund Core",
    equityWeight: 70,
    bondWeight: 20,
    goldWeight: 10,
  },
  {
    id: "classic-60-40",
    label: "Classic 60/40",
    equityWeight: 60,
    bondWeight: 40,
    goldWeight: 0,
  },
  {
    id: "all-weather",
    label: "All-Weather",
    equityWeight: 30,
    bondWeight: 55,
    goldWeight: 15,
  },
];

// Illustrative quarterly return factors (sample simulation for interactive preview)
const SAMPLE_QUARTERS = [
  { label: "Q1 '22", eq: -0.048, bond: -0.056, gold: 0.058, spy: -0.046 },
  { label: "Q2 '22", eq: -0.158, bond: -0.045, gold: -0.066, spy: -0.161 },
  { label: "Q3 '22", eq: -0.052, bond: -0.046, gold: -0.075, spy: -0.049 },
  { label: "Q4 '22", eq: 0.078, bond: 0.017, gold: 0.095, spy: 0.075 },
  { label: "Q1 '23", eq: 0.073, bond: 0.031, gold: 0.081, spy: 0.074 },
  { label: "Q2 '23", eq: 0.079, bond: -0.008, gold: -0.025, spy: 0.087 },
  { label: "Q3 '23", eq: -0.034, bond: -0.031, gold: -0.036, spy: -0.033 },
  { label: "Q4 '23", eq: 0.116, bond: 0.066, gold: 0.112, spy: 0.117 },
  { label: "Q1 '24", eq: 0.095, bond: -0.007, gold: 0.078, spy: 0.105 },
  { label: "Q2 '24", eq: 0.034, bond: 0.001, gold: 0.043, spy: 0.042 },
  { label: "Q3 '24", eq: 0.061, bond: 0.051, gold: 0.131, spy: 0.058 },
  { label: "Q4 '24", eq: 0.021, bond: -0.031, gold: -0.004, spy: 0.024 },
  { label: "Q1 '25", eq: 0.036, bond: 0.027, gold: 0.142, spy: 0.031 },
  { label: "Q2 '25", eq: 0.054, bond: 0.014, gold: 0.038, spy: 0.059 },
  { label: "Q3 '25", eq: 0.042, bond: 0.021, gold: 0.051, spy: 0.045 },
  { label: "Q4 '25", eq: 0.039, bond: 0.009, gold: 0.029, spy: 0.041 },
];

function formatCompactUSD(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function HeroPreview() {
  const reduce = useReducedMotion();
  const [activePreset, setActivePreset] = useState<string>("boglehead");
  const [equityWeight, setEquityWeight] = useState<number>(70);
  const [goldWeight, setGoldWeight] = useState<number>(10);

  const bondWeight = Math.max(0, 100 - equityWeight - goldWeight);

  const selectPreset = (preset: PreviewPreset) => {
    setActivePreset(preset.id);
    setEquityWeight(preset.equityWeight);
    setGoldWeight(preset.goldWeight);
  };

  const handleEquityChange = (nextEquity: number) => {
    setActivePreset("custom");
    const clampedEquity = Math.max(10, Math.min(95, nextEquity));
    setEquityWeight(clampedEquity);
    if (clampedEquity + goldWeight > 100) {
      setGoldWeight(100 - clampedEquity);
    }
  };

  const simulation = useMemo(() => {
    const startCapital = 100000;
    let portVal = startCapital;
    let spyVal = startCapital;
    let peak = startCapital;
    let maxDrawdown = 0;

    const wEq = equityWeight / 100;
    const wBond = bondWeight / 100;
    const wGold = goldWeight / 100;

    const series: Array<{ label: string; portfolio: number; spy: number }> = [
      { label: "Start", portfolio: startCapital, spy: startCapital },
    ];

    const quarterlyReturns: number[] = [];

    for (const q of SAMPLE_QUARTERS) {
      const rPort = wEq * q.eq + wBond * q.bond + wGold * q.gold;
      quarterlyReturns.push(rPort);
      portVal = portVal * (1 + rPort);
      spyVal = spyVal * (1 + q.spy);
      if (portVal > peak) peak = portVal;
      const dd = (portVal - peak) / peak;
      if (dd < maxDrawdown) maxDrawdown = dd;
      series.push({
        label: q.label,
        portfolio: Math.round(portVal),
        spy: Math.round(spyVal),
      });
    }

    const years = SAMPLE_QUARTERS.length / 4;
    const cagr = Math.pow(portVal / startCapital, 1 / years) - 1;
    const meanQ =
      quarterlyReturns.reduce((acc, v) => acc + v, 0) / quarterlyReturns.length;
    const variance =
      quarterlyReturns.reduce((acc, v) => acc + (v - meanQ) ** 2, 0) /
      (quarterlyReturns.length - 1);
    const annVol = Math.sqrt(variance * 4);
    const sharpe = annVol > 0 ? (cagr - 0.04) / annVol : 0;

    return {
      series,
      endingValue: Math.round(portVal),
      totalReturnPct: ((portVal - startCapital) / startCapital) * 100,
      cagrPct: cagr * 100,
      maxDrawdownPct: maxDrawdown * 100,
      sharpe,
    };
  }, [equityWeight, bondWeight, goldWeight]);

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
      className="surface-elevated rounded-2xl p-5 sm:p-6 flex flex-col gap-5"
    >
      {/* Top Bar: Preset switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <SlidersHorizontal size={15} weight="duotone" className="text-blue-600 dark:text-blue-400" />
          <span>Interactive Allocation Preview</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sample portfolio presets">
          {PREVIEW_PRESETS.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => selectPreset(preset)}
                className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300 hover:bg-[var(--surface-hover)]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ending Value
          </p>
          <p className="mt-0.5 text-lg sm:text-xl font-bold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-50">
            {formatCompactUSD(simulation.endingValue)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Max Drawdown
          </p>
          <p className="mt-0.5 text-lg sm:text-xl font-bold font-mono tabular-nums tracking-tight text-rose-600 dark:text-rose-400">
            {simulation.maxDrawdownPct.toFixed(1)}%
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sharpe Ratio
          </p>
          <p className="mt-0.5 text-lg sm:text-xl font-bold font-mono tabular-nums tracking-tight text-emerald-600 dark:text-emerald-400">
            {simulation.sharpe.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Real Recharts Equity Curve */}
      <div className="h-[210px] sm:h-[230px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={simulation.series}
            margin={{ top: 8, right: 6, left: -16, bottom: 0 }}
          >
            <defs>
              <linearGradient id="landingPortFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#2563eb" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
              interval={3}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
              domain={["dataMin - 5000", "dataMax + 5000"]}
              tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const port = payload.find((p) => p.dataKey === "portfolio")?.value as number;
                const spy = payload.find((p) => p.dataKey === "spy")?.value as number;
                return (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 shadow-md text-xs space-y-1">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {label}
                    </p>
                    <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                      <span className="text-blue-600 dark:text-blue-400">Portfolio</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-50">
                        {formatCompactUSD(port)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 font-mono tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">S&amp;P 500</span>
                      <span className="text-slate-700 dark:text-slate-300">
                        {formatCompactUSD(spy)}
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="spy"
              stroke="#94a3b8"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="none"
              isAnimationActive={!reduce}
              animationDuration={450}
            />
            <Area
              type="monotone"
              dataKey="portfolio"
              stroke="#2563eb"
              strokeWidth={2.25}
              fill="url(#landingPortFill)"
              isAnimationActive={!reduce}
              animationDuration={450}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Live Weight Slider + Allocation Breakdown */}
      <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label
            htmlFor="hero-equity-slider"
            className="font-semibold text-slate-700 dark:text-slate-200"
          >
            Adjust Equities Weight (VTI)
          </label>
          <span className="font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400">
            {equityWeight}% Equities / {bondWeight}% Bonds / {goldWeight}% Gold
          </span>
        </div>

        <input
          id="hero-equity-slider"
          type="range"
          min={10}
          max={95}
          step={5}
          value={equityWeight}
          onChange={(e) => handleEquityChange(Number(e.target.value))}
          style={
            {
              "--slider-pct": `${((equityWeight - 10) / 85) * 100}%`,
              "--slider-color": "#2563eb",
            } as React.CSSProperties
          }
          className="weight-slider w-full"
        />

        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Sample $100k illustrative curve vs. S&amp;P 500 (dashed)</span>
          <span className="font-mono tabular-nums">
            {simulation.totalReturnPct >= 0 ? "+" : ""}
            {simulation.totalReturnPct.toFixed(1)}% total
          </span>
        </div>
      </div>
    </motion.div>
  );
}
