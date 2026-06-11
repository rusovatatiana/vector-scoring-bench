import { scoreAll, type VectorSet } from "./vectors.ts";

export type BenchOptions = {
  iters: number;
  top: number;
  seed: number;
};

export type BenchResult = {
  iters: number;
  top: number;
  dimension: number;
  vectors: number;
  p50: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
  mean: number;
  checksum: number;
};

export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function percentile(sorted: number[], ratio: number): number {
  if (sorted.length === 0) {
    return 0;
  }
  if (ratio <= 0) {
    return sorted[0];
  }
  if (ratio >= 1) {
    return sorted[sorted.length - 1];
  }
  const position = (sorted.length - 1) * ratio;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) {
    return sorted[lower];
  }
  const weight = position - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function runBench(set: VectorSet, options: BenchOptions): BenchResult {
  if (!Number.isInteger(options.iters) || options.iters <= 0) {
    throw new Error("iters must be a positive integer");
  }
  if (!Number.isInteger(options.top) || options.top <= 0) {
    throw new Error("top must be a positive integer");
  }
  const random = createRandom(options.seed);
  const samples: number[] = [];
  let checksum = 0;
  for (let i = 0; i < options.iters; i += 1) {
    const index = Math.floor(random() * set.vectors.length);
    const query = set.vectors[index].values;
    const started = performance.now();
    const scores = scoreAll(query, set.vectors);
    scores.sort((left, right) => right.score - left.score);
    const best = scores.slice(0, options.top);
    const elapsed = performance.now() - started;
    samples.push(elapsed);
    for (const entry of best) {
      checksum += entry.score;
    }
  }
  const sorted = samples.slice().sort((a, b) => a - b);
  const total = sorted.reduce((sum, value) => sum + value, 0);
  return {
    iters: options.iters,
    top: options.top,
    dimension: set.dimension,
    vectors: set.vectors.length,
    p50: round(percentile(sorted, 0.5), 4),
    p95: round(percentile(sorted, 0.95), 4),
    p99: round(percentile(sorted, 0.99), 4),
    min: round(sorted[0], 4),
    max: round(sorted[sorted.length - 1], 4),
    mean: round(total / sorted.length, 4),
    checksum: round(checksum, 6)
  };
}

export function formatReport(result: BenchResult): string {
  const lines = [
    `vectors   ${result.vectors} x ${result.dimension}`,
    `iters     ${result.iters} (top ${result.top})`,
    `p50       ${result.p50.toFixed(3)} ms`,
    `p95       ${result.p95.toFixed(3)} ms`,
    `p99       ${result.p99.toFixed(3)} ms`,
    `min/max   ${result.min.toFixed(3)} / ${result.max.toFixed(3)} ms`,
    `mean      ${result.mean.toFixed(3)} ms`,
    `checksum  ${result.checksum.toFixed(4)}`
  ];
  return lines.join("\n");
}
