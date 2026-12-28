import { getSymbolCategory } from "@/lib/symbols";
import {
  AssetBreakdown,
  AssetClassExposure,
  BacktestMetrics,
  BacktestResult,
  EquityPoint,
  Holding,
  MonthlyReturnRow,
  PriceSeries,
  RebalanceFrequency,
  RollingReturnPoint,
  RollingReturnWindow,
  StrategyComparisonItem,
  StressTestScenario,
} from "./types";

const TRADING_DAYS_PER_YEAR = 252;
const TRADING_DAYS_PER_MONTH = 21;
const RISK_FREE_RATE = 0.04; // 4% annual risk-free benchmark
export const ANNUAL_INFLATION_RATE = 0.028; // 2.8% baseline annual CPI deflator
const DRIFT_THRESHOLD = 0.05; // +/-5% absolute weight drift band

const HISTORICAL_CRISES: Array<{
  id: string;
  name: string;
  period: string;
  start: string;
  end: string;
}> = [
  {
    id: "gfc-2008",
    name: "2008 Financial Crisis",
    period: "Oct 2007 – Mar 2009",
    start: "2007-10-09",
    end: "2009-03-09",
  },
  {
    id: "euro-2011",
    name: "2011 Debt & Downgrade",
    period: "May – Oct 2011",
    start: "2011-05-02",
    end: "2011-10-03",
  },
  {
    id: "q4-2018",
    name: "2018 Q4 Rate Selloff",
    period: "Sep – Dec 2018",
    start: "2018-09-20",
    end: "2018-12-24",
  },
  {
    id: "covid-2020",
    name: "2020 COVID-19 Crash",
    period: "Feb – Mar 2020",
    start: "2020-02-19",
    end: "2020-03-23",
  },
  {
    id: "bear-2022",
    name: "2022 Inflation & Rate Bear",
    period: "Jan – Oct 2022",
    start: "2022-01-03",
    end: "2022-10-12",
  },
  {
    id: "tariff-2025",
    name: "2025 Tariff Selloff",
    period: "Feb – Apr 2025",
    start: "2025-02-19",
    end: "2025-04-08",
  },
];

export interface AlignedSeries {
  dates: string[];
  pricesBySymbol: Record<string, number[]>;
}

/** Align multiple asset series to their common trading dates */
export function alignPriceSeries(
  symbols: string[],
  seriesMap: Record<string, PriceSeries>
): AlignedSeries | null {
  const validSymbols = symbols.filter(
    (s) => seriesMap[s] && seriesMap[s].dates.length > 1
  );
  if (validSymbols.length === 0) return null;

  const lookups: Record<string, Map<string, number>> = {};
  for (const sym of validSymbols) {
    const map = new Map<string, number>();
    const s = seriesMap[sym];
    for (let i = 0; i < s.dates.length; i++) {
      map.set(s.dates[i], s.prices[i]);
    }
    lookups[sym] = map;
  }

  const baseDates = seriesMap[validSymbols[0]].dates;
  const commonDates = baseDates.filter((d) =>
    validSymbols.every((sym) => lookups[sym].has(d))
  );

  if (commonDates.length < 5) return null;

  const pricesBySymbol: Record<string, number[]> = {};
  for (const sym of validSymbols) {
    pricesBySymbol[sym] = commonDates.map((d) => lookups[sym].get(d)!);
  }

  return { dates: commonDates, pricesBySymbol };
}

function getRebalanceInterval(freq: RebalanceFrequency): number {
  switch (freq) {
    case "monthly":
      return TRADING_DAYS_PER_MONTH;
    case "quarterly":
      return 63;
    case "annually":
      return TRADING_DAYS_PER_YEAR;
    case "threshold5":
    case "never":
    default:
      return 0;
  }
}

function classifyRiskProfile(
  annualVolPct: number
): BacktestMetrics["riskProfile"] {
  if (annualVolPct < 9) return "Conservative";
  if (annualVolPct < 14) return "Moderate";
  if (annualVolPct < 20) return "Growth";
  return "Aggressive";
}

function detectLimitingSymbol(
  activeSymbols: string[],
  seriesMap: Record<string, PriceSeries>
): string | undefined {
  if (activeSymbols.length < 2) return undefined;
  let earliestTime = Infinity;
  let latestTime = -Infinity;
  let latestSym: string | undefined;

  for (const sym of activeSymbols) {
    const firstDate = seriesMap[sym]?.dates[0];
    if (!firstDate) continue;
    const t = Date.parse(firstDate);
    if (!Number.isFinite(t)) continue;
    if (t < earliestTime) earliestTime = t;
    if (t > latestTime) {
      latestTime = t;
      latestSym = sym;
    }
  }

  // Only flag if the newest ticker starts at least 45 days later than another holding
  const diffDays = (latestTime - earliestTime) / (1000 * 60 * 60 * 24);
  return diffDays >= 45 ? latestSym : undefined;
}

/** Annualized Money-Weighted Return (IRR) via bisection over periodic cashflows */
function computeMoneyWeightedReturnPct(
  cashflows: Array<{ day: number; amount: number }>,
  finalValue: number,
  totalDays: number
): number | undefined {
  if (cashflows.length < 2 || totalDays < 10) return undefined;

  const npv = (annualRate: number) => {
    let sum = 0;
    for (const cf of cashflows) {
      const yrs = cf.day / TRADING_DAYS_PER_YEAR;
      sum += cf.amount / Math.pow(1 + annualRate, yrs);
    }
    const endYrs = totalDays / TRADING_DAYS_PER_YEAR;
    sum += finalValue / Math.pow(1 + annualRate, endYrs);
    return sum;
  };

  let lo = -0.95;
  let hi = 3.0;
  let fLo = npv(lo);
  const fHi = npv(hi);

  if (!Number.isFinite(fLo) || !Number.isFinite(fHi) || fLo * fHi > 0) {
    return undefined;
  }

  for (let iter = 0; iter < 48; iter++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-4) {
      return Number((mid * 100).toFixed(2));
    }
    if (fLo * fMid <= 0) {
      hi = mid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }

  return Number((((lo + hi) / 2) * 100).toFixed(2));
}

