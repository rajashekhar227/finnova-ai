/**
 * Hybrid Multi-Signal Anomaly Detection Engine for Personal Finance Transactions.
 *
 * Combines three complementary signals:
 *  1. Isolation Forest (iForest) over multi-dimensional transaction features:
 *     [log1p(amount), categoryRatio, dayOfMonthNorm, isWeekend]
 *  2. Category-Aware Modified Z-Score (Median + MAD) for robustness against skewed spend
 *  3. Same-Day Duplicate / Near-Duplicate & Burst Detector
 */

const DEFAULT_NUM_TREES = 50;
const DEFAULT_SAMPLE_SIZE = 64;

// Deterministic PRNG (Mulberry32) for reproducible Isolation Forest splits
const createRng = (seed = 42) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Average path length of unsuccessful search in a BST of size n: c(n)
const cFactor = (n) => {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  const H = Math.log(n - 1) + 0.5772156649; // Euler-Mascheroni constant
  return 2 * H - (2 * (n - 1)) / n;
};

const buildIsolationTree = (data, currentDepth, maxDepth, rng) => {
  if (data.length <= 1 || currentDepth >= maxDepth) {
    return { external: true, size: data.length };
  }

  const numFeatures = data[0].length;
  // Pick a random feature that has variance
  const candidates = [];
  for (let f = 0; f < numFeatures; f++) {
    let minV = Infinity;
    let maxV = -Infinity;
    for (const row of data) {
      if (row[f] < minV) minV = row[f];
      if (row[f] > maxV) maxV = row[f];
    }
    if (maxV > minV) candidates.push({ f, minV, maxV });
  }

  if (candidates.length === 0) {
    return { external: true, size: data.length };
  }

  const chosen = candidates[Math.floor(rng() * candidates.length)];
  const splitValue = chosen.minV + rng() * (chosen.maxV - chosen.minV);

  const left = [];
  const right = [];
  for (const row of data) {
    if (row[chosen.f] < splitValue) left.push(row);
    else right.push(row);
  }

  return {
    external: false,
    splitFeature: chosen.f,
    splitValue,
    left: buildIsolationTree(left, currentDepth + 1, maxDepth, rng),
    right: buildIsolationTree(right, currentDepth + 1, maxDepth, rng),
  };
};

const pathLength = (point, node, currentDepth = 0) => {
  if (node.external) {
    return currentDepth + cFactor(node.size);
  }
  if (point[node.splitFeature] < node.splitValue) {
    return pathLength(point, node.left, currentDepth + 1);
  }
  return pathLength(point, node.right, currentDepth + 1);
};

const median = (arr) => {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
};

/**
 * Computes Isolation Forest anomaly scores in [0, 1] for a feature matrix.
 */
