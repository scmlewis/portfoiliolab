import { alignPriceSeries } from "./backtester";
import {
  FrontierPoint,
  Holding,
  OptimizationPortfolio,
  OptimizationResult,
  PriceSeries,
} from "./types";

const TRADING_DAYS = 252;
const RISK_FREE = 0.04;

function portfolioStats(
  weights: number[],
  means: number[],
  cov: number[][]
): { ret: number; vol: number; sharpe: number } {
  const n = weights.length;
  let ret = 0;
  for (let i = 0; i < n; i++) ret += weights[i] * means[i];

  let variance = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      variance += weights[i] * weights[j] * cov[i][j];
    }
  }
  const vol = Math.sqrt(Math.max(0, variance));
  const sharpe = vol > 1e-8 ? (ret - RISK_FREE) / vol : 0;
  return { ret, vol, sharpe };
}

/** Project a vector onto the probability simplex {w >= 0, sum(w) = 1} */
function projectSimplex(v: number[]): number[] {
  const n = v.length;
  const u = [...v].sort((a, b) => b - a);
  let cssv = 0;
  let rho = -1;
  for (let i = 0; i < n; i++) {
    cssv += u[i];
    const t = (cssv - 1) / (i + 1);
    if (u[i] - t > 0) rho = i;
  }
  const theta =
    (u.slice(0, rho + 1).reduce((a, b) => a + b, 0) - 1) / (rho + 1);
  return v.map((x) => Math.max(0, x - theta));
}

/** Minimize f(w) = 0.5 * w^T Cov w - lambda * mean^T w over the simplex using projected gradient descent */
function solveRiskAversion(
  means: number[],
  cov: number[][],
  lambda: number,
  iters = 450
): number[] {
  const n = means.length;
  let w = new Array(n).fill(1 / n);

  // Estimate Lipschitz constant (max row sum of cov)
  let maxRow = 1e-4;
  for (let i = 0; i < n; i++) {
    let rowSum = 0;
    for (let j = 0; j < n; j++) rowSum += Math.abs(cov[i][j]);
    if (rowSum > maxRow) maxRow = rowSum;
  }
  const step = 1 / (maxRow * 1.5 + 1e-6);

  for (let iter = 0; iter < iters; iter++) {
    const grad = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let cw = 0;
      for (let j = 0; j < n; j++) cw += cov[i][j] * w[j];
      grad[i] = cw - lambda * means[i];
    }
    const next = w.map((wi, i) => wi - step * grad[i]);
    w = projectSimplex(next);
  }
  return w;
}

function toWeightsRecord(symbols: string[], w: number[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < symbols.length; i++) {
    out[symbols[i]] = Number((w[i] * 100).toFixed(1));
  }
  return out;
}