/** Compute calendar-year & monthly return heatmap rows from time-weighted unit NAV */
function computeCalendarReturns(
  dates: string[],
  unitNav: number[],
  benchUnitNav?: number[]
): MonthlyReturnRow[] {
  const n = dates.length;
  if (n < 2) return [];

  const monthOrder: string[] = [];
  const monthEndNav = new Map<string, number>();
  const monthStartNav = new Map<string, number>();
  const benchMonthEndNav = new Map<string, number>();
  const benchMonthStartNav = new Map<string, number>();

  for (let i = 0; i < n; i++) {
    const ym = dates[i].slice(0, 7);
    if (!monthStartNav.has(ym)) {
      monthOrder.push(ym);
      monthStartNav.set(ym, i > 0 ? unitNav[i - 1] : unitNav[i]);
      if (benchUnitNav) {
        benchMonthStartNav.set(
          ym,
          i > 0 ? benchUnitNav[i - 1] : benchUnitNav[i]
        );
      }
    }
    monthEndNav.set(ym, unitNav[i]);
    if (benchUnitNav) benchMonthEndNav.set(ym, benchUnitNav[i]);
  }

  const byYear = new Map<number, MonthlyReturnRow>();

  for (const ym of monthOrder) {
    const year = Number(ym.slice(0, 4));
    const monthIdx = Number(ym.slice(5, 7)) - 1;
    if (!byYear.has(year)) {
      byYear.set(year, {
        year,
        months: new Array(12).fill(null),
        annualPct: 0,
      });
    }
    const row = byYear.get(year)!;
    const startV = monthStartNav.get(ym) ?? 1;
    const endV = monthEndNav.get(ym) ?? 1;
    const mRet = startV > 0 ? ((endV - startV) / startV) * 100 : 0;
    row.months[monthIdx] = Number(mRet.toFixed(1));
  }

  const years = Array.from(byYear.keys()).sort((a, b) => b - a);
  for (const year of years) {
    const row = byYear.get(year)!;
    const yearMonths = monthOrder.filter(
      (ym) => Number(ym.slice(0, 4)) === year
    );
    if (yearMonths.length > 0) {
      const firstYm = yearMonths[0];
      const lastYm = yearMonths[yearMonths.length - 1];
      const startV = monthStartNav.get(firstYm) ?? 1;
      const endV = monthEndNav.get(lastYm) ?? 1;
      row.annualPct = Number(
        (startV > 0 ? ((endV - startV) / startV) * 100 : 0).toFixed(1)
      );

      if (benchUnitNav) {
        const bStart = benchMonthStartNav.get(firstYm) ?? 1;
        const bEnd = benchMonthEndNav.get(lastYm) ?? 1;
        row.benchmarkAnnualPct = Number(
          (bStart > 0 ? ((bEnd - bStart) / bStart) * 100 : 0).toFixed(1)
        );
      }
    }
  }

  return years.map((y) => byYear.get(y)!);
}

/** Evaluate portfolio and benchmark across canonical historical crises present in the date range */
function computeStressTests(
  dates: string[],
  unitNav: number[],
  benchUnitNav?: number[]
): StressTestScenario[] {
  const n = dates.length;
  if (n < 20) return [];
  const firstDate = dates[0];
  const lastDate = dates[n - 1];

  const results: StressTestScenario[] = [];

  for (const crisis of HISTORICAL_CRISES) {
    if (crisis.end < firstDate || crisis.start > lastDate) continue;

    let startIdx = -1;
    let endIdx = -1;
    for (let i = 0; i < n; i++) {
      if (startIdx === -1 && dates[i] >= crisis.start) startIdx = i;
      if (dates[i] <= crisis.end) endIdx = i;
    }

    if (startIdx === -1 || endIdx === -1 || endIdx - startIdx < 8) continue;

    const pStart = unitNav[startIdx];
    const pEnd = unitNav[endIdx];
    const pRet = pStart > 0 ? ((pEnd - pStart) / pStart) * 100 : 0;

    let peak = unitNav[startIdx];
    let maxDD = 0;
    for (let i = startIdx; i <= endIdx; i++) {
      if (unitNav[i] > peak) peak = unitNav[i];
      const dd = peak > 0 ? (peak - unitNav[i]) / peak : 0;
      if (dd > maxDD) maxDD = dd;
    }

    let bRet: number | undefined;
    if (benchUnitNav && benchUnitNav[startIdx] > 0) {
      bRet = Number(
        (
          ((benchUnitNav[endIdx] - benchUnitNav[startIdx]) /
            benchUnitNav[startIdx]) *
          100
        ).toFixed(1)
      );
    }

    results.push({
      id: crisis.id,
      name: crisis.name,
      period: crisis.period,
      startDate: dates[startIdx],
      endDate: dates[endIdx],
      portfolioReturnPct: Number(pRet.toFixed(1)),
      portfolioMaxDrawdownPct: Number((maxDD * 100).toFixed(1)),
      benchmarkReturnPct: bRet,
    });
  }

  return results.reverse(); // most recent crisis first
}

