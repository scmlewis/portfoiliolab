export type TimeRange = "6mo" | "1y" | "3y" | "5y" | "10y" | "max";

export type RebalanceFrequency =
  | "never"
  | "monthly"
  | "quarterly"
  | "annually"
  | "threshold5";

export interface Holding {
  symbol: string;
  name: string;
  weight: number; // 0 to 100 (percentage)
  color: string;
}

export interface PriceSeries {
  symbol: string;
  name: string;
  dates: string[];
  prices: number[];
  currency?: string;
  isSimulated?: boolean;
}

export interface EquityPoint {
  date: string;
  value: number;
  invested: number;
  returnPct: number;
  drawdownPct: number;
  benchmarkValue?: number;
  benchmarkReturnPct?: number;
  benchmarkDrawdownPct?: number;
}

export interface AssetBreakdown {
  symbol: string;
  name: string;
  category: string;
  color: string;
  weightPct: number;
  totalReturnPct: number;
  annualReturnPct: number;
  volatilityPct: number;
  maxDrawdownPct: number;
  contributionPct: number;
  sparkline: number[];
}

export interface MonthlyReturnRow {
  year: number;
  months: Array<number | null>; // 12 entries (Jan..Dec), percentage or null
  annualPct: number;
  benchmarkAnnualPct?: number;
}

export interface AssetClassExposure {
  label: string;
  weightPct: number;
  color: string;
}

export interface StressTestScenario {
  id: string;
  name: string;
  period: string;
  startDate: string;
  endDate: string;
  portfolioReturnPct: number;
  portfolioMaxDrawdownPct: number;
  benchmarkReturnPct?: number;
}

export interface RollingReturnPoint {
  date: string;
  portfolioCagrPct: number;
  benchmarkCagrPct?: number;
}

export interface RollingReturnWindow {
  windowYears: 1 | 3 | 5;
  label: string;
  minPct: number;
  medianPct: number;
  maxPct: number;
  positivePct: number;
  benchmarkMedianPct?: number;
  points: RollingReturnPoint[];
}

export interface BacktestMetrics {
  initialCapital: number;
  monthlyContribution: number; // positive = DCA deposit, negative = monthly withdrawal
  totalInvested: number;
  totalGainDollars: number;
  finalValue: number;
  totalReturnPct: number;
  annualReturnPct: number;
  moneyWeightedReturnPct?: number;
  inflationAdjusted: boolean;
  annualInflationPct: number;
  volatilityPct: number;
  maxDrawdownPct: number;
  longestDrawdownDays: number;
  longestDrawdownMonths: number;
  isCurrentlyUnderwater: boolean;
  currentDrawdownDays: number;
  depletedDate?: string;
  limitingSymbol?: string;
  sharpeRatio: number;
  sortinoRatio: number;
  calmarRatio: number;
  beta?: number;
  upCapturePct?: number;
  downCapturePct?: number;
  riskProfile: "Conservative" | "Moderate" | "Growth" | "Aggressive";
  bestDayPct: number;
  worstDayPct: number;
  winRatePct: number;
  rebalanceCount: number;
  benchmarkTotalReturnPct?: number;
  benchmarkAnnualReturnPct?: number;
  alphaPct?: number;
  startDate: string;
  endDate: string;
  tradingDays: number;
}

export interface BacktestResult {
  name: string;
  metrics: BacktestMetrics;
  equityCurve: EquityPoint[];
  assetBreakdown: AssetBreakdown[];
  calendarReturns: MonthlyReturnRow[];
  assetClassMix: AssetClassExposure[];
  stressTests: StressTestScenario[];
  rollingReturns: RollingReturnWindow[];
}

export interface StrategyComparisonItem {
  id: string;
  name: string;
  description: string;
  color: string;
  metrics: BacktestMetrics;
  equityCurve: EquityPoint[];
}

export interface OptimizationPortfolio {
  weights: Record<string, number>; // 0..100 percentages
  expectedReturnPct: number;
  volatilityPct: number;
  sharpeRatio: number;
}

export interface FrontierPoint {
  volatilityPct: number;
  returnPct: number;
  sharpeRatio: number;
  weights: Record<string, number>;
}

export interface OptimizationResult {
  maxSharpe: OptimizationPortfolio;
  minVariance: OptimizationPortfolio;
  current: OptimizationPortfolio;
  frontier: FrontierPoint[];
  assets: Array<{
    symbol: string;
    name: string;
    color: string;
    returnPct: number;
    volatilityPct: number;
  }>;
  correlationMatrix: {
    symbols: string[];
    values: number[][];
  };
}

export interface MonteCarloPathPoint {
  day: number;
  label: string;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export interface MonteCarloResult {
  numSimulations: number;
  horizonYears: number;
  initialCapital: number;
  monthlyCashflow: number;
  inflationAdjusted: boolean;
  paths: MonteCarloPathPoint[];
  finalValues: number[];
  stats: {
    medianFinalValue: number;
    meanFinalValue: number;
    p10FinalValue: number;
    p90FinalValue: number;
    var95Value: number;
    cvar95Value: number;
    probabilityOfGainPct: number;
    survivalRatePct: number;
    medianReturnPct: number;
  };
}

export interface PortfolioPreset {
  id: string;
  name: string;
  tagline: string;
  rebalance: RebalanceFrequency;
  holdings: Array<{ symbol: string; weight: number }>;
}

export interface SavedPortfolio {
  id: string;
  name: string;
  savedAt: string;
  initialCapital: number;
  monthlyContribution?: number;
  inflationAdjusted?: boolean;
  range: TimeRange;
  rebalance: RebalanceFrequency;
  holdings: Holding[];
}
