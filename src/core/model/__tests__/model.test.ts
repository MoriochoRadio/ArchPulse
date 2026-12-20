import { describe, expect, it } from 'vitest';
import {
  ARCH_SCHEMA_VERSION,
  NODE_CATALOG,
  createEdge,
  createEmptyDocument,
  createNodeFromCatalog,
  createStarterDocument,
  getCatalogEntry,
  parseDocumentJson,
  serializeDocument,
  validateArchDocument,
  validateArchGraph,
} from '../../index';

describe('Domain Model & 17-Node Catalog (UT-MODEL)', () => {
  it('UT-MODEL-001: defines all 17 unique infrastructure and AI nodes with valid defaults', () => {
    expect(NODE_CATALOG).toHaveLength(17);
    const kinds = new Set(NODE_CATALOG.map((entry) => entry.kind));
    expect(kinds.size).toBe(17);

    for (const entry of NODE_CATALOG) {
      expect(getCatalogEntry(entry.kind)).toBe(entry);
      expect(entry.defaultConfig.instances).toBeGreaterThanOrEqual(1);
      expect(entry.defaultConfig.capacityPerInstanceRps).toBeGreaterThanOrEqual(0);
      expect(entry.defaultConfig.baseLatencyMs).toBeGreaterThanOrEqual(0);
      expect(entry.defaultConfig.baseErrorRate).toBeGreaterThanOrEqual(0);
      expect(entry.defaultConfig.baseErrorRate).toBeLessThanOrEqual(1);
    }

    const aiNodes = NODE_CATALOG.filter((e) => e.category === 'ai');
    expect(aiNodes.map((n) => n.kind)).toEqual([
      'llm-gateway',
      'semantic-cache',
      'vector-db',
      'agent-orchestrator',
    ]);
  });

  it('UT-MODEL-002: isolates cloned config objects per node instance', () => {
    const a = createNodeFromCatalog('llm-gateway', { x: 100, y: 200 }, { id: 'llm-a' });
    const b = createNodeFromCatalog('llm-gateway', { x: 300, y: 200 }, { id: 'llm-b' });

    a.config.instances = 5;
    a.config.llm!.rpmLimit = 9999;

    expect(b.config.instances).toBe(1);
    expect(b.config.llm!.rpmLimit).toBe(1800);
  });

  it('UT-MODEL-003: creates valid starter and empty documents', () => {
    const starter = createStarterDocument('ko');
    expect(validateArchDocument(starter).ok).toBe(true);
    expect(starter.graph.nodes.length).toBe(7);
    expect(starter.graph.edges.length).toBe(6);

    const empty = createEmptyDocument('en');
    expect(validateArchDocument(empty).ok).toBe(true);
    expect(empty.graph.nodes).toHaveLength(0);
  });
});