/** Compute rolling 1Y / 3Y / 5Y annualized returns & start-date consistency */
function computeRollingReturns(
  dates: string[],
  unitNav: number[],
  benchUnitNav?: number[]
): RollingReturnWindow[] {
  const n = dates.length;
  const windows: Array<1 | 3 | 5> = [1, 3, 5];
  const output: RollingReturnWindow[] = [];

  for (const wYears of windows) {
    const stepDays = wYears * TRADING_DAYS_PER_YEAR;
    if (n <= stepDays + 15) continue;

    const rawPoints: RollingReturnPoint[] = [];
    const portVals: number[] = [];
    const benchVals: number[] = [];
    let positiveCount = 0;

    for (let i = stepDays; i < n; i++) {
      const startV = unitNav[i - stepDays];
      const endV = unitNav[i];
      if (startV <= 0 || endV <= 0) continue;

      const cagr = (Math.pow(endV / startV, 1 / wYears) - 1) * 100;
      portVals.push(cagr);
      if (cagr > 0) positiveCount++;

      let bCagr: number | undefined;
      if (benchUnitNav && benchUnitNav[i - stepDays] > 0 && benchUnitNav[i] > 0) {
        bCagr =
          (Math.pow(benchUnitNav[i] / benchUnitNav[i - stepDays], 1 / wYears) -
            1) *
          100;
        benchVals.push(bCagr);
      }

      rawPoints.push({
        date: dates[i],
        portfolioCagrPct: Number(cagr.toFixed(2)),
        benchmarkCagrPct:
          bCagr !== undefined ? Number(bCagr.toFixed(2)) : undefined,
      });
    }

    if (portVals.length < 5) continue;

    const sorted = [...portVals].sort((a, b) => a - b);
    const medianPct = sorted[Math.floor(sorted.length / 2)];
    const minPct = sorted[0];
    const maxPct = sorted[sorted.length - 1];
    const positivePct = (positiveCount / portVals.length) * 100;

    let benchmarkMedianPct: number | undefined;
    if (benchVals.length > 0) {
      const bSorted = [...benchVals].sort((a, b) => a - b);
      benchmarkMedianPct = Number(
        bSorted[Math.floor(bSorted.length / 2)].toFixed(1)
      );
    }

    // Downsample rolling points to ~120 for crisp charting
    const maxPts = 120;
    let points = rawPoints;
    if (rawPoints.length > maxPts) {
      const stride = (rawPoints.length - 1) / (maxPts - 1);
      points = [];
      for (let k = 0; k < maxPts - 1; k++) {
        points.push(rawPoints[Math.round(k * stride)]);
      }
      points.push(rawPoints[rawPoints.length - 1]);
    }

    output.push({
      windowYears: wYears,
      label: `${wYears}Y Rolling`,
      minPct: Number(minPct.toFixed(1)),
      medianPct: Number(medianPct.toFixed(1)),
      maxPct: Number(maxPct.toFixed(1)),
      positivePct: Number(positivePct.toFixed(1)),
      benchmarkMedianPct,
      points,
    });
  }

  return output;
}

function computeAssetClassMix(
  normWeights: Array<Holding & { w: number }>
): AssetClassExposure[] {
  const buckets: Record<string, { weight: number; color: string }> = {
    "US Equities": { weight: 0, color: "#2563eb" },
    International: { weight: 0, color: "#4f46e5" },
    "Fixed Income": { weight: 0, color: "#0d9488" },
    Commodities: { weight: 0, color: "#d97706" },
    Crypto: { weight: 0, color: "#7c3aed" },
  };

  for (const h of normWeights) {
    const cat = getSymbolCategory(h.symbol);
    if (cat === "Intl ETF") {
      buckets["International"].weight += h.w * 100;
    } else if (cat === "Bond ETF") {
      buckets["Fixed Income"].weight += h.w * 100;
    } else if (cat === "Commodity") {
      buckets["Commodities"].weight += h.w * 100;
    } else if (cat === "Crypto") {
      buckets["Crypto"].weight += h.w * 100;
    } else {
      buckets["US Equities"].weight += h.w * 100;
    }
  }

  return Object.entries(buckets)
    .filter(([, v]) => v.weight > 0.1)
    .map(([label, v]) => ({
      label,
      weightPct: Number(v.weight.toFixed(1)),
      color: v.color,
    }))
    .sort((a, b) => b.weightPct - a.weightPct);
}

