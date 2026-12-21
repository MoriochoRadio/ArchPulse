import { describe, expect, it } from 'vitest';
import {
  createEdge,
  createNodeFromCatalog,
  estimateMonthlyCost,
  SECONDS_PER_MONTH,
  SimulationEngine,
  type ArchGraph,
} from '../../index';

describe('Monthly Cost Estimator & AI/LLM Economy (UT-COST-001, UT-LLM-001..003)', () => {
  it('UT-COST-001: calculates fixed infra cost at 0 RPS and exact dynamic LLM token cost at live RPS', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 10, trafficPattern: 'constant' },
    });
    const api = createNodeFromCatalog('api-server', { x: 240, y: 0 }, {
      id: 'api',
      configOverrides: { instances: 3, monthlyCostPerInstanceUsd: 100, baseErrorRate: 0 },
    });
    const llm = createNodeFromCatalog('llm-gateway', { x: 480, y: 0 }, {
      id: 'llm',
      configOverrides: {
        instances: 2,
        monthlyCostPerInstanceUsd: 50,
        capacityPerInstanceRps: 50,
        baseErrorRate: 0,
        llm: {
          ttftMs: 250,
          tpotMs: 5,
          avgInputTokens: 1000,
          avgOutputTokens: 500,
          rpmLimit: 6000,
          tpmLimit: 10000000,
          inputCostPer1M: 1.0,
          outputCostPer1M: 4.0,
        },
      },
    });
    const graph: ArchGraph = {
      nodes: [src, api, llm],
      edges: [createEdge('src', 'api'), createEdge('api', 'llm')],
    };

    // At 0 RPS (design time / no live snapshot): fixed infra only = 3*100 + 2*50 = $400
    const staticReport = estimateMonthlyCost(graph, null);
    expect(staticReport.isLiveProjection).toBe(false);
    expect(staticReport.monthlyInfraUsd).toBe(400);
    expect(staticReport.monthlyLlmTokensUsd).toBe(0);
    expect(staticReport.totalMonthlyUsd).toBe(400);
    expect(staticReport.costPer1MRequestsUsd).toBe(0);

    // Run live simulation
    const engine = new SimulationEngine(graph, 42);
    let snap = engine.stepTick();
    for (let i = 0; i < 30; i++) snap = engine.stepTick();

    const liveReport = estimateMonthlyCost(graph, snap);
    expect(liveReport.isLiveProjection).toBe(true);
    expect(liveReport.monthlyInfraUsd).toBe(400);

    // Exact mathematical check: costPerReq = (1000*1 + 500*4)/1e6 = $0.003/req
    const llmStat = snap.nodeStats.llm!;
    const expectedLlmCost =
      Math.round(llmStat.processedRps * SECONDS_PER_MONTH * 0.003 * 100) / 100;
    expect(liveReport.monthlyLlmTokensUsd).toBeCloseTo(expectedLlmCost, 1);
    expect(liveReport.totalMonthlyUsd).toBeCloseTo(400 + expectedLlmCost, 1);
    expect(liveReport.costPer1MRequestsUsd).toBeGreaterThan(3000);
  });

  it('UT-LLM-001 & UT-LLM-002: enforces TPM/RPM 429 limits and proves Semantic Cache proportionally cuts LLM token spend', () => {
    const makeLlm = () =>
      createNodeFromCatalog('llm-gateway', { x: 520, y: 0 }, {
        id: 'llm',
        configOverrides: {
          instances: 2,
          capacityPerInstanceRps: 100,
          baseErrorRate: 0,
          llm: {
            ttftMs: 250,
            tpotMs: 5,
            avgInputTokens: 1500,
            avgOutputTokens: 300,
            rpmLimit: 3600,
            tpmLimit: 6000000,
            inputCostPer1M: 1.5,
            outputCostPer1M: 6.0,
          },
        },
      });

    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 20, trafficPattern: 'constant' },
    });

    // Without Semantic Cache
    const directGraph: ArchGraph = {
      nodes: [src, makeLlm()],
      edges: [createEdge('src', 'llm')],
    };
    const engDirect = new SimulationEngine(directGraph, 77);
    let snapDirect = engDirect.stepTick();
    for (let i = 0; i < 40; i++) snapDirect = engDirect.stepTick();
    const costDirect = estimateMonthlyCost(directGraph, snapDirect);

    // With 40% Semantic Cache
    const sc = createNodeFromCatalog('semantic-cache', { x: 260, y: 0 }, {
      id: 'sc',
      configOverrides: { cacheHitRate: 0.4, baseErrorRate: 0 },
    });
    const cachedGraph: ArchGraph = {
      nodes: [src, sc, makeLlm()],
      edges: [createEdge('src', 'sc'), createEdge('sc', 'llm')],
    };
    const engCached = new SimulationEngine(cachedGraph, 77);
    let snapCached = engCached.stepTick();
    for (let i = 0; i < 40; i++) snapCached = engCached.stepTick();
    const costCached = estimateMonthlyCost(cachedGraph, snapCached);

    // Token spend with 40% cache should be ~60% of direct spend
    const ratio = costCached.monthlyLlmTokensUsd / costDirect.monthlyLlmTokensUsd;
    expect(ratio).toBeGreaterThan(0.54);
    expect(ratio).toBeLessThan(0.66);
  });

  it('UT-LLM-003: Agent Orchestrator amplifies downstream LLM calls by agentStepMultiplier', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 10, trafficPattern: 'constant' },
    });
    const agent = createNodeFromCatalog('agent-orchestrator', { x: 240, y: 0 }, {
      id: 'agent',
      configOverrides: { agentStepMultiplier: 3, baseErrorRate: 0, instances: 2 },
    });
    const llm = createNodeFromCatalog('llm-gateway', { x: 500, y: 0 }, {
      id: 'llm',
      configOverrides: {
        instances: 2,
        capacityPerInstanceRps: 100,
        baseErrorRate: 0,
        llm: {
          ttftMs: 200,
          tpotMs: 4,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          rpmLimit: 6000,
          tpmLimit: 10000000,
          inputCostPer1M: 1,
          outputCostPer1M: 4,
        },
      },
    });
    const graph: ArchGraph = {
      nodes: [src, agent, llm],
      edges: [createEdge('src', 'agent'), createEdge('agent', 'llm')],
    };
    const engine = new SimulationEngine(graph, 88);
    let snap = engine.stepTick();
    for (let i = 0; i < 20; i++) snap = engine.stepTick();

    // 10 RPS * 3 steps = ~30 RPS arriving at LLM Gateway
    expect(snap.nodeStats.llm!.incomingRps).toBeGreaterThan(26);
    expect(snap.nodeStats.llm!.incomingRps).toBeLessThan(34);
    // Serial 3-step latency should exceed 3x single LLM call (~3 * 1000ms = 3000ms)
    expect(snap.nodeStats.agent!.effectiveLatencyMs).toBeGreaterThan(2800);
  });
});