describe('Schema Validator & JSON Serialization (UT-IO-001, NFR-005)', () => {
  it('performs lossless JSON round-trip for a valid ArchDocument', () => {
    const doc = createStarterDocument('en');
    const serialized = serializeDocument(doc);
    const parsed = parseDocumentJson(serialized);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value).toEqual(doc);
    }
  });

  it('returns structured errors for malformed JSON syntax without throwing', () => {
    const result = parseDocumentJson('{ invalid json');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]?.path).toBe('$');
      expect(result.errors[0]?.message).toContain('JSON parse failed');
    }
  });

  it('rejects unsupported schemaVersion, unknown node kinds, duplicate ids, and dangling/self-loop edges', () => {
    const doc = createStarterDocument('en');
    const brokenVersion = { ...doc, schemaVersion: '9.9.9' };
    expect(validateArchDocument(brokenVersion).ok).toBe(false);

    const nodeA = createNodeFromCatalog('api-server', { x: 0, y: 0 }, { id: 'a' });
    const badGraph = {
      nodes: [
        nodeA,
        { ...nodeA, id: 'a' }, // duplicate
        { ...nodeA, id: 'b', kind: 'non-existent-kind' },
      ],
      edges: [
        createEdge('a', 'a', { id: 'self-loop' }),
        createEdge('a', 'missing-target', { id: 'dangling' }),
      ],
    };

    const graphResult = validateArchGraph(badGraph);
    expect(graphResult.ok).toBe(false);
    if (!graphResult.ok) {
      const messages = graphResult.errors.map((e) => e.message).join(' | ');
      expect(messages).toContain('Duplicate node id');
      expect(messages).toContain('Unsupported node kind');
      expect(messages).toContain('Self-loop');
      expect(messages).toContain('Unknown targetId');
    }

    expect(ARCH_SCHEMA_VERSION).toBe('1.0.0');
  });

  it('validates all node, edge, graph, and document boundary error branches', () => {
    // Unknown catalog kind throws explicitly
    expect(() => getCatalogEntry('invalid-kind' as never)).toThrow('Unknown node kind');

    // Non-object root and missing document metadata
    expect(validateArchDocument(null).ok).toBe(false);
    expect(validateArchDocument([]).ok).toBe(false);
    const badDoc = validateArchDocument({
      schemaVersion: ARCH_SCHEMA_VERSION,
      id: '',
      name: '   ',
      seed: Number.NaN,
      graph: 'not-an-object',
    });
    expect(badDoc.ok).toBe(false);

    // Non-array nodes/edges
    expect(validateArchGraph({ nodes: 'bad', edges: 'bad' }).ok).toBe(false);

    // Node field-level invalid values
    const baseNode = createNodeFromCatalog('api-server', { x: 10, y: 20 }, {
      id: 'n-valid',
      configOverrides: {
        circuitBreaker: {
          enabled: true,
          errorRateThreshold: 0.4,
          minRpsToTrip: 10,
          openDurationMs: 3000,
          halfOpenProbeRatio: 0.2,
        },
      },
    });
    const badNodesGraph = validateArchGraph({
      nodes: [
        'not-an-object',
        {
          id: '',
          kind: 'api-server',
          label: '',
          position: { x: Number.NaN, y: 0 },
          config: null,
        },
        {
          id: 'bad-cfg',
          kind: 'api-server',
          label: 'Bad Config',
          position: { x: 0, y: 0 },
          config: {
            instances: 0,
            capacityPerInstanceRps: -1,
            baseLatencyMs: -5,
            maxQueueSize: -10,
            timeoutMs: -1,
            baseErrorRate: 1.5,
            monthlyCostPerInstanceUsd: -20,
          },
        },
        baseNode,
      ],
      edges: [
        'not-an-object',
        {
          id: '',
          sourceId: 'missing-src',
          targetId: 'n-valid',
          weight: 0,
          networkLatencyMs: -2,
          mode: 'invalid-mode',
        },
      ],
    });
    expect(badNodesGraph.ok).toBe(false);
    if (!badNodesGraph.ok) {
      expect(badNodesGraph.errors.length).toBeGreaterThanOrEqual(12);
    }

    // Duplicate edge IDs & optional edge fields
    const n2 = createNodeFromCatalog('rdbms', { x: 300, y: 20 }, { id: 'n-db' });
    const dupEdges = validateArchGraph({
      nodes: [baseNode, n2],
      edges: [
        createEdge('n-valid', 'n-db', { id: 'e-dup', label: 'SQL', retryOnError: true }),
        createEdge('n-valid', 'n-db', { id: 'e-dup' }),
      ],
    });
    expect(dupEdges.ok).toBe(false);
    if (!dupEdges.ok) {
      expect(dupEdges.errors.some((e) => e.message.includes('Duplicate edge id'))).toBe(true);
    }

    // Optional metadata defaults (missing createdAt/updatedAt, notes present)
    const minimalDoc = validateArchDocument({
      schemaVersion: ARCH_SCHEMA_VERSION,
      id: 'doc-min',
      name: 'Minimal',
      description: 'Desc',
      seed: 12.8,
      graph: {
        nodes: [{ ...baseNode, notes: 'Critical service' }, n2],
        edges: [createEdge('n-valid', 'n-db', { id: 'e-1', label: 'Query', retryOnError: true })],
      },
    });
    expect(minimalDoc.ok).toBe(true);
    if (minimalDoc.ok) {
      expect(minimalDoc.value.seed).toBe(12);
      expect(minimalDoc.value.graph.nodes[0]?.notes).toBe('Critical service');
    }
  });
});