function computeMetricsFromSeries(
  dates: string[],
  values: number[],
  investedSeries: number[],
  unitNav: number[],
  initialCapital: number,
  monthlyContribution: number,
  rebalanceCount: number,
  options: {
    benchmarkValues?: number[];
    benchUnitNav?: number[];
    inflationAdjusted?: boolean;
    moneyWeightedReturnPct?: number;
    depletedDate?: string;
    limitingSymbol?: string;
    totalWithdrawn?: number;
  } = {}
): { metrics: BacktestMetrics; equityCurve: EquityPoint[] } {
  const {
    benchmarkValues,
    benchUnitNav,
    inflationAdjusted = false,
    moneyWeightedReturnPct,
    depletedDate,
    limitingSymbol,
    totalWithdrawn = 0,
  } = options;

  const n = values.length;
  const finalValue = values[n - 1] ?? initialCapital;
  const totalInvested = investedSeries[n - 1] ?? initialCapital;
  const totalGainDollars =
    monthlyContribution < 0
      ? finalValue + totalWithdrawn - initialCapital
      : finalValue - totalInvested;

  // Time-weighted return (from unit NAV)
  const twrTotal =
    unitNav[0] > 0 ? (unitNav[n - 1] - unitNav[0]) / unitNav[0] : 0;
  const years = Math.max(
    (n - 1) / TRADING_DAYS_PER_YEAR,
    1 / TRADING_DAYS_PER_YEAR
  );
  const annualReturn =
    twrTotal > -1 ? Math.pow(1 + twrTotal, 1 / years) - 1 : -1;

  const headlineReturn =
    monthlyContribution > 0
      ? totalInvested > 0
        ? totalGainDollars / totalInvested
        : 0
      : twrTotal;

  const dailyReturns: number[] = [];
  const benchDailyReturns: number[] = [];
  let bestDay = -Infinity;
  let worstDay = Infinity;
  let positiveDays = 0;

  for (let i = 1; i < n; i++) {
    const r =
      unitNav[i - 1] > 0 ? (unitNav[i] - unitNav[i - 1]) / unitNav[i - 1] : 0;
    dailyReturns.push(r);
    if (r > bestDay) bestDay = r;
    if (r < worstDay) worstDay = r;
    if (r > 0) positiveDays++;

    if (benchUnitNav && benchUnitNav[i - 1] > 0) {
      benchDailyReturns.push(
        (benchUnitNav[i] - benchUnitNav[i - 1]) / benchUnitNav[i - 1]
      );
    }
  }

  const meanDaily =
    dailyReturns.length > 0
      ? dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length
      : 0;
  const variance =
    dailyReturns.length > 1
      ? dailyReturns.reduce((acc, r) => acc + (r - meanDaily) ** 2, 0) /
        (dailyReturns.length - 1)
      : 0;
  const annualVol = Math.sqrt(variance) * Math.sqrt(TRADING_DAYS_PER_YEAR);

  const effectiveRf = inflationAdjusted
    ? Math.max(0, RISK_FREE_RATE - ANNUAL_INFLATION_RATE)
    : RISK_FREE_RATE;
  const dailyRf = effectiveRf / TRADING_DAYS_PER_YEAR;
  const downsideSq = dailyReturns.reduce((acc, r) => {
    const diff = Math.min(0, r - dailyRf);
    return acc + diff * diff;
  }, 0);
  const downsideStd =
    dailyReturns.length > 1
      ? Math.sqrt(downsideSq / (dailyReturns.length - 1)) *
        Math.sqrt(TRADING_DAYS_PER_YEAR)
      : 0;

  const sharpeRatio =
    annualVol > 0 ? (annualReturn - effectiveRf) / annualVol : 0;
  const sortinoRatio =
    downsideStd > 0 ? (annualReturn - effectiveRf) / downsideStd : 0;

  // Beta & Up/Down Capture vs benchmark
  let beta: number | undefined;
  let upCapturePct: number | undefined;
  let downCapturePct: number | undefined;

  if (
    benchDailyReturns.length === dailyReturns.length &&
    dailyReturns.length > 10
  ) {
    const meanBench =
      benchDailyReturns.reduce((a, b) => a + b, 0) / benchDailyReturns.length;
    let cov = 0;
    let benchVar = 0;
    let upPortSum = 0;
    let upBenchSum = 0;
    let downPortSum = 0;
    let downBenchSum = 0;

    for (let i = 0; i < dailyReturns.length; i++) {
      const rp = dailyReturns[i];
      const rb = benchDailyReturns[i];
      cov += (rp - meanDaily) * (rb - meanBench);
      benchVar += (rb - meanBench) * (rb - meanBench);

      if (rb > 0) {
        upPortSum += rp;
        upBenchSum += rb;
      } else if (rb < 0) {
        downPortSum += rp;
        downBenchSum += rb;
      }
    }

    if (benchVar > 1e-12) {
      beta = Number((cov / benchVar).toFixed(2));
    }
    if (upBenchSum > 1e-8) {
      upCapturePct = Number(((upPortSum / upBenchSum) * 100).toFixed(0));
    }
    if (downBenchSum < -1e-8) {
      downCapturePct = Number(((downPortSum / downBenchSum) * 100).toFixed(0));
    }
  }

  // Equity curve, max drawdown, and drawdown duration (time underwater)
  let peakNav = unitNav[0] || 1;
  let peakIdx = 0;
  let maxDrawdown = 0;
  let longestDrawdownDays = 0;
  let benchPeakNav = benchUnitNav?.[0] || 1;

  const equityCurve: EquityPoint[] = [];
  for (let i = 0; i < n; i++) {
    const nav = unitNav[i];
    if (nav >= peakNav) {
      peakNav = nav;
      peakIdx = i;
    } else {
      const underwater = i - peakIdx;
      if (underwater > longestDrawdownDays) longestDrawdownDays = underwater;
    }
    const dd = peakNav > 0 ? (nav - peakNav) / peakNav : 0;
    if (-dd > maxDrawdown) maxDrawdown = -dd;

    const point: EquityPoint = {
      date: dates[i],
      value: Number(values[i].toFixed(2)),
      invested: Number(investedSeries[i].toFixed(2)),
      returnPct: Number((((nav - unitNav[0]) / unitNav[0]) * 100).toFixed(2)),
      drawdownPct: Number((dd * 100).toFixed(2)),
    };

    if (benchmarkValues && benchUnitNav && benchmarkValues[i] !== undefined) {
      const bnav = benchUnitNav[i];
      if (bnav > benchPeakNav) benchPeakNav = bnav;
      const bdd = benchPeakNav > 0 ? (bnav - benchPeakNav) / benchPeakNav : 0;
      point.benchmarkValue = Number(benchmarkValues[i].toFixed(2));
      point.benchmarkReturnPct = Number(
        (((bnav - benchUnitNav[0]) / benchUnitNav[0]) * 100).toFixed(2)
      );
      point.benchmarkDrawdownPct = Number((bdd * 100).toFixed(2));
    }

    equityCurve.push(point);
  }

  const currentDrawdownDays =
    n > 0 && unitNav[n - 1] < peakNav ? n - 1 - peakIdx : 0;
  const isCurrentlyUnderwater = currentDrawdownDays > 0;
  const longestDrawdownMonths = Number(
    (longestDrawdownDays / TRADING_DAYS_PER_MONTH).toFixed(1)
  );

  const calmarRatio = maxDrawdown > 1e-5 ? annualReturn / maxDrawdown : 0;

  let benchmarkTotalReturnPct: number | undefined;
  let benchmarkAnnualReturnPct: number | undefined;
  let alphaPct: number | undefined;

  if (benchUnitNav && benchUnitNav.length === n) {
    const benchTot = (benchUnitNav[n - 1] - benchUnitNav[0]) / benchUnitNav[0];
    const benchAnn =
      benchTot > -1 ? Math.pow(1 + benchTot, 1 / years) - 1 : -1;
    benchmarkTotalReturnPct = Number((benchTot * 100).toFixed(2));
    benchmarkAnnualReturnPct = Number((benchAnn * 100).toFixed(2));
    alphaPct = Number(((twrTotal - benchTot) * 100).toFixed(2));
  }

  const annualVolPct = Number((annualVol * 100).toFixed(2));

  return {
    metrics: {
      initialCapital,
      monthlyContribution,
      totalInvested: Number(totalInvested.toFixed(2)),
      totalGainDollars: Number(totalGainDollars.toFixed(2)),
      finalValue: Number(finalValue.toFixed(2)),
      totalReturnPct: Number((headlineReturn * 100).toFixed(2)),
      annualReturnPct: Number((annualReturn * 100).toFixed(2)),
      moneyWeightedReturnPct,
      inflationAdjusted,
      annualInflationPct: inflationAdjusted
        ? Number((ANNUAL_INFLATION_RATE * 100).toFixed(1))
        : 0,
      volatilityPct: annualVolPct,
      maxDrawdownPct: Number((maxDrawdown * 100).toFixed(2)),
      longestDrawdownDays,
      longestDrawdownMonths,
      isCurrentlyUnderwater,
      currentDrawdownDays,
      depletedDate,
      limitingSymbol,
      sharpeRatio: Number(sharpeRatio.toFixed(2)),
      sortinoRatio: Number(sortinoRatio.toFixed(2)),
      calmarRatio: Number(calmarRatio.toFixed(2)),
      beta,
      upCapturePct,
      downCapturePct,
      riskProfile: classifyRiskProfile(annualVolPct),
      bestDayPct: Number(
        ((Number.isFinite(bestDay) ? bestDay : 0) * 100).toFixed(2)
      ),
      worstDayPct: Number(
        ((Number.isFinite(worstDay) ? worstDay : 0) * 100).toFixed(2)
      ),
      winRatePct: Number(
        (dailyReturns.length > 0
          ? (positiveDays / dailyReturns.length) * 100
          : 0
        ).toFixed(1)
      ),
      rebalanceCount,
      benchmarkTotalReturnPct,
      benchmarkAnnualReturnPct,
      alphaPct,
      startDate: dates[0],
      endDate: dates[n - 1],
      tradingDays: n,
    },
    equityCurve,
  };
}

