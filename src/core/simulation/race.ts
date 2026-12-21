import { estimateMonthlyCost, type CostReport } from '../cost/costEstimator';
import { lintArchitecture } from '../linter/localLinter';
import type { LintReport } from '../linter/types';
import type { ArchGraph } from '../model/types';
import { SimulationEngine } from './engine';
import type { SimulationSnapshot } from './types';

export interface RaceScoreboard {
  p99A: number;
  p99B: number;
  p99DeltaPct: number; // negative = B faster than A
  errorRateA: number;
  errorRateB: number;
  errorRateDeltaPp: number; // percentage points; negative = B fewer errors
  successRpsA: number;
  successRpsB: number;
  throughputDeltaPct: number; // positive = B higher throughput
  monthlyCostA: number;
  monthlyCostB: number;
  costDeltaUsd: number; // negative = B cheaper
  costDeltaPct: number;
  healthScoreA: number;
  healthScoreB: number;
  winner: 'A' | 'B' | 'TIE';
}

export interface RaceSnapshot {
  tick: number;
  simTimeSec: number;
  seed: number;
  snapshotA: SimulationSnapshot;
  snapshotB: SimulationSnapshot;
  costA: CostReport;
  costB: CostReport;
  lintA: LintReport;
  lintB: LintReport;
  scoreboard: RaceScoreboard;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeDeltaPct(baseline: number, candidate: number): number {
  if (baseline <= 1e-6) {
    return candidate <= 1e-6 ? 0 : 100;
  }
  return round1(((candidate - baseline) / baseline) * 100);
}

function buildScoreboard(
  snapA: SimulationSnapshot,
  snapB: SimulationSnapshot,
  costA: CostReport,
  costB: CostReport,
  lintA: LintReport,
  lintB: LintReport,
): RaceScoreboard {
  const p99A = snapA.summary.p99Ms;
  const p99B = snapB.summary.p99Ms;
  const p99DeltaPct = computeDeltaPct(p99A, p99B);

  const errorRateA = snapA.summary.errorRate;
  const errorRateB = snapB.summary.errorRate;
  const errorRateDeltaPp = round1((errorRateB - errorRateA) * 100);

  const successRpsA = snapA.summary.totalSuccessRps;
  const successRpsB = snapB.summary.totalSuccessRps;
  const throughputDeltaPct = computeDeltaPct(successRpsA, successRpsB);

  const monthlyCostA = costA.totalMonthlyUsd;
  const monthlyCostB = costB.totalMonthlyUsd;
  const costDeltaUsd = round2(monthlyCostB - monthlyCostA);
  const costDeltaPct = computeDeltaPct(monthlyCostA, monthlyCostB);

  // Composite score: reliability > latency > cost (only decide winner once running)
  let scoreB = 0;
  if (snapA.tick > 0) {
    if (errorRateDeltaPp <= -1) scoreB += 3;
    else if (errorRateDeltaPp >= 1) scoreB -= 3;

    if (p99DeltaPct <= -5) scoreB += 2;
    else if (p99DeltaPct >= 5) scoreB -= 2;

    if (costDeltaPct <= -5) scoreB += 1;
    else if (costDeltaPct >= 5) scoreB -= 1;

    if (throughputDeltaPct >= 5) scoreB += 1;
    else if (throughputDeltaPct <= -5) scoreB -= 1;
  }

  const winner: 'A' | 'B' | 'TIE' = scoreB > 0 ? 'B' : scoreB < 0 ? 'A' : 'TIE';

  return {
    p99A,
    p99B,
    p99DeltaPct,
    errorRateA,
    errorRateB,
    errorRateDeltaPp,
    successRpsA,
    successRpsB,
    throughputDeltaPct,
    monthlyCostA,
    monthlyCostB,
    costDeltaUsd,
    costDeltaPct,
    healthScoreA: lintA.score,
    healthScoreB: lintB.score,
    winner,
  };
}

/**
 * Synchronized dual-engine coordinator for Split-Screen A/B Race Mode (FR-501~FR-503).
 * Guarantees identical PRNG seed, identical tick cadence, and identical global chaos timing.
 */
export class RaceCoordinator {
  private graphA: ArchGraph;
  private graphB: ArchGraph;
  private seed: number;
  private readonly engineA: SimulationEngine;
  private readonly engineB: SimulationEngine;
  private lastSnapshot: RaceSnapshot;

  constructor(graphA: ArchGraph, graphB: ArchGraph, seed = 42) {
    this.graphA = graphA;
    this.graphB = graphB;
    this.seed = Math.trunc(seed);
    this.engineA = new SimulationEngine(graphA, this.seed);
    this.engineB = new SimulationEngine(graphB, this.seed);
    this.lastSnapshot = this.assembleSnapshot(
      this.engineA.getSnapshot(),
      this.engineB.getSnapshot(),
    );
  }

  private assembleSnapshot(snapA: SimulationSnapshot, snapB: SimulationSnapshot): RaceSnapshot {
    const costA = estimateMonthlyCost(this.graphA, snapA);
    const costB = estimateMonthlyCost(this.graphB, snapB);
    const lintA = lintArchitecture(this.graphA, snapA);
    const lintB = lintArchitecture(this.graphB, snapB);
    const scoreboard = buildScoreboard(snapA, snapB, costA, costB, lintA, lintB);

    return {
      tick: snapA.tick,
      simTimeSec: snapA.simTimeSec,
      seed: this.seed,
      snapshotA: snapA,
      snapshotB: snapB,
      costA,
      costB,
      lintA,
      lintB,
      scoreboard,
    };
  }

  updateGraphs(graphA: ArchGraph, graphB: ArchGraph): void {
    this.graphA = graphA;
    this.graphB = graphB;
    this.engineA.updateGraph(graphA);
    this.engineB.updateGraph(graphB);
  }

  getSnapshot(): RaceSnapshot {
    return this.lastSnapshot;
  }

  reset(seed?: number): RaceSnapshot {
    if (seed !== undefined && Number.isFinite(seed)) {
      this.seed = Math.trunc(seed);
    }
    const snapA = this.engineA.reset(this.seed);
    const snapB = this.engineB.reset(this.seed);
    this.lastSnapshot = this.assembleSnapshot(snapA, snapB);
    return this.lastSnapshot;
  }

  stepTick(): RaceSnapshot {
    const snapA = this.engineA.stepTick();
    const snapB = this.engineB.stepTick();
    this.lastSnapshot = this.assembleSnapshot(snapA, snapB);
    return this.lastSnapshot;
  }

  toggleGlobalSpike(): boolean {
    const activeA = this.engineA.toggleGlobalSpike();
    this.engineB.toggleGlobalSpike();
    this.lastSnapshot = this.assembleSnapshot(
      this.engineA.getSnapshot(),
      this.engineB.getSnapshot(),
    );
    return activeA;
  }

  setGlobalTrafficMultiplier(mult: number): void {
    this.engineA.setGlobalTrafficMultiplier(mult);
    this.engineB.setGlobalTrafficMultiplier(mult);
    this.lastSnapshot = this.assembleSnapshot(
      this.engineA.getSnapshot(),
      this.engineB.getSnapshot(),
    );
  }

  clearAllChaos(): void {
    this.engineA.clearAllChaos();
    this.engineB.clearAllChaos();
    this.lastSnapshot = this.assembleSnapshot(
      this.engineA.getSnapshot(),
      this.engineB.getSnapshot(),
    );
  }
}
