import type { TelemetryPoint } from './types';

export const HISTOGRAM_BUCKETS = 48;
const MIN_LATENCY_MS = 1;
const MAX_LATENCY_MS = 30000;

const LOG_MIN = Math.log(MIN_LATENCY_MS);
const LOG_MAX = Math.log(MAX_LATENCY_MS);
const LOG_STEP = (LOG_MAX - LOG_MIN) / (HISTOGRAM_BUCKETS - 1);

/** Precomputed upper bound (ms) for each logarithmic histogram bucket */
export const BUCKET_BOUNDS_MS: readonly number[] = Array.from(
  { length: HISTOGRAM_BUCKETS },
  (_, idx) => Math.exp(LOG_MIN + idx * LOG_STEP),
);

export function latencyToBucketIndex(latencyMs: number): number {
  if (!Number.isFinite(latencyMs) || latencyMs <= MIN_LATENCY_MS) return 0;
  if (latencyMs >= MAX_LATENCY_MS) return HISTOGRAM_BUCKETS - 1;
  const idx = Math.round((Math.log(latencyMs) - LOG_MIN) / LOG_STEP);
  return Math.max(0, Math.min(HISTOGRAM_BUCKETS - 1, idx));
}

export interface LatencyPercentiles {
  p50: number;
  p95: number;
  p99: number;
}

/**
 * Deterministic fixed-size sliding window histogram for O(1) P50/P95/P99 calculation.
 */
export class SlidingLatencyWindow {
  private readonly windowSize: number;
  private readonly slots: Float64Array[];
  private readonly totals: Float64Array;
  private cursor = 0;

  constructor(windowSize = 60) {
    this.windowSize = windowSize;
    this.slots = Array.from({ length: windowSize }, () => new Float64Array(HISTOGRAM_BUCKETS));
    this.totals = new Float64Array(HISTOGRAM_BUCKETS);
  }

  reset(): void {
    for (const slot of this.slots) {
      slot.fill(0);
    }
    this.totals.fill(0);
    this.cursor = 0;
  }

  /** Advance ring cursor and evict the oldest tick bucket */
  beginTick(): void {
    const slot = this.slots[this.cursor]!;
    for (let i = 0; i < HISTOGRAM_BUCKETS; i++) {
      this.totals[i] = Math.max(0, this.totals[i]! - slot[i]!);
      slot[i] = 0;
    }
  }

  record(latencyMs: number, weight: number): void {
    if (weight <= 0 || !Number.isFinite(weight)) return;
    const bucket = latencyToBucketIndex(latencyMs);
    const slot = this.slots[this.cursor]!;
    slot[bucket] = slot[bucket]! + weight;
    this.totals[bucket] = this.totals[bucket]! + weight;
  }

  endTick(): void {
    this.cursor = (this.cursor + 1) % this.windowSize;
  }

  getPercentiles(): LatencyPercentiles {
    let totalWeight = 0;
    for (let i = 0; i < HISTOGRAM_BUCKETS; i++) {
      totalWeight += this.totals[i]!;
    }
    if (totalWeight <= 1e-9) {
      return { p50: 0, p95: 0, p99: 0 };
    }

    const query = (q: number): number => {
      const target = totalWeight * q;
      let acc = 0;
      for (let i = 0; i < HISTOGRAM_BUCKETS; i++) {
        acc += this.totals[i]!;
        if (acc >= target) {
          return Math.round(BUCKET_BOUNDS_MS[i]! * 10) / 10;
        }
      }
      return Math.round(BUCKET_BOUNDS_MS[HISTOGRAM_BUCKETS - 1]! * 10) / 10;
    };

    return {
      p50: query(0.5),
      p95: query(0.95),
      p99: query(0.99),
    };
  }
}

/** Fixed-capacity ring buffer storing throttled telemetry time series */
export class TelemetryHistoryBuffer {
  private readonly maxPoints: number;
  private points: TelemetryPoint[] = [];

  constructor(maxPoints = 240) {
    this.maxPoints = maxPoints;
  }

  reset(): void {
    this.points = [];
  }

  push(point: TelemetryPoint): void {
    this.points.push(point);
    if (this.points.length > this.maxPoints) {
      this.points.shift();
    }
  }

  toArray(): TelemetryPoint[] {
    return this.points.slice();
  }
}