/** Downsample equity curve for silky-smooth chart rendering while keeping endpoints */
export function downsampleCurve(
  curve: EquityPoint[],
  maxPoints = 180
): EquityPoint[] {
  if (curve.length <= maxPoints) return curve;
  const step = (curve.length - 1) / (maxPoints - 1);
  const out: EquityPoint[] = [];
  for (let i = 0; i < maxPoints - 1; i++) {
    out.push(curve[Math.round(i * step)]);
  }
  out.push(curve[curve.length - 1]);
  return out;
}

/** Run primary weighted portfolio backtest (supports DCA, withdrawals, drift-band rebalancing, and real/inflation-adjusted returns) */
export function runPortfolioBacktest(
  holdings: Holding[],
  seriesMap: Record<string, PriceSeries>,
  initialCapital: number,
  rebalance: RebalanceFrequency = "quarterly",
  benchmarkSymbol = "SPY",
  monthlyContribution = 0,
  inflationAdjusted = false
): BacktestResult | null {
  const activeHoldings = holdings.filter(
    (h) => h.weight > 0 && seriesMap[h.symbol]
  );
  if (activeHoldings.length === 0) return null;

  const symbolsToAlign = activeHoldings.map((h) => h.symbol);
  const hasBenchmark = Boolean(seriesMap[benchmarkSymbol]);
  const allSymbols = hasBenchmark
    ? Array.from(new Set([...symbolsToAlign, benchmarkSymbol]))
    : symbolsToAlign;

  const aligned = alignPriceSeries(allSymbols, seriesMap);
  if (!aligned) return null;

  const { dates, pricesBySymbol } = aligned;
  const n = dates.length;
  const totalWeight = activeHoldings.reduce((acc, h) => acc + h.weight, 0);
  const normWeights = activeHoldings.map((h) => ({
    ...h,
    w: h.weight / totalWeight,
  }));

  const limitingSymbol = detectLimitingSymbol(symbolsToAlign, seriesMap);
  const rebalInterval = getRebalanceInterval(rebalance);
  const isDriftBand = rebalance === "threshold5";

  const shares: Record<string, number> = {};
  const navShares: Record<string, number> = {};
  for (const h of normWeights) {
    const p0 = pricesBySymbol[h.symbol][0];
    shares[h.symbol] = p0 > 0 ? (initialCapital * h.w) / p0 : 0;
    navShares[h.symbol] = p0 > 0 ? (100 * h.w) / p0 : 0;
  }

  let rebalanceCount = 0;
  let cumulativeInvested = initialCapital;
  let totalWithdrawn = 0;
  let depletedDate: string | undefined;
  const irrCashflows: Array<{ day: number; amount: number }> = [
    { day: 0, amount: -initialCapital },
  ];

  const nominalValues: number[] = new Array(n);
  const nominalInvested: number[] = new Array(n);
  const nominalUnitNav: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const inflFactor = inflationAdjusted
      ? Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
      : 1;

    // Apply monthly deposit (DCA > 0) or withdrawal (< 0) on 21-trading-day boundaries
    if (monthlyContribution !== 0 && i > 0 && i % TRADING_DAYS_PER_MONTH === 0) {
      const scaledFlow = monthlyContribution * inflFactor;
      if (scaledFlow > 0) {
        cumulativeInvested += scaledFlow;
        irrCashflows.push({ day: i, amount: -scaledFlow });
        for (const h of normWeights) {
          const pi = pricesBySymbol[h.symbol][i];
          if (pi > 0) shares[h.symbol] += (scaledFlow * h.w) / pi;
        }
      } else {
        // Withdrawal: sell proportionally from current holdings
        let preVal = 0;
        for (const h of normWeights) {
          preVal += shares[h.symbol] * pricesBySymbol[h.symbol][i];
        }
        const reqWithdraw = Math.abs(scaledFlow);
        if (preVal <= reqWithdraw) {
          if (preVal > 0) {
            totalWithdrawn += preVal;
            irrCashflows.push({ day: i, amount: preVal });
          }
          for (const h of normWeights) shares[h.symbol] = 0;
          if (!depletedDate) depletedDate = dates[i];
        } else {
          const keepRatio = (preVal - reqWithdraw) / preVal;
          for (const h of normWeights) {
            shares[h.symbol] *= keepRatio;
          }
          totalWithdrawn += reqWithdraw;
          irrCashflows.push({ day: i, amount: reqWithdraw });
        }
      }
    }

    let totalVal = 0;
    let navVal = 0;
    for (const h of normWeights) {
      const pi = pricesBySymbol[h.symbol][i];
      totalVal += shares[h.symbol] * pi;
      navVal += navShares[h.symbol] * pi;
    }

    nominalValues[i] = totalVal;
    nominalInvested[i] = cumulativeInvested;
    nominalUnitNav[i] = navVal;

    // Calendar or drift-band rebalancing
    let shouldRebalance = false;
    if (rebalInterval > 0 && i > 0 && i % rebalInterval === 0 && i < n - 1) {
      shouldRebalance = true;
    } else if (isDriftBand && i > 0 && i < n - 1 && navVal > 0) {
      for (const h of normWeights) {
        const curW = (navShares[h.symbol] * pricesBySymbol[h.symbol][i]) / navVal;
        if (Math.abs(curW - h.w) >= DRIFT_THRESHOLD) {
          shouldRebalance = true;
          break;
        }
      }
    }

    if (shouldRebalance) {
      for (const h of normWeights) {
        const pi = pricesBySymbol[h.symbol][i];
        shares[h.symbol] = pi > 0 && totalVal > 0 ? (totalVal * h.w) / pi : 0;
        navShares[h.symbol] = pi > 0 ? (navVal * h.w) / pi : 0;
      }
      rebalanceCount++;
    }
  }

  // Benchmark series with identical cashflows
  let nominalBenchValues: number[] | undefined;
  let nominalBenchUnitNav: number[] | undefined;
  if (hasBenchmark && pricesBySymbol[benchmarkSymbol]) {
    const bp = pricesBySymbol[benchmarkSymbol];
    let bShares = bp[0] > 0 ? initialCapital / bp[0] : 0;
    const bNavShares = bp[0] > 0 ? 100 / bp[0] : 0;
    nominalBenchValues = new Array(n);
    nominalBenchUnitNav = new Array(n);

    for (let i = 0; i < n; i++) {
      const inflFactor = inflationAdjusted
        ? Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
        : 1;
      if (
        monthlyContribution !== 0 &&
        i > 0 &&
        i % TRADING_DAYS_PER_MONTH === 0 &&
        bp[i] > 0
      ) {
        const scaledFlow = monthlyContribution * inflFactor;
        if (scaledFlow > 0) {
          bShares += scaledFlow / bp[i];
        } else {
          const bVal = bShares * bp[i];
          const req = Math.abs(scaledFlow);
          bShares = bVal <= req ? 0 : (bVal - req) / bp[i];
        }
      }
      nominalBenchValues[i] = bShares * bp[i];
      nominalBenchUnitNav[i] = bNavShares * bp[i];
    }
  }

  // Apply inflation deflation if "Real" mode is active
  const values = nominalValues.map((v, i) =>
    inflationAdjusted
      ? v / Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
      : v
  );
  const investedSeries = nominalInvested.map((v, i) =>
    inflationAdjusted
      ? v / Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
      : v
  );
  const unitNav = nominalUnitNav.map((v, i) =>
    inflationAdjusted
      ? v / Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
      : v
  );
  const benchmarkValues = nominalBenchValues?.map((v, i) =>
    inflationAdjusted
      ? v / Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
      : v
  );
  const benchUnitNav = nominalBenchUnitNav?.map((v, i) =>
    inflationAdjusted
      ? v / Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
      : v
  );

  // Real IRR when inflationAdjusted, nominal IRR otherwise
  let moneyWeightedReturnPct: number | undefined;
  if (monthlyContribution !== 0 && !depletedDate) {
    const rawIrr = computeMoneyWeightedReturnPct(
      irrCashflows,
      nominalValues[n - 1],
      n - 1
    );
    if (rawIrr !== undefined) {
      moneyWeightedReturnPct = inflationAdjusted
        ? Number(
            (
              (((1 + rawIrr / 100) / (1 + ANNUAL_INFLATION_RATE)) - 1) *
              100
            ).toFixed(2)
          )
        : rawIrr;
    }
  }

  const endDeflator = inflationAdjusted
    ? Math.pow(1 + ANNUAL_INFLATION_RATE, (n - 1) / TRADING_DAYS_PER_YEAR)
    : 1;

  const { metrics, equityCurve } = computeMetricsFromSeries(
    dates,
    values,
    investedSeries,
    unitNav,
    initialCapital,
    monthlyContribution,
    rebalanceCount,
    {
      benchmarkValues,
      benchUnitNav,
      inflationAdjusted,
      moneyWeightedReturnPct,
      depletedDate,
      limitingSymbol,
      totalWithdrawn: totalWithdrawn / endDeflator,
    }
  );

  // Per-asset breakdown
  const years = Math.max(
    (n - 1) / TRADING_DAYS_PER_YEAR,
    1 / TRADING_DAYS_PER_YEAR
  );
  const assetBreakdown: AssetBreakdown[] = normWeights.map((h) => {
    const rawP = pricesBySymbol[h.symbol];
    const p = inflationAdjusted
      ? rawP.map(
          (val, i) =>
            val / Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
        )
      : rawP;
    const totRet = p[0] > 0 ? (p[n - 1] - p[0]) / p[0] : 0;
    const annRet = totRet > -1 ? Math.pow(1 + totRet, 1 / years) - 1 : -1;

    const rets: number[] = [];
    let peak = p[0];
    let maxDD = 0;
    for (let i = 1; i < n; i++) {
      rets.push((p[i] - p[i - 1]) / p[i - 1]);
      if (p[i] > peak) peak = p[i];
      const dd = peak > 0 ? (peak - p[i]) / peak : 0;
      if (dd > maxDD) maxDD = dd;
    }
    const mean = rets.reduce((a, b) => a + b, 0) / Math.max(1, rets.length);
    const vari =
      rets.length > 1
        ? rets.reduce((a, r) => a + (r - mean) ** 2, 0) / (rets.length - 1)
        : 0;
    const vol = Math.sqrt(vari) * Math.sqrt(TRADING_DAYS_PER_YEAR);

    const sparkline: number[] = [];
    const sparkPoints = 28;
    if (n <= sparkPoints) {
      for (let i = 0; i < n; i++) sparkline.push(p[i]);
    } else {
      const step = (n - 1) / (sparkPoints - 1);
      for (let i = 0; i < sparkPoints; i++) {
        sparkline.push(p[Math.round(i * step)]);
      }
    }

    return {
      symbol: h.symbol,
      name: seriesMap[h.symbol]?.name || h.name,
      category: getSymbolCategory(h.symbol),
      color: h.color,
      weightPct: Number((h.w * 100).toFixed(1)),
      totalReturnPct: Number((totRet * 100).toFixed(2)),
      annualReturnPct: Number((annRet * 100).toFixed(2)),
      volatilityPct: Number((vol * 100).toFixed(2)),
      maxDrawdownPct: Number((maxDD * 100).toFixed(2)),
      contributionPct: Number((h.w * totRet * 100).toFixed(2)),
      sparkline,
    };
  });

  const calendarReturns = computeCalendarReturns(dates, unitNav, benchUnitNav);
  const assetClassMix = computeAssetClassMix(normWeights);
  const stressTests = computeStressTests(dates, unitNav, benchUnitNav);
  const rollingReturns = computeRollingReturns(dates, unitNav, benchUnitNav);

  return {
    name: "Custom Portfolio",
    metrics,
    equityCurve: downsampleCurve(equityCurve, 180),
    assetBreakdown,
    calendarReturns,
    assetClassMix,
    stressTests,
    rollingReturns,
  };
}

