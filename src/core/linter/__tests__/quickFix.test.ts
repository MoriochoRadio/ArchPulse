import { describe, expect, it } from 'vitest';
import {
  applyLintQuickFix,
  createEdge,
  createNodeFromCatalog,
  getQuickFixDescriptor,
  lintArchitecture,
  SimulationEngine,
  type ArchGraph,
} from '../../index';

describe('1-Click Linter Quick Fixes (src/core/linter/quickFix.ts)', () => {
  it('resolves AP-001 (SPOF), AP-002 (Timeout), AP-003 (CB), AP-004 (Retry Storm)', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, { id: 'src' });
    const api = createNodeFromCatalog('api-server', { x: 250, y: 0 }, {
      id: 'api',
      configOverrides: {
        instances: 1,
        timeoutMs: 0,
        maxRetries: 4,
        circuitBreaker: {
          enabled: false,
          errorRateThreshold: 0.5,
          minRpsToTrip: 5,
          openDurationMs: 5000,
          halfOpenProbeRatio: 0.1,
        },
      },
    });
    const ext = createNodeFromCatalog('external-api', { x: 500, y: 0 }, { id: 'ext' });
    let graph: ArchGraph = {
      nodes: [src, api, ext],
      edges: [createEdge('src', 'api'), createEdge('api', 'ext')],
    };

    for (const ruleId of ['AP-001', 'AP-002', 'AP-003', 'AP-004'] as const) {
      const report = lintArchitecture(graph);
      const issue = report.issues.find((i) => i.ruleId === ruleId);
      if (!issue) continue;
      expect(getQuickFixDescriptor(issue, graph)).not.toBeNull();
      const fixed = applyLintQuickFix(graph, issue, 'ko');
      expect(fixed).not.toBeNull();
      graph = fixed!.graph;
      const after = lintArchitecture(graph);
      expect(after.issues.some((i) => i.ruleId === ruleId)).toBe(false);
    }
  });

  it('resolves AP-005 (Cycle), AP-006 (Direct RDBMS), AP-007 (LLM Semantic Cache), AP-008 (Agent GW), AP-009 (Orphan), AP-012 (Sync Worker)', () => {
    // AP-005 Cycle
    const a = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'a' });
    const b = createNodeFromCatalog('api-server', { x: 250, y: 0 }, { id: 'b' });
    const cycleGraph: ArchGraph = {
      nodes: [a, b],
      edges: [createEdge('a', 'b'), createEdge('b', 'a')],
    };
    const cycleIssue = lintArchitecture(cycleGraph).issues.find((i) => i.ruleId === 'AP-005')!;
    const cycleFixed = applyLintQuickFix(cycleGraph, cycleIssue, 'en')!;
    expect(lintArchitecture(cycleFixed.graph).issues.some((i) => i.ruleId === 'AP-005')).toBe(false);

    // AP-006 Direct API -> RDBMS -> inserts Redis Cache
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, { id: 'src' });
    const api = createNodeFromCatalog('api-server', { x: 250, y: 0 }, {
      id: 'api',
      configOverrides: { instances: 2 },
    });
    const db = createNodeFromCatalog('rdbms', { x: 500, y: 0 }, {
      id: 'db',
      configOverrides: { instances: 2 },
    });
    const dbGraph: ArchGraph = {
      nodes: [src, api, db],
      edges: [createEdge('src', 'api'), createEdge('api', 'db')],
    };
    const ap006 = lintArchitecture(dbGraph).issues.find((i) => i.ruleId === 'AP-006')!;
    const dbFixed = applyLintQuickFix(dbGraph, ap006, 'ko')!;
    expect(dbFixed.graph.nodes.some((n) => n.kind === 'cache-redis')).toBe(true);
    expect(lintArchitecture(dbFixed.graph).issues.some((i) => i.ruleId === 'AP-006')).toBe(false);

    // AP-007 & AP-008: Agent -> LLM without API Gateway or Semantic Cache
    const agent = createNodeFromCatalog('agent-orchestrator', { x: 250, y: 0 }, {
      id: 'agent',
      configOverrides: { agentStepMultiplier: 4, timeoutMs: 15000 },
    });
    const llm = createNodeFromCatalog('llm-gateway', { x: 500, y: 0 }, { id: 'llm' });
    let aiGraph: ArchGraph = {
      nodes: [src, agent, llm],
      edges: [createEdge('src', 'agent'), createEdge('agent', 'llm')],
    };
    const ap007 = lintArchitecture(aiGraph).issues.find((i) => i.ruleId === 'AP-007')!;
    aiGraph = applyLintQuickFix(aiGraph, ap007, 'ko')!.graph;
    expect(aiGraph.nodes.some((n) => n.kind === 'semantic-cache')).toBe(true);
    expect(lintArchitecture(aiGraph).issues.some((i) => i.ruleId === 'AP-007')).toBe(false);

    const ap008 = lintArchitecture(aiGraph).issues.find((i) => i.ruleId === 'AP-008')!;
    aiGraph = applyLintQuickFix(aiGraph, ap008, 'ko')!.graph;
    expect(aiGraph.nodes.some((n) => n.kind === 'api-gateway')).toBe(true);
    expect(lintArchitecture(aiGraph).issues.some((i) => i.ruleId === 'AP-008')).toBe(false);

    // AP-009 Orphan auto-wire
    const orphan = createNodeFromCatalog('nosql-db', { x: 600, y: 300 }, { id: 'orphan' });
    const orphanGraph: ArchGraph = {
      nodes: [src, api, orphan],
      edges: [createEdge('src', 'api')],
    };
    const ap009 = lintArchitecture(orphanGraph).issues.find((i) => i.ruleId === 'AP-009')!;
    const orphanFixed = applyLintQuickFix(orphanGraph, ap009, 'en')!;
    expect(lintArchitecture(orphanFixed.graph).issues.some((i) => i.ruleId === 'AP-009')).toBe(false);

    // AP-012 Sync Worker -> inserts Async Message Queue
    const worker = createNodeFromCatalog('worker-service', { x: 500, y: 0 }, {
      id: 'wrk',
      configOverrides: { baseLatencyMs: 220 },
    });
    const workerGraph: ArchGraph = {
      nodes: [src, api, worker],
      edges: [createEdge('src', 'api'), createEdge('api', 'wrk', { mode: 'sync' })],
    };
    const ap012 = lintArchitecture(workerGraph).issues.find((i) => i.ruleId === 'AP-012')!;
    const workerFixed = applyLintQuickFix(workerGraph, ap012, 'ko')!;
    expect(workerFixed.graph.nodes.some((n) => n.kind === 'message-queue')).toBe(true);
    expect(lintArchitecture(workerFixed.graph).issues.some((i) => i.ruleId === 'AP-012')).toBe(false);
  });

  it('resolves runtime dynamic rules AP-010 (Bottleneck Scale) and AP-011 (LLM 429)', () => {
    const src = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'src',
      configOverrides: { trafficRps: 600 },
    });
    const api = createNodeFromCatalog('api-server', { x: 250, y: 0 }, {
      id: 'api',
      configOverrides: { instances: 1, capacityPerInstanceRps: 100, maxQueueSize: 50 },
    });
    const llm = createNodeFromCatalog('llm-gateway', { x: 500, y: 0 }, {
      id: 'llm',
      configOverrides: {
        llm: {
          ttftMs: 200,
          tpotMs: 10,
          avgInputTokens: 800,
          avgOutputTokens: 200,
          rpmLimit: 300,
          tpmLimit: 300_000,
          inputCostPer1M: 1,
          outputCostPer1M: 4,
        },
      },
    });
    const graph: ArchGraph = {
      nodes: [src, api, llm],
      edges: [createEdge('src', 'api'), createEdge('api', 'llm')],
    };

    const engine = new SimulationEngine(graph, 42);
    let snap = engine.getSnapshot();
    for (let i = 0; i < 40; i++) snap = engine.stepTick();

    const report = lintArchitecture(graph, snap);
    const ap010 = report.issues.find((i) => i.ruleId === 'AP-010');
    expect(ap010).toBeDefined();
    const scaled = applyLintQuickFix(graph, ap010!, 'ko')!;
    expect(scaled.graph.nodes.find((n) => n.id === 'api')!.config.instances).toBeGreaterThan(1);

    const ap011 = report.issues.find((i) => i.ruleId === 'AP-011');
    expect(ap011).toBeDefined();
    expect(getQuickFixDescriptor(ap011!, graph)?.labelEn).toContain('Semantic Cache');
    const fixedLlm1 = applyLintQuickFix(graph, ap011!, 'en')!;
    expect(fixedLlm1.graph.nodes.some((n) => n.kind === 'semantic-cache')).toBe(true);

    // When semantic-cache already exists, AP-011 doubles LLM quotas instead
    expect(getQuickFixDescriptor(ap011!, fixedLlm1.graph)?.labelEn).toContain('Quotas');
    const fixedLlm2 = applyLintQuickFix(fixedLlm1.graph, ap011!, 'en')!;
    expect(fixedLlm2.graph.nodes.find((n) => n.id === 'llm')!.config.llm!.rpmLimit).toBe(600);
  });
});