export function runPortfolioOptimization(
  holdings: Holding[],
  seriesMap: Record<string, PriceSeries>
): OptimizationResult | null {
  const validHoldings = holdings.filter((h) => seriesMap[h.symbol]);
  if (validHoldings.length < 2) return null;

  const symbols = validHoldings.map((h) => h.symbol);
  const aligned = alignPriceSeries(symbols, seriesMap);
  if (!aligned || aligned.dates.length < 20) return null;

  const { pricesBySymbol } = aligned;
  const nAssets = symbols.length;
  const nDays = aligned.dates.length - 1;

  // Daily returns matrix
  const dailyReturns: number[][] = symbols.map((sym) => {
    const p = pricesBySymbol[sym];
    const r: number[] = new Array(nDays);
    for (let i = 0; i < nDays; i++) {
      r[i] = p[i] > 0 ? (p[i + 1] - p[i]) / p[i] : 0;
    }
    return r;
  });

  // Annualized mean returns
  const dailyMeans = dailyReturns.map(
    (r) => r.reduce((a, b) => a + b, 0) / nDays
  );
  const annualMeans = dailyMeans.map((m) => m * TRADING_DAYS);

  // Annualized covariance matrix
  const cov: number[][] = Array.from({ length: nAssets }, () =>
    new Array(nAssets).fill(0)
  );
  for (let i = 0; i < nAssets; i++) {
    for (let j = i; j < nAssets; j++) {
      let sum = 0;
      for (let d = 0; d < nDays; d++) {
        sum +=
          (dailyReturns[i][d] - dailyMeans[i]) *
          (dailyReturns[j][d] - dailyMeans[j]);
      }
      const c = (sum / Math.max(1, nDays - 1)) * TRADING_DAYS;
      cov[i][j] = c;
      cov[j][i] = c;
    }
  }

  // Correlation matrix
  const stds = cov.map((row, i) => Math.sqrt(Math.max(1e-12, row[i])));
  const corr: number[][] = Array.from({ length: nAssets }, (_, i) =>
    Array.from({ length: nAssets }, (__, j) => {
      const val = cov[i][j] / (stds[i] * stds[j]);
      return Number(Math.max(-1, Math.min(1, val)).toFixed(2));
    })
  );

  // Sweep risk-aversion lambda to build smooth Efficient Frontier + locate Max Sharpe & Min Var
  const lambdas = [
    0, 0.01, 0.025, 0.05, 0.08, 0.12, 0.18, 0.25, 0.35, 0.5, 0.7, 1.0, 1.4,
    2.0, 3.0, 5.0, 8.0, 14.0, 25.0, 50.0, 120.0,
  ];

  const frontierRaw: Array<{
    weights: number[];
    ret: number;
    vol: number;
    sharpe: number;
  }> = [];

  for (const lam of lambdas) {
    const w = solveRiskAversion(annualMeans, cov, lam);
    const stats = portfolioStats(w, annualMeans, cov);
    frontierRaw.push({ weights: w, ...stats });
  }

  // Also test pure single-asset corners to ensure max return endpoint is included
  for (let i = 0; i < nAssets; i++) {
    const w = new Array(nAssets).fill(0);
    w[i] = 1;
    const stats = portfolioStats(w, annualMeans, cov);
    frontierRaw.push({ weights: w, ...stats });
  }

  // Find Min Variance and Max Sharpe
  let minVarBest = frontierRaw[0];
  let maxSharpeBest = frontierRaw[0];
  for (const cand of frontierRaw) {
    if (cand.vol < minVarBest.vol) minVarBest = cand;
    if (cand.sharpe > maxSharpeBest.sharpe) maxSharpeBest = cand;
  }

  // Build true upper efficient frontier: strictly increasing return as volatility rises
  const upperCandidates = frontierRaw
    .filter((pt) => pt.ret >= minVarBest.ret - 1e-4)
    .sort((a, b) => a.vol - b.vol || b.ret - a.ret);

  const frontier: FrontierPoint[] = [];
  let maxRetSoFar = -Infinity;
  for (const pt of upperCandidates) {
    if (pt.ret < maxRetSoFar - 1e-5) continue;
    const volPct = Number((pt.vol * 100).toFixed(2));
    const retPct = Number((pt.ret * 100).toFixed(2));
    const prev = frontier[frontier.length - 1];
    if (!prev || Math.abs(prev.volatilityPct - volPct) > 0.25 || retPct > prev.returnPct + 0.25) {
      frontier.push({
        volatilityPct: volPct,
        returnPct: retPct,
        sharpeRatio: Number(pt.sharpe.toFixed(2)),
        weights: toWeightsRecord(symbols, pt.weights),
      });
      maxRetSoFar = Math.max(maxRetSoFar, pt.ret);
    }
  }

  // Current portfolio stats
  const totalCurW = validHoldings.reduce((acc, h) => acc + h.weight, 0);
  const curWeights = validHoldings.map((h) =>
    totalCurW > 0 ? h.weight / totalCurW : 1 / nAssets
  );
  const curStats = portfolioStats(curWeights, annualMeans, cov);

  const toPortfolio = (
    w: number[],
    stats: { ret: number; vol: number; sharpe: number }
  ): OptimizationPortfolio => ({
    weights: toWeightsRecord(symbols, w),
    expectedReturnPct: Number((stats.ret * 100).toFixed(2)),
    volatilityPct: Number((stats.vol * 100).toFixed(2)),
    sharpeRatio: Number(stats.sharpe.toFixed(2)),
  });

  return {
    maxSharpe: toPortfolio(maxSharpeBest.weights, maxSharpeBest),
    minVariance: toPortfolio(minVarBest.weights, minVarBest),
    current: toPortfolio(curWeights, curStats),
    frontier,
    assets: validHoldings.map((h, i) => ({
      symbol: h.symbol,
      name: seriesMap[h.symbol]?.name || h.name,
      color: h.color,
      returnPct: Number((annualMeans[i] * 100).toFixed(2)),
      volatilityPct: Number((stds[i] * 100).toFixed(2)),
    })),
    correlationMatrix: {
      symbols,
      values: corr,
    },
  };
}