/** Run momentum (20/50 MA crossover) across the portfolio assets */
function runMomentumValues(
  symbols: string[],
  pricesBySymbol: Record<string, number[]>,
  initialCapital: number,
  shortWindow = 20,
  longWindow = 50
): number[] {
  const n = pricesBySymbol[symbols[0]].length;
  const slotCapital = initialCapital / symbols.length;
  const cashBySymbol: Record<string, number> = {};
  const sharesBySymbol: Record<string, number> = {};

  for (const s of symbols) {
    cashBySymbol[s] = slotCapital;
    sharesBySymbol[s] = 0;
  }

  const values: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    let total = 0;
    for (const s of symbols) {
      const p = pricesBySymbol[s];
      if (i >= longWindow) {
        let shortSum = 0;
        for (let k = i - shortWindow; k < i; k++) shortSum += p[k];
        let longSum = 0;
        for (let k = i - longWindow; k < i; k++) longSum += p[k];

        const shortMA = shortSum / shortWindow;
        const longMA = longSum / longWindow;

        if (shortMA > longMA && sharesBySymbol[s] === 0 && cashBySymbol[s] > 0) {
          sharesBySymbol[s] = cashBySymbol[s] / p[i];
          cashBySymbol[s] = 0;
        } else if (shortMA < longMA && sharesBySymbol[s] > 0) {
          cashBySymbol[s] = sharesBySymbol[s] * p[i];
          sharesBySymbol[s] = 0;
        }
      }
      total += cashBySymbol[s] + sharesBySymbol[s] * p[i];
    }
    values[i] = total;
  }

  return values;
}

