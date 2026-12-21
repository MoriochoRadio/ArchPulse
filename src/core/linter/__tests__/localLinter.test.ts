import { describe, expect, it } from 'vitest';
import {
  createEdge,
  createNodeFromCatalog,
  lintArchitecture,
  LocalRuleLinter,
  SimulationEngine,
  type ArchGraph,
} from '../../index';

const hasRule = (graph: ArchGraph, ruleId: string, snap?: ReturnType<SimulationEngine['stepTick']>) =>
  lintArchitecture(graph, snap).issues.some((i) => i.ruleId === ruleId);

describe('12-Rule Local Architecture Linter (UT-LINT-001 ~ UT-LINT-012)', () => {
  it('UT-LINT-001 (AP-001): detects single-instance SPOF and passes with 2+ instances', () => {
    const db1 = createNodeFromCatalog('rdbms', { x: 0, y: 0 }, { id: 'db', configOverrides: { instances: 1 } });
    expect(hasRule({ nodes: [db1], edges: [] }, 'AP-001')).toBe(true);

    const db2 = createNodeFromCatalog('rdbms', { x: 0, y: 0 }, { id: 'db', configOverrides: { instances: 2 } });
    expect(hasRule({ nodes: [db2], edges: [] }, 'AP-001')).toBe(false);
  });

  it('UT-LINT-002 (AP-002): detects timeoutMs=0 before External/LLM and passes when timeout configured', () => {
    const apiBad = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'api', configOverrides: { timeoutMs: 0 } });
    const ext = createNodeFromCatalog('external-api', { x: 240, y: 0 }, { id: 'ext' });
    expect(hasRule({ nodes: [apiBad, ext], edges: [createEdge('api', 'ext')] }, 'AP-002')).toBe(true);

    const apiGood = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'api', configOverrides: { timeoutMs: 2000 } });
    expect(hasRule({ nodes: [apiGood, ext], edges: [createEdge('api', 'ext')] }, 'AP-002')).toBe(false);
  });

  it('UT-LINT-003 (AP-003): detects missing Circuit Breaker before External/LLM and passes when enabled', () => {
    const apiOff = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'api' });
    const llm = createNodeFromCatalog('llm-gateway', { x: 240, y: 0 }, { id: 'llm' });
    expect(hasRule({ nodes: [apiOff, llm], edges: [createEdge('api', 'llm')] }, 'AP-003')).toBe(true);

    const apiOn = createNodeFromCatalog('api-server', { x: 0, y: 0 }, {
      id: 'api',
      configOverrides: {
        circuitBreaker: {
          enabled: true,
          errorRateThreshold: 0.5,
          minRpsToTrip: 5,
          openDurationMs: 5000,
          halfOpenProbeRatio: 0.1,
        },
      },
    });
    expect(hasRule({ nodes: [apiOn, llm], edges: [createEdge('api', 'llm')] }, 'AP-003')).toBe(false);
  });

  it('UT-LINT-004 (AP-004): detects Retry Storm risk (maxRetries>=3 without CB+timeout) and passes when guarded', () => {
    const apiRisky = createNodeFromCatalog('api-server', { x: 0, y: 0 }, {
      id: 'api',
      configOverrides: { maxRetries: 3, timeoutMs: 2000 },
    });
    expect(hasRule({ nodes: [apiRisky], edges: [] }, 'AP-004')).toBe(true);

    const apiSafe = createNodeFromCatalog('api-server', { x: 0, y: 0 }, {
      id: 'api',
      configOverrides: {
        maxRetries: 3,
        timeoutMs: 2000,
        circuitBreaker: {
          enabled: true,
          errorRateThreshold: 0.5,
          minRpsToTrip: 5,
          openDurationMs: 5000,
          halfOpenProbeRatio: 0.1,
        },
      },
    });
    expect(hasRule({ nodes: [apiSafe], edges: [] }, 'AP-004')).toBe(false);
  });

  it('UT-LINT-005 (AP-005): detects directed cycles and passes on clean DAG', () => {
    const a = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'a' });
    const b = createNodeFromCatalog('api-server', { x: 240, y: 0 }, { id: 'b' });
    expect(
      hasRule({ nodes: [a, b], edges: [createEdge('a', 'b'), createEdge('b', 'a')] }, 'AP-005'),
    ).toBe(true);
    expect(hasRule({ nodes: [a, b], edges: [createEdge('a', 'b')] }, 'AP-005')).toBe(false);
  });

  it('UT-LINT-006 (AP-006): flags direct api-server -> rdbms without Redis and passes when Redis is upstream', () => {
    const api = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'api' });
    const db = createNodeFromCatalog('rdbms', { x: 300, y: 0 }, { id: 'db' });
    expect(hasRule({ nodes: [api, db], edges: [createEdge('api', 'db')] }, 'AP-006')).toBe(true);

    const redis = createNodeFromCatalog('cache-redis', { x: 150, y: 0 }, { id: 'redis' });
    expect(
      hasRule(
        { nodes: [api, redis, db], edges: [createEdge('api', 'redis'), createEdge('redis', 'db')] },
        'AP-006',
      ),
    ).toBe(false);
  });

  it('UT-LINT-007 (AP-007): flags LLM Gateway without Semantic Cache and passes when Semantic Cache precedes it', () => {
    const api = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'api' });
    const llm = createNodeFromCatalog('llm-gateway', { x: 300, y: 0 }, { id: 'llm' });
    expect(hasRule({ nodes: [api, llm], edges: [createEdge('api', 'llm')] }, 'AP-007')).toBe(true);

    const sc = createNodeFromCatalog('semantic-cache', { x: 150, y: 0 }, { id: 'sc' });
    expect(
      hasRule(
        { nodes: [api, sc, llm], edges: [createEdge('api', 'sc'), createEdge('sc', 'llm')] },
        'AP-007',
      ),
    ).toBe(false);
  });

  it('UT-LINT-008 (AP-008): flags unprotected Agent amplification >=3x and passes with upstream API Gateway', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, { id: 'src' });
    const agent = createNodeFromCatalog('agent-orchestrator', { x: 240, y: 0 }, {
      id: 'agent',
      configOverrides: { agentStepMultiplier: 3 },
    });
    const llm = createNodeFromCatalog('llm-gateway', { x: 480, y: 0 }, { id: 'llm' });
    expect(
      hasRule(
        { nodes: [src, agent, llm], edges: [createEdge('src', 'agent'), createEdge('agent', 'llm')] },
        'AP-008',
      ),
    ).toBe(true);

    const gw = createNodeFromCatalog('api-gateway', { x: 120, y: 0 }, { id: 'gw' });
    expect(
      hasRule(
        {
          nodes: [src, gw, agent, llm],
          edges: [createEdge('src', 'gw'), createEdge('gw', 'agent'), createEdge('agent', 'llm')],
        },
        'AP-008',
      ),
    ).toBe(false);
  });

  it('UT-LINT-009 (AP-009): flags orphan unreachable nodes and passes when all nodes are connected', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, { id: 'src' });
    const api = createNodeFromCatalog('api-server', { x: 240, y: 0 }, { id: 'api' });
    const orphan = createNodeFromCatalog('rdbms', { x: 500, y: 200 }, { id: 'orphan' });

    expect(
      hasRule({ nodes: [src, api, orphan], edges: [createEdge('src', 'api')] }, 'AP-009'),
    ).toBe(true);
    expect(
      hasRule(
        { nodes: [src, api, orphan], edges: [createEdge('src', 'api'), createEdge('api', 'orphan')] },
        'AP-009',
      ),
    ).toBe(false);
  });

  it('UT-LINT-010 (AP-010): detects dynamic queue saturation/503 drops and passes when capacity is ample', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 300 },
    });
    const tightApi = createNodeFromCatalog('api-server', { x: 240, y: 0 }, {
      id: 'api',
      configOverrides: { instances: 1, capacityPerInstanceRps: 80, maxQueueSize: 40 },
    });
    const tightGraph: ArchGraph = { nodes: [src, tightApi], edges: [createEdge('src', 'api')] };
    const engTight = new SimulationEngine(tightGraph, 1);
    let snap = engTight.stepTick();
    for (let i = 0; i < 30; i++) snap = engTight.stepTick();
    expect(hasRule(tightGraph, 'AP-010', snap)).toBe(true);

    const ampleApi = createNodeFromCatalog('api-server', { x: 240, y: 0 }, {
      id: 'api',
      configOverrides: { instances: 4, capacityPerInstanceRps: 250, maxQueueSize: 400 },
    });
    const ampleGraph: ArchGraph = { nodes: [src, ampleApi], edges: [createEdge('src', 'api')] };
    const engAmple = new SimulationEngine(ampleGraph, 1);
    let snapOk = engAmple.stepTick();
    for (let i = 0; i < 30; i++) snapOk = engAmple.stepTick();
    expect(hasRule(ampleGraph, 'AP-010', snapOk)).toBe(false);
  });

  it('UT-LINT-011 (AP-011): detects dynamic LLM HTTP 429 throttling > 5% and passes within RPM/TPM quota', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 30 },
    });
    const tightLlm = createNodeFromCatalog('llm-gateway', { x: 240, y: 0 }, {
      id: 'llm',
      configOverrides: {
        instances: 2,
        capacityPerInstanceRps: 100,
        llm: {
          ttftMs: 200,
          tpotMs: 5,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          rpmLimit: 600, // 10 RPS cap < 30 RPS
          tpmLimit: 2000000,
          inputCostPer1M: 1,
          outputCostPer1M: 4,
        },
      },
    });
    const badGraph: ArchGraph = { nodes: [src, tightLlm], edges: [createEdge('src', 'llm')] };
    const eng1 = new SimulationEngine(badGraph, 5);
    let snap1 = eng1.stepTick();
    for (let i = 0; i < 30; i++) snap1 = eng1.stepTick();
    expect(hasRule(badGraph, 'AP-011', snap1)).toBe(true);

    const roomyLlm = createNodeFromCatalog('llm-gateway', { x: 240, y: 0 }, {
      id: 'llm',
      configOverrides: {
        instances: 2,
        capacityPerInstanceRps: 100,
        llm: {
          ...tightLlm.config.llm!,
          rpmLimit: 6000,
          tpmLimit: 10000000,
        },
      },
    });
    const okGraph: ArchGraph = { nodes: [src, roomyLlm], edges: [createEdge('src', 'llm')] };
    const eng2 = new SimulationEngine(okGraph, 5);
    let snap2 = eng2.stepTick();
    for (let i = 0; i < 30; i++) snap2 = eng2.stepTick();
    expect(hasRule(okGraph, 'AP-011', snap2)).toBe(false);
  });

  it('UT-LINT-012 (AP-012): detects synchronous blocking api-server -> slow worker and passes when async', () => {
    const api = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'api' });
    const worker = createNodeFromCatalog('worker-service', { x: 260, y: 0 }, {
      id: 'wrk',
      configOverrides: { baseLatencyMs: 180 },
    });
    expect(
      hasRule({ nodes: [api, worker], edges: [createEdge('api', 'wrk', { mode: 'sync' })] }, 'AP-012'),
    ).toBe(true);
    expect(
      hasRule({ nodes: [api, worker], edges: [createEdge('api', 'wrk', { mode: 'async' })] }, 'AP-012'),
    ).toBe(false);

    // Verify ArchitectureAdvisor interface implementation (ADR-003)
    const advisor = new LocalRuleLinter();
    expect(advisor.name).toContain('Local Rule Linter');
    const report = advisor.analyze({ nodes: [api, worker], edges: [createEdge('api', 'wrk', { mode: 'async' })] });
    expect(report.score).toBe(100);
    expect(report.issues).toHaveLength(0);
  });
});
