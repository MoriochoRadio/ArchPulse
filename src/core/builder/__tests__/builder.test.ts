import { describe, expect, it } from 'vitest';
import {
  buildDocumentFromWizard,
  computeQuickAddSubgraph,
  createNodeFromCatalog,
  getDefaultGoalsForArchetype,
  getRecommendedNextKinds,
  lintArchitecture,
  NODE_CATALOG,
  SimulationEngine,
  summarizeWizardBlueprint,
  validateArchDocument,
  type ArchGraph,
  type ServiceArchetype,
  type TrafficScale,
} from '../../index';

describe('Architecture Builder Wizard (src/core/builder/wizard.ts)', () => {
  const archetypes: ServiceArchetype[] = ['web-app', 'ecommerce', 'ai-assistant', 'content-media'];
  const scales: TrafficScale[] = ['small', 'medium', 'large'];

  it('builds valid, simulation-healthy blueprints across all 12 archetype x scale combinations', () => {
    for (const archetype of archetypes) {
      for (const scale of scales) {
        const goals = getDefaultGoalsForArchetype(archetype);
        const doc = buildDocumentFromWizard({ archetype, scale, goals }, 'ko');
        const validation = validateArchDocument(doc);
        expect(validation.ok, `${archetype}/${scale} schema valid`).toBe(true);
        expect(doc.graph.nodes.length).toBeGreaterThanOrEqual(4);
        expect(doc.graph.edges.length).toBeGreaterThanOrEqual(3);

        // Run simulation for 40 ticks (2.0s) and verify healthy baseline traffic
        const engine = new SimulationEngine(doc.graph, doc.seed);
        let snap = engine.getSnapshot();
        for (let i = 0; i < 40; i++) {
          snap = engine.stepTick();
        }
        expect(snap.summary.totalIngressRps).toBeGreaterThan(20);
        expect(
          snap.summary.errorRate,
          `${archetype}/${scale} baseline error rate should stay < 5%`,
        ).toBeLessThan(0.05);

        // Default wizard output should have 0 static linter errors
        const lint = lintArchitecture(doc.graph, snap);
        expect(lint.errorCount, `${archetype}/${scale} should have 0 lint errors`).toBe(0);
      }
    }
  });

  it('supports disabling caches/HA and adding direct AI features + customName + EN locale', () => {
    const summary = summarizeWizardBlueprint(
      {
        archetype: 'web-app',
        scale: 'medium',
        customName: 'Custom Startup API',
        goals: {
          fastRead: false,
          asyncJobs: true,
          highAvailability: false,
          aiFeatures: true,
          aiCostSaving: false,
        },
      },
      'en',
    );

    expect(summary.doc.name).toBe('Custom Startup API');
    expect(summary.nodeCount).toBe(summary.doc.graph.nodes.length);
    expect(summary.edgeCount).toBe(summary.doc.graph.edges.length);
    expect(summary.estMonthlyInfraUsd).toBeGreaterThan(0);
    expect(summary.targetRps).toBe(140);
    expect(summary.flowLabels.length).toBe(summary.nodeCount);
    expect(summary.doc.graph.nodes.some((n) => n.kind === 'llm-gateway')).toBe(true);
    expect(summary.doc.graph.nodes.some((n) => n.kind === 'semantic-cache')).toBe(false);
    expect(summary.doc.graph.nodes.some((n) => n.kind === 'message-queue')).toBe(true);
  });
});

describe('Node Quick-Add Recommendations (src/core/builder/recommendations.ts)', () => {
  it('provides non-empty valid next-hop recommendations for all 17 node kinds', () => {
    const validKinds = new Set(NODE_CATALOG.map((c) => c.kind));
    for (const entry of NODE_CATALOG) {
      const recs = getRecommendedNextKinds(entry.kind);
      expect(recs.length).toBeGreaterThanOrEqual(2);
      for (const r of recs) {
        expect(validKinds.has(r)).toBe(true);
      }
    }
  });

  it('computes overlap-free placement and smart sync/async wiring', () => {
    const src = createNodeFromCatalog('api-server', { x: 100, y: 200 }, { id: 'api-1', locale: 'en' });
    const graph: ArchGraph = { nodes: [src], edges: [] };

    const first = computeQuickAddSubgraph(graph, src.id, 'cache-redis', 'en');
    expect(first).not.toBeNull();
    expect(first!.edge.sourceId).toBe(src.id);
    expect(first!.edge.targetId).toBe(first!.node.id);
    expect(first!.edge.mode).toBe('sync');
    expect(first!.node.position.x).toBeGreaterThan(src.position.x);

    // Add first node and attach a second branch (message-queue -> async mode, staggered Y)
    const graph2: ArchGraph = {
      nodes: [...graph.nodes, first!.node],
      edges: [first!.edge],
    };
    const second = computeQuickAddSubgraph(graph2, src.id, 'message-queue', 'en');
    expect(second).not.toBeNull();
    expect(second!.edge.mode).toBe('async');
    expect(second!.node.position.y).not.toBe(first!.node.position.y);

    // Non-existent source returns null
    expect(computeQuickAddSubgraph(graph2, 'missing-id', 'rdbms', 'en')).toBeNull();
  });
});