/** Run RSI Mean Reversion (buy < 35, sell > 70) across the portfolio assets */
function runRsiValues(
  symbols: string[],
  pricesBySymbol: Record<string, number[]>,
  initialCapital: number,
  period = 14
): number[] {
  const n = pricesBySymbol[symbols[0]].length;
  const slotCapital = initialCapital / symbols.length;
  const cashBySymbol: Record<string, number> = {};
  const sharesBySymbol: Record<string, number> = {};
  const avgGain: Record<string, number> = {};
  const avgLoss: Record<string, number> = {};

  for (const s of symbols) {
    cashBySymbol[s] = slotCapital;
    sharesBySymbol[s] = 0;
    avgGain[s] = 0;
    avgLoss[s] = 0;
  }

  const values: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    let total = 0;
    for (const s of symbols) {
      const p = pricesBySymbol[s];
      if (i > 0) {
        const delta = p[i] - p[i - 1];
        const gain = delta > 0 ? delta : 0;
        const loss = delta < 0 ? -delta : 0;

        if (i <= period) {
          avgGain[s] += gain / period;
          avgLoss[s] += loss / period;
        } else {
          avgGain[s] = (avgGain[s] * (period - 1) + gain) / period;
          avgLoss[s] = (avgLoss[s] * (period - 1) + loss) / period;
        }

        if (i >= period) {
          const rs = avgLoss[s] === 0 ? 100 : avgGain[s] / avgLoss[s];
          const rsi = 100 - 100 / (1 + rs);
          if (rsi < 35 && sharesBySymbol[s] === 0 && cashBySymbol[s] > 0) {
            sharesBySymbol[s] = cashBySymbol[s] / p[i];
            cashBySymbol[s] = 0;
          } else if (rsi > 70 && sharesBySymbol[s] > 0) {
            cashBySymbol[s] = sharesBySymbol[s] * p[i];
            sharesBySymbol[s] = 0;
          }
        }
      }
      total += cashBySymbol[s] + sharesBySymbol[s] * p[i];
    }
    values[i] = total;
  }

  return values;
}

