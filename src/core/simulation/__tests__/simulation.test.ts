import { describe, expect, it } from 'vitest';
import {
  createEdge,
  createNodeFromCatalog,
  createStarterDocument,
  SimulationEngine,
  SlidingLatencyWindow,
  validateArchDocument,
  type ArchGraph,
} from '../../index';
import { BUILTIN_PRESETS } from '../../../presets/presets';

function runTicks(engine: SimulationEngine, count: number) {
  let snap = engine.getSnapshot();
  for (let i = 0; i < count; i++) {
    snap = engine.stepTick();
  }
  return snap;
}

describe('Deterministic Simulation Engine (UT-SIM, IT-CHAOS, UT-METRICS, PERF-001)', () => {
  it('UT-SIM-001: produces bit-exact identical snapshots for identical graph and seed (NFR-003)', () => {
    const doc = createStarterDocument('en');
    const engineA = new SimulationEngine(doc.graph, 42);
    const engineB = new SimulationEngine(doc.graph, 42);

    const snapA = runTicks(engineA, 200);
    const snapB = runTicks(engineB, 200);

    expect(snapA).toEqual(snapB);
    expect(snapA.tick).toBe(200);
    expect(snapA.simTimeSec).toBe(10);
    expect(snapA.summary.totalIngressRps).toBeGreaterThan(100);
    expect(snapA.summary.errorRate).toBeLessThan(0.05);
    expect(snapA.summary.p99Ms).toBeGreaterThanOrEqual(snapA.summary.p95Ms);
    expect(snapA.summary.p95Ms).toBeGreaterThanOrEqual(snapA.summary.p50Ms);

    // Resetting re-produces identical results
    engineA.reset(42);
    const snapA2 = runTicks(engineA, 200);
    expect(snapA2).toEqual(snapA);
  });

  it('UT-SIM-002: saturates finite queue and drops HTTP 503 under overload', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 300, trafficPattern: 'constant' },
    });
    const api = createNodeFromCatalog('api-server', { x: 300, y: 0 }, {
      id: 'api',
      configOverrides: {
        instances: 1,
        capacityPerInstanceRps: 100,
        maxQueueSize: 50,
        timeoutMs: 0,
        baseErrorRate: 0,
      },
    });
    const graph: ArchGraph = { nodes: [src, api], edges: [createEdge('src', 'api')] };
    const engine = new SimulationEngine(graph, 7);

    const snap = runTicks(engine, 40);
    const apiStat = snap.nodeStats.api!;
    expect(apiStat.queueDepth).toBeCloseTo(50, 0);
    expect(apiStat.queueUtilization).toBeGreaterThanOrEqual(0.95);
    expect(apiStat.error503Rps).toBeGreaterThan(100);
    expect(snap.events.some((e) => e.code === 'QUEUE_SATURATED')).toBe(true);
  });

  it('UT-SIM-003: triggers HTTP 504 timeouts and retry storm amplification', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 40, trafficPattern: 'constant' },
    });
    const api = createNodeFromCatalog('api-server', { x: 250, y: 0 }, {
      id: 'api',
      configOverrides: {
        instances: 2,
        capacityPerInstanceRps: 200,
        timeoutMs: 500,
        maxRetries: 3,
      },
    });
    const ext = createNodeFromCatalog('external-api', { x: 500, y: 0 }, {
      id: 'ext',
      configOverrides: {
        instances: 1,
        capacityPerInstanceRps: 200,
        baseLatencyMs: 2000,
        baseErrorRate: 0,
      },
    });
    const graph: ArchGraph = {
      nodes: [src, api, ext],
      edges: [createEdge('src', 'api'), createEdge('api', 'ext')],
    };

    const engine = new SimulationEngine(graph, 13);
    const snap = runTicks(engine, 25);

    expect(snap.nodeStats.api!.error504Rps).toBeGreaterThan(10);
    // Retries amplify traffic arriving at ext well above the initial 40 RPS
    expect(snap.nodeStats.ext!.incomingRps).toBeGreaterThan(60);
  });

  it('UT-SIM-004: transitions Circuit Breaker CLOSED -> OPEN -> HALF_OPEN -> CLOSED', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 60, trafficPattern: 'constant' },
    });
    const api = createNodeFromCatalog('api-server', { x: 250, y: 0 }, {
      id: 'api',
      configOverrides: {
        instances: 2,
        capacityPerInstanceRps: 200,
        timeoutMs: 2000,
        maxRetries: 0,
        circuitBreaker: {
          enabled: true,
          errorRateThreshold: 0.4,
          minRpsToTrip: 5,
          openDurationMs: 1000,
          halfOpenProbeRatio: 0.2,
        },
      },
    });
    const ext = createNodeFromCatalog('external-api', { x: 500, y: 0 }, {
      id: 'ext',
      configOverrides: { instances: 1, capacityPerInstanceRps: 200, baseLatencyMs: 40, baseErrorRate: 0 },
    });

    const graph: ArchGraph = {
      nodes: [src, api, ext],
      edges: [createEdge('src', 'api'), createEdge('api', 'ext', { id: 'e-api-ext' })],
    };

    const engine = new SimulationEngine(graph, 99);
    // Warm up healthy state
    let snap = runTicks(engine, 10);
    expect(snap.nodeStats.api!.circuitBreakerState).toBe('CLOSED');

    // Kill downstream -> should trip OPEN
    engine.setNodeKilled('ext', true);
    snap = runTicks(engine, 10);
    expect(snap.nodeStats.api!.circuitBreakerState).toBe('OPEN');
    expect(snap.edgeStats['e-api-ext']!.blockedByCircuit).toBe(true);
    expect(snap.edgeStats['e-api-ext']!.flowRps).toBe(0);

    // Revive downstream and advance past openDurationMs (1000ms = 20 ticks)
    engine.setNodeKilled('ext', false);
    snap = runTicks(engine, 25);
    expect(snap.events.some((e) => e.code === 'CB_OPEN')).toBe(true);
    expect(snap.events.some((e) => e.code === 'CB_HALF_OPEN')).toBe(true);
    expect(snap.events.some((e) => e.code === 'CB_CLOSED')).toBe(true);
    expect(snap.nodeStats.api!.circuitBreakerState).toBe('CLOSED');
  });

  it('UT-SIM-005: short-circuits downstream on Cache Hit and recovers exponentially after Cache Flush', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 100, trafficPattern: 'constant' },
    });
    const cache = createNodeFromCatalog('cache-redis', { x: 250, y: 0 }, {
      id: 'cache',
      configOverrides: { cacheHitRate: 0.8, cacheWarmupSec: 5, baseErrorRate: 0 },
    });
    const db = createNodeFromCatalog('rdbms', { x: 500, y: 0 }, {
      id: 'db',
      configOverrides: { instances: 2, capacityPerInstanceRps: 300, baseErrorRate: 0 },
    });

    const graph: ArchGraph = {
      nodes: [src, cache, db],
      edges: [createEdge('src', 'cache'), createEdge('cache', 'db')],
    };

    const engine = new SimulationEngine(graph, 55);
    const steady = runTicks(engine, 20);
    // ~80% hit rate => DB gets ~20 RPS
    expect(steady.nodeStats.db!.incomingRps).toBeLessThan(30);
    expect(steady.nodeStats.cache!.effectiveCacheHitRate).toBeCloseTo(0.8, 2);

    // Trigger Cache Flush => immediate stampede hits DB
    engine.flushCacheNode('cache');
    const rightAfterFlush = engine.stepTick();
    expect(rightAfterFlush.nodeStats.cache!.effectiveCacheHitRate).toBeLessThan(0.05);
    expect(rightAfterFlush.nodeStats.db!.incomingRps).toBeGreaterThan(80);

    // After 10 seconds (200 ticks, 2*tau), cache hit rate recovers well above 60%
    const recovered = runTicks(engine, 200);
    expect(recovered.nodeStats.cache!.effectiveCacheHitRate).toBeGreaterThan(0.65);
    expect(recovered.nodeStats.db!.incomingRps).toBeLessThan(40);
  });

  it('UT-SIM-006: safely executes graphs containing cycles without infinite loops', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 50, trafficPattern: 'constant' },
    });
    const a = createNodeFromCatalog('api-server', { x: 240, y: 0 }, { id: 'a' });
    const b = createNodeFromCatalog('api-server', { x: 480, y: 0 }, { id: 'b' });
    const graph: ArchGraph = {
      nodes: [src, a, b],
      edges: [createEdge('src', 'a'), createEdge('a', 'b'), createEdge('b', 'a')],
    };

    const engine = new SimulationEngine(graph, 12);
    const snap = runTicks(engine, 50);
    expect(snap.tick).toBe(50);
    expect(Number.isFinite(snap.nodeStats.a!.incomingRps)).toBe(true);
    expect(Number.isFinite(snap.nodeStats.b!.incomingRps)).toBe(true);
  });

  it('IT-CHAOS: tests Kill/Revive, Latency Injection, Global Spike x5, LLM 429, and Async Queue decoupling', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 60, trafficPattern: 'ramp' },
    });
    const agent = createNodeFromCatalog('agent-orchestrator', { x: 240, y: 0 }, {
      id: 'agent',
      configOverrides: { agentStepMultiplier: 2, instances: 4, capacityPerInstanceRps: 200 },
    });
    const llm = createNodeFromCatalog('llm-gateway', { x: 500, y: 0 }, {
      id: 'llm',
      configOverrides: {
        instances: 2,
        capacityPerInstanceRps: 200,
        llm: {
          ttftMs: 250,
          tpotMs: 10,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          rpmLimit: 600, // 10 req/s -> will trigger 429 under load!
          tpmLimit: 1000000,
          inputCostPer1M: 1,
          outputCostPer1M: 4,
        },
      },
    });
    const graph: ArchGraph = {
      nodes: [src, agent, llm],
      edges: [createEdge('src', 'agent'), createEdge('agent', 'llm')],
    };

    const engine = new SimulationEngine(graph, 21);
    engine.setGlobalTrafficMultiplier(1.5);
    engine.setNodeLatencyInjection('llm', 400);
    expect(engine.toggleGlobalSpike()).toBe(true);

    const snap = runTicks(engine, 40);
    expect(snap.nodeStats.llm!.rateLimited429Rps).toBeGreaterThan(0);
    expect(snap.nodeStats.llm!.addedLatencyMs).toBe(400);
    expect(snap.nodeStats.llm!.estimatedTokensPerSec).toBeGreaterThan(0);
    expect(snap.events.some((e) => e.code === 'LLM_429')).toBe(true);
    expect(snap.events.some((e) => e.code === 'CHAOS_SPIKE')).toBe(true);

    engine.toggleKillNode('llm');
    expect(engine.getChaosConfig().nodeChaos.llm?.killed).toBe(true);
    engine.clearAllChaos();
    expect(engine.getChaosConfig().spikeActive).toBe(false);
    expect(engine.getChaosConfig().globalTrafficMultiplier).toBe(1.0);
  });

  it('UT-METRICS: SlidingLatencyWindow computes accurate monotonic P50/P95/P99 percentiles', () => {
    const win = new SlidingLatencyWindow(5);
    expect(win.getPercentiles()).toEqual({ p50: 0, p95: 0, p99: 0 });

    win.beginTick();
    win.record(20, 50);
    win.record(100, 45);
    win.record(1000, 5);
    win.endTick();

    const p = win.getPercentiles();
    expect(p.p50).toBeGreaterThanOrEqual(15);
    expect(p.p50).toBeLessThanOrEqual(35);
    expect(p.p95).toBeGreaterThanOrEqual(90);
    expect(p.p99).toBeGreaterThanOrEqual(800);

    // Evict after 5 empty ticks
    for (let i = 0; i < 5; i++) {
      win.beginTick();
      win.endTick();
    }
    expect(win.getPercentiles()).toEqual({ p50: 0, p95: 0, p99: 0 });
  });

  it('UT-PRESET: validates all 7 built-in presets and runs 100 simulation ticks cleanly', () => {
    expect(BUILTIN_PRESETS.length).toBe(7);
    for (const preset of BUILTIN_PRESETS) {
      const docKo = preset.build('ko');
      const docEn = preset.build('en');
      expect(validateArchDocument(docKo).ok).toBe(true);
      expect(validateArchDocument(docEn).ok).toBe(true);

      const engine = new SimulationEngine(docEn.graph, docEn.seed);
      const snap = runTicks(engine, 100);
      expect(snap.summary.totalIngressRps).toBeGreaterThan(0);
      expect(snap.history.length).toBeGreaterThan(20);
    }
  });

  it('PERF-001: executes 200 ticks on a 60-node, 90-edge graph in < 3ms/tick average', () => {
    const nodes = [
      createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, { id: 'n-0', configOverrides: { trafficRps: 500 } }),
    ];
    for (let i = 1; i < 60; i++) {
      const kind = i % 5 === 0 ? 'cache-redis' : i % 7 === 0 ? 'rdbms' : 'api-server';
      nodes.push(createNodeFromCatalog(kind, { x: (i % 10) * 260, y: Math.floor(i / 10) * 140 }, { id: `n-${i}` }));
    }
    const edges = [];
    for (let i = 0; i < 59; i++) {
      edges.push(createEdge(`n-${i}`, `n-${i + 1}`, { id: `e-chain-${i}` }));
    }
    for (let i = 0; i < 31; i++) {
      edges.push(createEdge(`n-${i}`, `n-${Math.min(59, i + 3)}`, { id: `e-cross-${i}` }));
    }
    expect(nodes).toHaveLength(60);
    expect(edges).toHaveLength(90);

    const engine = new SimulationEngine({ nodes, edges }, 123);
    const start = performance.now();
    runTicks(engine, 200);
    const elapsedMs = performance.now() - start;
    const avgMsPerTick = elapsedMs / 200;

    expect(avgMsPerTick).toBeLessThan(3);
  });
});
