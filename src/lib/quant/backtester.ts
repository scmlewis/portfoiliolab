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
  StrategyComparisonItem,
} from "./types";

const TRADING_DAYS_PER_YEAR = 252;
const TRADING_DAYS_PER_MONTH = 21;
const RISK_FREE_RATE = 0.04; // 4% annual risk-free benchmark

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

/** Compute calendar-year & monthly return heatmap rows from time-weighted unit NAV */
function computeCalendarReturns(
  dates: string[],
  unitNav: number[],
  benchUnitNav?: number[]
): MonthlyReturnRow[] {
  const n = dates.length;
  if (n < 2) return [];

  // Track month-end NAVs by "YYYY-MM"
  const monthOrder: string[] = [];
  const monthEndNav = new Map<string, number>();
  const monthStartNav = new Map<string, number>();
  const benchMonthEndNav = new Map<string, number>();
  const benchMonthStartNav = new Map<string, number>();

  for (let i = 0; i < n; i++) {
    const ym = dates[i].slice(0, 7);
    if (!monthStartNav.has(ym)) {
      monthOrder.push(ym);
      // Use prior day's NAV as start of this month if available, else first day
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

  // Compute exact annual compounded returns per year
  const years = Array.from(byYear.keys()).sort((a, b) => b - a); // newest first
  for (const year of years) {
    const row = byYear.get(year)!;
    const yearMonths = monthOrder.filter((ym) => Number(ym.slice(0, 4)) === year);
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

function computeAssetClassMix(
  normWeights: Array<Holding & { w: number }>
): AssetClassExposure[] {
  const buckets: Record<string, { weight: number; color: string }> = {
    "US Equities": { weight: 0, color: "#2563eb" },
    "International": { weight: 0, color: "#4f46e5" },
    "Fixed Income": { weight: 0, color: "#0d9488" },
    "Commodities": { weight: 0, color: "#d97706" },
    "Crypto": { weight: 0, color: "#7c3aed" },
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
  benchmarkValues?: number[],
  benchUnitNav?: number[]
): { metrics: BacktestMetrics; equityCurve: EquityPoint[] } {
  const n = values.length;
  const finalValue = values[n - 1] ?? initialCapital;
  const totalInvested = investedSeries[n - 1] ?? initialCapital;
  const totalGainDollars = finalValue - totalInvested;

  // Time-weighted return (from unit NAV) so CAGR, Sharpe, Beta, Capture aren't distorted by DCA cashflows
  const twrTotal = unitNav[0] > 0 ? (unitNav[n - 1] - unitNav[0]) / unitNav[0] : 0;
  const years = Math.max((n - 1) / TRADING_DAYS_PER_YEAR, 1 / TRADING_DAYS_PER_YEAR);
  const annualReturn = twrTotal > -1 ? Math.pow(1 + twrTotal, 1 / years) - 1 : -1;

  // Money-weighted headline return when DCA is active, or exact total return when DCA = 0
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
    const r = unitNav[i - 1] > 0 ? (unitNav[i] - unitNav[i - 1]) / unitNav[i - 1] : 0;
    dailyReturns.push(r);
    if (r > bestDay) bestDay = r;
    if (r < worstDay) worstDay = r;
    if (r > 0) positiveDays++;

    if (benchUnitNav && benchUnitNav[i - 1] > 0) {
      benchDailyReturns.push((benchUnitNav[i] - benchUnitNav[i - 1]) / benchUnitNav[i - 1]);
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

  // Downside deviation for Sortino
  const dailyRf = RISK_FREE_RATE / TRADING_DAYS_PER_YEAR;
  const downsideSq = dailyReturns.reduce((acc, r) => {
    const diff = Math.min(0, r - dailyRf);
    return acc + diff * diff;
  }, 0);
  const downsideStd =
    dailyReturns.length > 1
      ? Math.sqrt(downsideSq / (dailyReturns.length - 1)) *
        Math.sqrt(TRADING_DAYS_PER_YEAR)
      : 0;

  const sharpeRatio = annualVol > 0 ? (annualReturn - RISK_FREE_RATE) / annualVol : 0;
  const sortinoRatio =
    downsideStd > 0 ? (annualReturn - RISK_FREE_RATE) / downsideStd : 0;

  // Beta & Up/Down Capture vs benchmark
  let beta: number | undefined;
  let upCapturePct: number | undefined;
  let downCapturePct: number | undefined;

  if (benchDailyReturns.length === dailyReturns.length && dailyReturns.length > 10) {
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

  // Equity curve & time-weighted drawdown
  let peakNav = unitNav[0] || 1;
  let maxDrawdown = 0;
  let benchPeakNav = benchUnitNav?.[0] || 1;

  const equityCurve: EquityPoint[] = [];
  for (let i = 0; i < n; i++) {
    const nav = unitNav[i];
    if (nav > peakNav) peakNav = nav;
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

  const calmarRatio = maxDrawdown > 1e-5 ? annualReturn / maxDrawdown : 0;

  let benchmarkTotalReturnPct: number | undefined;
  let benchmarkAnnualReturnPct: number | undefined;
  let alphaPct: number | undefined;

  if (benchUnitNav && benchUnitNav.length === n) {
    const benchTot = (benchUnitNav[n - 1] - benchUnitNav[0]) / benchUnitNav[0];
    const benchAnn = benchTot > -1 ? Math.pow(1 + benchTot, 1 / years) - 1 : -1;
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
      volatilityPct: annualVolPct,
      maxDrawdownPct: Number((maxDrawdown * 100).toFixed(2)),
      sharpeRatio: Number(sharpeRatio.toFixed(2)),
      sortinoRatio: Number(sortinoRatio.toFixed(2)),
      calmarRatio: Number(calmarRatio.toFixed(2)),
      beta,
      upCapturePct,
      downCapturePct,
      riskProfile: classifyRiskProfile(annualVolPct),
      bestDayPct: Number(((Number.isFinite(bestDay) ? bestDay : 0) * 100).toFixed(2)),
      worstDayPct: Number(((Number.isFinite(worstDay) ? worstDay : 0) * 100).toFixed(2)),
      winRatePct: Number(
        (dailyReturns.length > 0 ? (positiveDays / dailyReturns.length) * 100 : 0).toFixed(1)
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
export function downsampleCurve(curve: EquityPoint[], maxPoints = 180): EquityPoint[] {
  if (curve.length <= maxPoints) return curve;
  const step = (curve.length - 1) / (maxPoints - 1);
  const out: EquityPoint[] = [];
  for (let i = 0; i < maxPoints - 1; i++) {
    out.push(curve[Math.round(i * step)]);
  }
  out.push(curve[curve.length - 1]);
  return out;
}

/** Run primary weighted portfolio backtest (with optional monthly DCA contributions) */
export function runPortfolioBacktest(
  holdings: Holding[],
  seriesMap: Record<string, PriceSeries>,
  initialCapital: number,
  rebalance: RebalanceFrequency = "quarterly",
  benchmarkSymbol = "SPY",
  monthlyContribution = 0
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

  const dca = Math.max(0, monthlyContribution);
  const rebalInterval = getRebalanceInterval(rebalance);

  // Track both actual dollar portfolio (with DCA) and time-weighted unit NAV (starts at 100)
  const shares: Record<string, number> = {};
  const navShares: Record<string, number> = {};
  for (const h of normWeights) {
    const p0 = pricesBySymbol[h.symbol][0];
    shares[h.symbol] = p0 > 0 ? (initialCapital * h.w) / p0 : 0;
    navShares[h.symbol] = p0 > 0 ? (100 * h.w) / p0 : 0;
  }

  let rebalanceCount = 0;
  let cumulativeInvested = initialCapital;
  const values: number[] = new Array(n);
  const investedSeries: number[] = new Array(n);
  const unitNav: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    // Inject monthly DCA deposit before valuation on each 21-day boundary
    if (dca > 0 && i > 0 && i % TRADING_DAYS_PER_MONTH === 0) {
      cumulativeInvested += dca;
      for (const h of normWeights) {
        const pi = pricesBySymbol[h.symbol][i];
        if (pi > 0) shares[h.symbol] += (dca * h.w) / pi;
      }
    }

    let totalVal = 0;
    let navVal = 0;
    for (const h of normWeights) {
      const pi = pricesBySymbol[h.symbol][i];
      totalVal += shares[h.symbol] * pi;
      navVal += navShares[h.symbol] * pi;
    }

    values[i] = totalVal;
    investedSeries[i] = cumulativeInvested;
    unitNav[i] = navVal;

    if (rebalInterval > 0 && i > 0 && i % rebalInterval === 0 && i < n - 1) {
      for (const h of normWeights) {
        const pi = pricesBySymbol[h.symbol][i];
        shares[h.symbol] = pi > 0 ? (totalVal * h.w) / pi : 0;
        navShares[h.symbol] = pi > 0 ? (navVal * h.w) / pi : 0;
      }
      rebalanceCount++;
    }
  }

  // Benchmark values (also gets exact same DCA deposits for apples-to-apples dollar comparison)
  let benchmarkValues: number[] | undefined;
  let benchUnitNav: number[] | undefined;
  if (hasBenchmark && pricesBySymbol[benchmarkSymbol]) {
    const bp = pricesBySymbol[benchmarkSymbol];
    let bShares = bp[0] > 0 ? initialCapital / bp[0] : 0;
    const bNavShares = bp[0] > 0 ? 100 / bp[0] : 0;
    benchmarkValues = new Array(n);
    benchUnitNav = new Array(n);

    for (let i = 0; i < n; i++) {
      if (dca > 0 && i > 0 && i % TRADING_DAYS_PER_MONTH === 0 && bp[i] > 0) {
        bShares += dca / bp[i];
      }
      benchmarkValues[i] = bShares * bp[i];
      benchUnitNav[i] = bNavShares * bp[i];
    }
  }

  const { metrics, equityCurve } = computeMetricsFromSeries(
    dates,
    values,
    investedSeries,
    unitNav,
    initialCapital,
    dca,
    rebalanceCount,
    benchmarkValues,
    benchUnitNav
  );

  // Per-asset breakdown
  const years = Math.max((n - 1) / TRADING_DAYS_PER_YEAR, 1 / TRADING_DAYS_PER_YEAR);
  const assetBreakdown: AssetBreakdown[] = normWeights.map((h) => {
    const p = pricesBySymbol[h.symbol];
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

  return {
    name: "Custom Portfolio",
    metrics,
    equityCurve: downsampleCurve(equityCurve, 180),
    assetBreakdown,
    calendarReturns,
    assetClassMix,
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
  benchmarkSymbol = "SPY"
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
    0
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

  const customHold = runPortfolioBacktest(
    activeHoldings,
    seriesMap,
    initialCapital,
    "never",
    benchmarkSymbol,
    0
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
      0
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

  if (dates.length > 55) {
    const momVals = runMomentumValues(symbols, pricesBySymbol, initialCapital, 20, 50);
    const { metrics, equityCurve } = computeMetricsFromSeries(
      dates,
      momVals,
      flatInvested,
      momVals,
      initialCapital,
      0,
      0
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
    const rsiVals = runRsiValues(symbols, pricesBySymbol, initialCapital, 14);
    const { metrics, equityCurve } = computeMetricsFromSeries(
      dates,
      rsiVals,
      flatInvested,
      rsiVals,
      initialCapital,
      0,
      0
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
    const benchVals = bp.map((p) => p * bShares);
    const { metrics, equityCurve } = computeMetricsFromSeries(
      dates,
      benchVals,
      flatInvested,
      benchVals,
      initialCapital,
      0,
      0
    );
    items.push({
      id: "spy-benchmark",
      name: "S&P 500 (SPY)",
      description: "US large-cap market benchmark",
      color: "#71717a",
      metrics,
      equityCurve: downsampleCurve(equityCurve, 180),
    });
  }

  return items;
}
