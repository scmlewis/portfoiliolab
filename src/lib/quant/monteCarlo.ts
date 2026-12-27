import { alignPriceSeries } from "./backtester";
import { Holding, MonteCarloPathPoint, MonteCarloResult, PriceSeries } from "./types";

const TRADING_DAYS = 252;

/** Box-Muller standard normal generator */
function randNormal(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/** Cholesky decomposition L such that L * L^T = A */
function cholesky(matrix: number[][]): number[][] | null {
  const n = matrix.length;
  const L: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) sum += L[i][k] * L[j][k];

      if (i === j) {
        const diag = matrix[i][i] - sum;
        if (diag <= 1e-12) return null;
        L[i][j] = Math.sqrt(diag);
      } else {
        L[i][j] = (matrix[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((p / 100) * (sorted.length - 1)))
  );
  return sorted[idx];
}

export function runMonteCarloSimulation(
  holdings: Holding[],
  seriesMap: Record<string, PriceSeries>,
  initialCapital: number,
  horizonYears = 3,
  numSimulations = 1000
): MonteCarloResult | null {
  const activeHoldings = holdings.filter(
    (h) => h.weight > 0 && seriesMap[h.symbol]
  );
  if (activeHoldings.length === 0) return null;

  const symbols = activeHoldings.map((h) => h.symbol);
  const aligned = alignPriceSeries(symbols, seriesMap);
  if (!aligned || aligned.dates.length < 15) return null;

  const { pricesBySymbol } = aligned;
  const nAssets = symbols.length;
  const nHist = aligned.dates.length - 1;
  const totalW = activeHoldings.reduce((acc, h) => acc + h.weight, 0);
  const weights = activeHoldings.map((h) => h.weight / totalW);

  // Compute daily log returns for each asset
  const dailyRets: number[][] = symbols.map((sym) => {
    const p = pricesBySymbol[sym];
    const arr: number[] = new Array(nHist);
    for (let i = 0; i < nHist; i++) {
      arr[i] = p[i] > 0 ? (p[i + 1] - p[i]) / p[i] : 0;
    }
    return arr;
  });

  // Historical daily portfolio return series directly captures exact asset correlations
  const portDailyRets: number[] = new Array(nHist);
  for (let d = 0; d < nHist; d++) {
    let r = 0;
    for (let i = 0; i < nAssets; i++) r += weights[i] * dailyRets[i][d];
    portDailyRets[d] = r;
  }

  // Also compute asset covariance + Cholesky for multi-asset correlated simulation
  const means = dailyRets.map((r) => r.reduce((a, b) => a + b, 0) / nHist);
  const cov: number[][] = Array.from({ length: nAssets }, () =>
    new Array(nAssets).fill(0)
  );
  for (let i = 0; i < nAssets; i++) {
    for (let j = i; j < nAssets; j++) {
      let sum = 0;
      for (let d = 0; d < nHist; d++) {
        sum += (dailyRets[i][d] - means[i]) * (dailyRets[j][d] - means[j]);
      }
      const c = sum / Math.max(1, nHist - 1);
      cov[i][j] = c;
      cov[j][i] = c;
    }
  }

  // Portfolio daily mean & std
  const portMean = portDailyRets.reduce((a, b) => a + b, 0) / nHist;
  const portVar =
    portDailyRets.reduce((acc, r) => acc + (r - portMean) ** 2, 0) /
    Math.max(1, nHist - 1);
  const portStd = Math.sqrt(Math.max(1e-10, portVar));

  const L = cholesky(cov);
  const totalDays = Math.round(horizonYears * TRADING_DAYS);
  // Record ~36 checkpoints along the horizon for crisp fan chart
  const numSteps = Math.min(48, Math.max(12, horizonYears * 12));
  const stepDays = Math.max(1, Math.round(totalDays / numSteps));

  // checkpointValues[stepIndex][simIndex]
  const checkpointDays: number[] = [0];
  for (let s = 1; s < numSteps; s++) checkpointDays.push(s * stepDays);
  checkpointDays.push(totalDays);

  const checkpointMatrix: number[][] = checkpointDays.map(() =>
    new Array(numSimulations).fill(initialCapital)
  );

  const finalValues: number[] = new Array(numSimulations);

  for (let sim = 0; sim < numSimulations; sim++) {
    let val = initialCapital;
    let nextCpIdx = 1;

    for (let day = 1; day <= totalDays; day++) {
      let r = 0;
      if (L && nAssets > 1) {
        const z = new Array(nAssets);
        for (let i = 0; i < nAssets; i++) z[i] = randNormal();
        for (let i = 0; i < nAssets; i++) {
          let corrNoise = 0;
          for (let k = 0; k <= i; k++) corrNoise += L[i][k] * z[k];
          r += weights[i] * (means[i] + corrNoise);
        }
      } else {
        r = portMean + portStd * randNormal();
      }
      val = Math.max(0, val * (1 + r));

      if (nextCpIdx < checkpointDays.length && day === checkpointDays[nextCpIdx]) {
        checkpointMatrix[nextCpIdx][sim] = val;
        nextCpIdx++;
      }
    }
    finalValues[sim] = val;
  }

  const paths: MonteCarloPathPoint[] = checkpointDays.map((day, idx) => {
    const sorted = [...checkpointMatrix[idx]].sort((a, b) => a - b);
    const months = Math.round((day / TRADING_DAYS) * 12);
    const label =
      day === 0
        ? "Today"
        : months % 12 === 0
        ? `Yr ${months / 12}`
        : `${months}m`;

    return {
      day,
      label,
      p10: Math.round(percentile(sorted, 10)),
      p25: Math.round(percentile(sorted, 25)),
      p50: Math.round(percentile(sorted, 50)),
      p75: Math.round(percentile(sorted, 75)),
      p90: Math.round(percentile(sorted, 90)),
    };
  });

  const sortedFinals = [...finalValues].sort((a, b) => a - b);
  const medianFinal = percentile(sortedFinals, 50);
  const meanFinal =
    sortedFinals.reduce((a, b) => a + b, 0) / sortedFinals.length;
  const var95 = percentile(sortedFinals, 5);
  const tailCount = Math.max(1, Math.floor(sortedFinals.length * 0.05));
  const cvar95 =
    sortedFinals.slice(0, tailCount).reduce((a, b) => a + b, 0) / tailCount;
  const gains = sortedFinals.filter((v) => v > initialCapital).length;

  return {
    numSimulations,
    horizonYears,
    initialCapital,
    paths,
    finalValues: sortedFinals,
    stats: {
      medianFinalValue: Math.round(medianFinal),
      meanFinalValue: Math.round(meanFinal),
      p10FinalValue: Math.round(percentile(sortedFinals, 10)),
      p90FinalValue: Math.round(percentile(sortedFinals, 90)),
      var95Value: Math.round(var95),
      cvar95Value: Math.round(cvar95),
      probabilityOfGainPct: Number(((gains / sortedFinals.length) * 100).toFixed(1)),
      medianReturnPct: Number(
        (((medianFinal - initialCapital) / initialCapital) * 100).toFixed(1)
      ),
    },
  };
}