const scoreIsolationForest = (features, numTrees = DEFAULT_NUM_TREES, seed = 42) => {
  const n = features.length;
  if (n < 4) return features.map(() => 0);

  const rng = createRng(seed);
  const sampleSize = Math.min(DEFAULT_SAMPLE_SIZE, n);
  const maxDepth = Math.ceil(Math.log2(sampleSize));
  const cNorm = cFactor(sampleSize);

  const trees = [];
  for (let t = 0; t < numTrees; t++) {
    // Subsample without replacement (Fisher-Yates partial shuffle)
    const indices = Array.from({ length: n }, (_, i) => i);
    for (let i = 0; i < sampleSize; i++) {
      const j = i + Math.floor(rng() * (n - i));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const sample = indices.slice(0, sampleSize).map((idx) => features[idx]);
    trees.push(buildIsolationTree(sample, 0, maxDepth, rng));
  }

  return features.map((point) => {
    let totalPath = 0;
    for (const tree of trees) {
      totalPath += pathLength(point, tree, 0);
    }
    const avgPath = totalPath / trees.length;
    return cNorm > 0 ? Math.pow(2, -avgPath / cNorm) : 0;
  });
};

/**
 * Runs the Hybrid Multi-Signal Anomaly Detector on a list of transactions.
 *
 * @param {Array<Object>} transactions
 * @param {Object} options
 * @returns {Array<Object>} Detected anomalies with explainable signal breakdown
 */
const detectHybridAnomalies = (transactions = [], options = {}) => {
  // Process oldest-first so the newest duplicate/outlier transaction is flagged
  const expenses = [...transactions]
    .filter((t) => t.type === "expense" && Number(t.amount) > 0)
    .reverse();

  if (expenses.length === 0) return [];

  // Precompute global & category-level statistics
  const allAmounts = expenses.map((e) => Number(e.amount) || 0);
  const globalMean = allAmounts.reduce((s, a) => s + a, 0) / allAmounts.length;
  const globalMedian = median(allAmounts);
  const globalAbsDevs = allAmounts.map((a) => Math.abs(a - globalMedian));
  const globalMad = median(globalAbsDevs);

  const categoryGroups = new Map();
  for (const tx of expenses) {
    const cat = tx.category || "Uncategorized";
    if (!categoryGroups.has(cat)) categoryGroups.set(cat, []);
    categoryGroups.get(cat).push(Number(tx.amount) || 0);
  }

  const categoryStats = new Map();
  for (const [cat, vals] of categoryGroups.entries()) {
    const catMed = median(vals);
    const catMad = median(vals.map((v) => Math.abs(v - catMed)));
    const catMean = vals.reduce((s, v) => s + v, 0) / vals.length;
    categoryStats.set(cat, { median: catMed, mad: catMad, mean: catMean, count: vals.length });
  }

  // Build 4D feature vectors for Isolation Forest
  const featureMatrix = expenses.map((tx) => {
    const amt = Number(tx.amount) || 0;
    const cat = tx.category || "Uncategorized";
    const stats = categoryStats.get(cat);
    const catRatio = stats && stats.median > 0 ? amt / stats.median : 1;
    const d = tx.date ? new Date(tx.date) : new Date();
    const dayNorm = (Number.isNaN(d.getTime()) ? 15 : d.getDate()) / 31;
    const dayOfWeek = Number.isNaN(d.getTime()) ? 1 : d.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6 ? 1 : 0;

    return [Math.log1p(amt), Math.log1p(catRatio), dayNorm, isWeekend];
  });

  const iForestScores = scoreIsolationForest(
    featureMatrix,
    options.numTrees || DEFAULT_NUM_TREES,
    options.seed || 42
  );

  // Adaptive Isolation Forest threshold (top outliers above 0.62)
  const sortedIfScores = [...iForestScores].sort((a, b) => b - a);
  const p90Idx = Math.min(sortedIfScores.length - 1, Math.floor(sortedIfScores.length * 0.1));
  const ifThreshold = Math.max(0.62, sortedIfScores[p90Idx] || 0.62);

  const anomalies = [];
  const seenDayCat = new Map();

  for (let i = 0; i < expenses.length; i++) {
    const tx = expenses[i];
    const amt = Number(tx.amount) || 0;
    const cat = tx.category || "Uncategorized";
    const dateStr = (tx.date || "").slice(0, 10);
    const signals = [];
    let riskScore = 0;

    // 1. Same-day duplicate / near-duplicate check (within 2% amount in same category & day)
    const dayCatKey = `${dateStr}|${cat}`;
    const prevAmounts = seenDayCat.get(dayCatKey) || [];
    const isDuplicate = prevAmounts.some(
      (prev) => Math.abs(prev - amt) <= Math.max(1, prev * 0.02)
    );
    seenDayCat.set(dayCatKey, [...prevAmounts, amt]);

    if (isDuplicate) {
      signals.push("Same-Day Duplicate");
      riskScore += 55;
    }

    // 2. Category-Aware Modified Z-Score (MAD)
    const stats = categoryStats.get(cat);
    let modZ = 0;
    let baselineAmount = globalMean;

    if (stats && stats.count >= 3) {
      baselineAmount = stats.median > 0 ? stats.median : stats.mean;
      if (stats.mad > 0) {
        modZ = (0.6745 * (amt - stats.median)) / stats.mad;
      } else if (stats.median > 0 && amt >= stats.median * 2.5) {
        modZ = 3.5;
      }
    } else if (expenses.length >= 3) {
      baselineAmount = globalMedian > 0 ? globalMedian : globalMean;
      if (globalMad > 0) {
        modZ = (0.6745 * (amt - globalMedian)) / globalMad;
      } else if (globalMean > 0 && amt >= globalMean * 2.5) {
        modZ = 3.5;
      }
    }

    if (modZ >= 3.0) {
      signals.push(`Category MAD-Z: ${modZ.toFixed(1)}`);
      riskScore += Math.min(45, Math.round(modZ * 8));
    }

    // 3. Isolation Forest multi-dimensional outlier score
    const ifScore = iForestScores[i];
    if (expenses.length >= 8 && ifScore >= ifThreshold && amt > baselineAmount * 1.4) {
      signals.push(`iForest: ${ifScore.toFixed(2)}`);
      riskScore += Math.round((ifScore - 0.5) * 80);
    }

    // Flag if duplicate OR strong hybrid consensus (riskScore >= 40)
    const isMagnitudeSpike =
      expenses.length >= 3 && baselineAmount > 0 && amt >= baselineAmount * 2.8 && modZ >= 2.2;

    if (isMagnitudeSpike && !signals.some((s) => s.startsWith("Category MAD-Z"))) {
      signals.push(`Spend Spike: ${(amt / baselineAmount).toFixed(1)}x`);
      riskScore = Math.max(riskScore, 45);
    }

    if (isDuplicate || riskScore >= 40) {
      const clampedScore = Math.min(100, riskScore);
      const ratioText = baselineAmount > 0 ? `${(amt / baselineAmount).toFixed(1)}x` : "significantly";
      const reason = isDuplicate
        ? `Potential duplicate charge: ₹${amt.toLocaleString("en-IN")} in ${cat} on ${dateStr || "the same day"} (${signals.join(" · ")}).`
        : `Hybrid anomaly (${clampedScore}/100 risk): ₹${amt.toLocaleString("en-IN")} in ${cat} is ${ratioText} above typical ${cat} spend (${signals.join(" · ")}).`;

      anomalies.push({
        id: tx.id,
        amount: amt,
        category: cat,
        date: tx.date,
        description: tx.description || "",
        riskScore: clampedScore,
        severity: clampedScore >= 70 ? "high" : "medium",
        signals,
        iForestScore: Number(ifScore.toFixed(4)),
        modifiedZScore: Number(modZ.toFixed(2)),
        reason,
      });
    }
  }

  return anomalies;
};

module.exports = {
  detectHybridAnomalies,
  scoreIsolationForest,
};
