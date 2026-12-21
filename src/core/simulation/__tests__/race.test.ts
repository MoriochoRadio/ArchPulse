import { describe, expect, it } from 'vitest';
import { createStarterDocument, RaceCoordinator } from '../../index';
import { getPresetById } from '../../../presets/presets';

describe('Split-Screen A/B Race Coordinator (IT-RACE-001, IT-RACE-002)', () => {
  it('IT-RACE-001: produces exact zero delta when Variant A and Variant B share identical graph and seed', () => {
    const doc = createStarterDocument('en');
    const race = new RaceCoordinator(doc.graph, doc.graph, 42);

    let snap = race.getSnapshot();
    for (let i = 0; i < 100; i++) {
      snap = race.stepTick();
    }

    expect(snap.tick).toBe(100);
    expect(snap.scoreboard.p99DeltaPct).toBe(0);
    expect(snap.scoreboard.errorRateDeltaPp).toBe(0);
    expect(snap.scoreboard.throughputDeltaPct).toBe(0);
    expect(snap.scoreboard.costDeltaUsd).toBe(0);
    expect(snap.scoreboard.costDeltaPct).toBe(0);
    expect(snap.scoreboard.winner).toBe('TIE');
  });

  it('IT-RACE-002: Semantic Cache Variant B significantly outperforms Direct LLM Variant A on latency, errors, and token cost', () => {
    const preset = getPresetById('ab-llm-cache')!;
    const docA = preset.build('en');
    const docB = preset.buildRaceVariantB!('en');

    const race = new RaceCoordinator(docA.graph, docB.graph, docA.seed);
    let snap = race.getSnapshot();
    for (let i = 0; i < 60; i++) {
      snap = race.stepTick();
    }

    // Variant A hits 429 rate limits (42 RPS > 30 RPS cap), Variant B stays clean via 55% Semantic Cache
    expect(snap.snapshotA.summary.total429Rps).toBeGreaterThan(5);
    expect(snap.snapshotB.summary.total429Rps).toBeLessThan(1);
    expect(snap.scoreboard.errorRateDeltaPp).toBeLessThan(-10);
    expect(snap.scoreboard.p99DeltaPct).toBeLessThan(-20);
    expect(snap.scoreboard.costDeltaUsd).toBeLessThan(0);
    expect(snap.scoreboard.healthScoreB).toBeGreaterThan(snap.scoreboard.healthScoreA);
    expect(snap.scoreboard.winner).toBe('B');

    // Synchronized chaos & reset controls
    expect(race.toggleGlobalSpike()).toBe(true);
    race.setGlobalTrafficMultiplier(1.5);
    race.clearAllChaos();
    const resetSnap = race.reset(999);
    expect(resetSnap.tick).toBe(0);
    expect(resetSnap.seed).toBe(999);
  });
});