/** Compare your custom weights against key strategy variants on the exact same date window */
export function runStrategyComparison(
  holdings: Holding[],
  seriesMap: Record<string, PriceSeries>,
  initialCapital: number,
  benchmarkSymbol = "SPY",
  inflationAdjusted = false
): StrategyComparisonItem[] {
  const activeHoldings = holdings.filter(
    (h) => h.weight > 0 && seriesMap[h.symbol]
  );
  if (activeHoldings.length === 0) return [];

  const symbols = activeHoldings.map((h) => h.symbol);
  const hasBenchmark = Boolean(seriesMap[benchmarkSymbol]);
  const allSymbols = hasBenchmark
    ? Array.from(new Set([...symbols, benchmarkSymbol]))
    : symbols;

  const aligned = alignPriceSeries(allSymbols, seriesMap);
  if (!aligned) return [];

  const { dates, pricesBySymbol } = aligned;
  const flatInvested = new Array(dates.length).fill(initialCapital);
  const items: StrategyComparisonItem[] = [];

  const customRebal = runPortfolioBacktest(
    activeHoldings,
    seriesMap,
    initialCapital,
    "quarterly",
    benchmarkSymbol,
    0,
    inflationAdjusted
  );
  if (customRebal) {
    items.push({
      id: "custom-rebalanced",
      name: "Your Portfolio (Quarterly)",
      description: "Target weights restored every quarter",
      color: "#2563eb",
      metrics: customRebal.metrics,
      equityCurve: customRebal.equityCurve,
    });
  }

  const customDrift = runPortfolioBacktest(
    activeHoldings,
    seriesMap,
    initialCapital,
    "threshold5",
    benchmarkSymbol,
    0,
    inflationAdjusted
  );
  if (customDrift) {
    items.push({
      id: "custom-drift5",
      name: "Your Portfolio (±5% Drift)",
      description: "Rebalances only when any asset drifts ±5% from target",
      color: "#7c3aed",
      metrics: customDrift.metrics,
      equityCurve: customDrift.equityCurve,
    });
  }

  const customHold = runPortfolioBacktest(
    activeHoldings,
    seriesMap,
    initialCapital,
    "never",
    benchmarkSymbol,
    0,
    inflationAdjusted
  );
  if (customHold) {
    items.push({
      id: "custom-buy-hold",
      name: "Your Portfolio (Buy & Hold)",
      description: "Initial weights held with no rebalancing",
      color: "#0d9488",
      metrics: customHold.metrics,
      equityCurve: customHold.equityCurve,
    });
  }

  if (activeHoldings.length > 1) {
    const eqHoldings = activeHoldings.map((h) => ({
      ...h,
      weight: 100 / activeHoldings.length,
    }));
    const eqRes = runPortfolioBacktest(
      eqHoldings,
      seriesMap,
      initialCapital,
      "quarterly",
      benchmarkSymbol,
      0,
      inflationAdjusted
    );
    if (eqRes) {
      items.push({
        id: "equal-weight",
        name: "Equal Weight",
        description: `${(100 / activeHoldings.length).toFixed(1)}% in each asset, quarterly rebalanced`,
        color: "#0891b2",
        metrics: eqRes.metrics,
        equityCurve: eqRes.equityCurve,
      });
    }
  }

  const deflate = (arr: number[]) =>
    inflationAdjusted
      ? arr.map(
          (v, i) =>
            v / Math.pow(1 + ANNUAL_INFLATION_RATE, i / TRADING_DAYS_PER_YEAR)
        )
      : arr;

  if (dates.length > 55) {
    const momVals = deflate(
      runMomentumValues(symbols, pricesBySymbol, initialCapital, 20, 50)
    );
    const { metrics, equityCurve } = computeMetricsFromSeries(
      dates,
      momVals,
      flatInvested,
      momVals,
      initialCapital,
      0,
      0,
      { inflationAdjusted }
    );
    items.push({
      id: "momentum",
      name: "Momentum (20/50 MA)",
      description: "Holds assets when 20-day average > 50-day average",
      color: "#d97706",
      metrics,
      equityCurve: downsampleCurve(equityCurve, 180),
    });
  }

  if (dates.length > 25) {
    const rsiVals = deflate(
      runRsiValues(symbols, pricesBySymbol, initialCapital, 14)
    );
    const { metrics, equityCurve } = computeMetricsFromSeries(
      dates,
      rsiVals,
      flatInvested,
      rsiVals,
      initialCapital,
      0,
      0,
      { inflationAdjusted }
    );
    items.push({
      id: "rsi",
      name: "RSI Mean Reversion",
      description: "Buys oversold dips (RSI < 35), exits overbought (RSI > 70)",
      color: "#e11d48",
      metrics,
      equityCurve: downsampleCurve(equityCurve, 180),
    });
  }

  if (hasBenchmark && pricesBySymbol[benchmarkSymbol]) {
    const bp = pricesBySymbol[benchmarkSymbol];
    const bShares = initialCapital / bp[0];
    const benchVals = deflate(bp.map((p) => p * bShares));
    const { metrics, equityCurve } = computeMetricsFromSeries(
      dates,
      benchVals,
      flatInvested,
      benchVals,
      initialCapital,
      0,
      0,
      { inflationAdjusted }
    );
    items.push({
      id: "spy-benchmark",
      name: `${benchmarkSymbol} Benchmark`,
      description: "Selected market benchmark",
      color: "#71717a",
      metrics,
      equityCurve: downsampleCurve(equityCurve, 180),
    });
  }

  return items;
}

/** Compare multiple distinct portfolios head-to-head on identical aligned dates */
export function runPortfolioComparison(
  portfolios: Array<{
    id: string;
    name: string;
    description: string;
    color: string;
    holdings: Array<{ symbol: string; weight: number }>;
  }>,
  seriesMap: Record<string, PriceSeries>,
  initialCapital: number,
  rebalance: RebalanceFrequency = "quarterly",
  monthlyContribution = 0,
  inflationAdjusted = false
): StrategyComparisonItem[] {
  const validPortfolios = portfolios.filter((p) =>
    p.holdings.some((h) => h.weight > 0 && Boolean(seriesMap[h.symbol]))
  );
  if (validPortfolios.length === 0) return [];

  // Align ALL symbols across all compared portfolios to the exact same common dates
  const unionSymbols = Array.from(
    new Set(
      validPortfolios.flatMap((p) =>
        p.holdings.filter((h) => h.weight > 0).map((h) => h.symbol)
      )
    )
  ).filter((sym) => Boolean(seriesMap[sym]));

  const aligned = alignPriceSeries(unionSymbols, seriesMap);
  if (!aligned) return [];

  // Build trimmed seriesMap restricted to common dates so every portfolio runs identically
  const trimmedSeriesMap: Record<string, PriceSeries> = {};
  for (const sym of unionSymbols) {
    trimmedSeriesMap[sym] = {
      ...seriesMap[sym],
      dates: aligned.dates,
      prices: aligned.pricesBySymbol[sym],
    };
  }

  const items: StrategyComparisonItem[] = [];
  for (const p of validPortfolios) {
    const normalizedHoldings: Holding[] = p.holdings
      .filter((h) => h.weight > 0 && Boolean(trimmedSeriesMap[h.symbol]))
      .map((h) => ({
        symbol: h.symbol,
        name: trimmedSeriesMap[h.symbol].name,
        weight: h.weight,
        color: p.color,
      }));
    if (normalizedHoldings.length === 0) continue;

    const res = runPortfolioBacktest(
      normalizedHoldings,
      trimmedSeriesMap,
      initialCapital,
      rebalance,
      "",
      monthlyContribution,
      inflationAdjusted
    );
    if (res) {
      items.push({
        id: p.id,
        name: p.name,
        description: p.description,
        color: p.color,
        metrics: res.metrics,
        equityCurve: res.equityCurve,
      });
    }
  }

  return items;
}
