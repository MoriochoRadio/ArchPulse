import { describe, expect, it } from 'vitest';
import {
  applyGraphCommand,
  cloneSubgraphForPaste,
  createEdge,
  createHistoryState,
  createNodeFromCatalog,
  executeCommandWithHistory,
  pushHistoryEntry,
  redoHistory,
  undoHistory,
  type ArchGraph,
} from '../../index';

const emptyGraph = (): ArchGraph => ({ nodes: [], edges: [] });

describe('Graph Command Engine & Undo/Redo (UT-CMD)', () => {
  it('UT-CMD-001: supports add, move, update, connect, and exact Undo/Redo round-trip', () => {
    const n1 = createNodeFromCatalog('api-gateway', { x: 100, y: 100 }, { id: 'n1' });
    const n2 = createNodeFromCatalog('api-server', { x: 400, y: 100 }, { id: 'n2' });
    const e1 = createEdge('n1', 'n2', { id: 'e1' });

    let graph = emptyGraph();
    let history = createHistoryState();

    const step1 = executeCommandWithHistory(graph, history, { type: 'add-node', node: n1 });
    graph = step1.graph;
    history = step1.history;

    const step2 = executeCommandWithHistory(graph, history, { type: 'add-node', node: n2 });
    graph = step2.graph;
    history = step2.history;

    const step3 = executeCommandWithHistory(graph, history, { type: 'add-edge', edge: e1 });
    graph = step3.graph;
    history = step3.history;

    const step4 = executeCommandWithHistory(graph, history, {
      type: 'move-nodes',
      moves: [{ id: 'n2', to: { x: 520, y: 240 } }],
    });
    graph = step4.graph;
    history = step4.history;

    const step5 = executeCommandWithHistory(graph, history, {
      type: 'update-node',
      id: 'n2',
      patch: { label: 'Checkout API', config: { instances: 4 } },
    });
    graph = step5.graph;
    history = step5.history;

    expect(graph.nodes.find((n) => n.id === 'n2')?.label).toBe('Checkout API');
    expect(graph.nodes.find((n) => n.id === 'n2')?.config.instances).toBe(4);
    expect(graph.nodes.find((n) => n.id === 'n2')?.position).toEqual({ x: 520, y: 240 });

    const finalSnapshot = structuredClone(graph);

    // Undo all 5 commands back to empty graph
    for (let i = 0; i < 5; i++) {
      const undone = undoHistory(graph, history);
      expect(undone.changed).toBe(true);
      graph = undone.graph;
      history = undone.history;
    }
    expect(graph).toEqual(emptyGraph());
    expect(undoHistory(graph, history).changed).toBe(false);

    // Redo all 5 commands back to exact final snapshot
    for (let i = 0; i < 5; i++) {
      const redone = redoHistory(graph, history);
      expect(redone.changed).toBe(true);
      graph = redone.graph;
      history = redone.history;
    }
    expect(graph).toEqual(finalSnapshot);
  });

  it('UT-CMD-002: cascades attached edges on remove-nodes and restores them on Undo', () => {
    const n1 = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, { id: 'n1' });
    const n2 = createNodeFromCatalog('api-server', { x: 300, y: 0 }, { id: 'n2' });
    const n3 = createNodeFromCatalog('rdbms', { x: 600, y: 0 }, { id: 'n3' });
    const initial: ArchGraph = {
      nodes: [n1, n2, n3],
      edges: [createEdge('n1', 'n2', { id: 'e12' }), createEdge('n2', 'n3', { id: 'e23' })],
    };

    const removed = executeCommandWithHistory(initial, createHistoryState(), {
      type: 'remove-nodes',
      nodeIds: ['n2'],
    });
    expect(removed.graph.nodes.map((n) => n.id)).toEqual(['n1', 'n3']);
    expect(removed.graph.edges).toHaveLength(0);

    const restored = undoHistory(removed.graph, removed.history);
    expect(restored.graph).toEqual(initial);
  });

  it('UT-CMD-003: coalesces drag transactions and clones internal subgraph edges on paste', () => {
    const n1 = createNodeFromCatalog('api-server', { x: 100, y: 100 }, { id: 'n1' });
    const n2 = createNodeFromCatalog('cache-redis', { x: 360, y: 100 }, { id: 'n2' });
    const start: ArchGraph = {
      nodes: [n1, n2],
      edges: [createEdge('n1', 'n2', { id: 'e1' })],
    };

    // Simulate multi-frame drag committed as single transaction entry
    const mid = applyGraphCommand(start, {
      type: 'move-nodes',
      moves: [{ id: 'n1', to: { x: 120, y: 110 } }],
    }).graph;
    const end = applyGraphCommand(mid, {
      type: 'move-nodes',
      moves: [{ id: 'n1', to: { x: 200, y: 180 } }],
    }).graph;
    const history = pushHistoryEntry(createHistoryState(), start, end, 'drag-nodes');

    const undone = undoHistory(end, history);
    expect(undone.graph).toEqual(start);

    // Clone subgraph for paste
    const pastedPayload = cloneSubgraphForPaste(start, ['n1', 'n2'], { x: 48, y: 48 });
    expect(pastedPayload.nodes).toHaveLength(2);
    expect(pastedPayload.edges).toHaveLength(1);
    expect(pastedPayload.nodes[0]!.id).not.toBe('n1');
    expect(pastedPayload.nodes[0]!.position).toEqual({ x: 148, y: 148 });
    expect(pastedPayload.edges[0]!.sourceId).toBe(pastedPayload.nodes[0]!.id);
    expect(pastedPayload.edges[0]!.targetId).toBe(pastedPayload.nodes[1]!.id);

    const pasted = executeCommandWithHistory(start, createHistoryState(), {
      type: 'add-subgraph',
      nodes: pastedPayload.nodes,
      edges: pastedPayload.edges,
    });
    expect(pasted.graph.nodes).toHaveLength(4);
    expect(pasted.graph.edges).toHaveLength(2);
  });

  it('UT-CMD-004: enforces max history depth and ignores invalid edge commands', () => {
    let graph = emptyGraph();
    let history = createHistoryState(100);

    for (let i = 0; i < 115; i++) {
      const node = createNodeFromCatalog('api-server', { x: i * 10, y: 0 }, { id: `n-${i}` });
      const res = executeCommandWithHistory(graph, history, { type: 'add-node', node });
      graph = res.graph;
      history = res.history;
    }
    expect(history.past).toHaveLength(100);

    // Self-loop and duplicate edge are rejected cleanly
    const selfLoop = executeCommandWithHistory(graph, history, {
      type: 'add-edge',
      edge: createEdge('n-0', 'n-0', { id: 'bad-self' }),
    });
    expect(selfLoop.changed).toBe(false);

    const validEdge = executeCommandWithHistory(graph, history, {
      type: 'add-edge',
      edge: createEdge('n-0', 'n-1', { id: 'ok-edge' }),
    });
    expect(validEdge.changed).toBe(true);

    const duplicateEdge = executeCommandWithHistory(validEdge.graph, validEdge.history, {
      type: 'add-edge',
      edge: createEdge('n-0', 'n-1', { id: 'dup-edge' }),
    });
    expect(duplicateEdge.changed).toBe(false);
  });

  it('UT-CMD-005: covers edge updates/removals, replace-graph, nested config patches, and no-op guards', () => {
    const llm = createNodeFromCatalog('llm-gateway', { x: 0, y: 0 }, { id: 'llm' });
    const api = createNodeFromCatalog('api-server', { x: 240, y: 0 }, { id: 'api' });
    const edge = createEdge('api', 'llm', { id: 'e-ai' });
    const graph: ArchGraph = { nodes: [api, llm], edges: [edge] };

    // No-op guards
    expect(applyGraphCommand(graph, { type: 'add-node', node: api }).changed).toBe(false);
    expect(applyGraphCommand(graph, { type: 'remove-nodes', nodeIds: [] }).changed).toBe(false);
    expect(applyGraphCommand(graph, { type: 'remove-nodes', nodeIds: ['nonexistent'] }).changed).toBe(false);
    expect(applyGraphCommand(graph, { type: 'move-nodes', moves: [] }).changed).toBe(false);
    expect(
      applyGraphCommand(graph, { type: 'move-nodes', moves: [{ id: 'api', to: { x: 240, y: 0 } }] }).changed,
    ).toBe(false);
    expect(applyGraphCommand(graph, { type: 'update-node', id: 'missing', patch: { label: 'X' } }).changed).toBe(false);
    expect(
      applyGraphCommand(graph, { type: 'add-edge', edge: createEdge('api', 'missing', { id: 'bad' }) }).changed,
    ).toBe(false);
    expect(applyGraphCommand(graph, { type: 'remove-edges', edgeIds: [] }).changed).toBe(false);
    expect(applyGraphCommand(graph, { type: 'remove-edges', edgeIds: ['missing'] }).changed).toBe(false);
    expect(applyGraphCommand(graph, { type: 'update-edge', id: 'missing', patch: { weight: 2 } }).changed).toBe(false);
    expect(applyGraphCommand(graph, { type: 'add-subgraph', nodes: [], edges: [] }).changed).toBe(false);
    expect(applyGraphCommand(graph, { type: 'add-subgraph', nodes: [api], edges: [] }).changed).toBe(false);

    // Nested llm & circuitBreaker updates + notes
    const updatedLlm = applyGraphCommand(graph, {
      type: 'update-node',
      id: 'llm',
      patch: {
        notes: 'Primary inference endpoint',
        config: { llm: { ...llm.config.llm!, ttftMs: 250 } },
      },
    });
    expect(updatedLlm.changed).toBe(true);
    expect(updatedLlm.graph.nodes.find((n) => n.id === 'llm')?.config.llm?.ttftMs).toBe(250);

    const updatedApi = applyGraphCommand(updatedLlm.graph, {
      type: 'update-node',
      id: 'api',
      patch: {
        config: {
          circuitBreaker: { ...api.config.circuitBreaker!, enabled: true },
        },
      },
    });
    expect(updatedApi.graph.nodes.find((n) => n.id === 'api')?.config.circuitBreaker?.enabled).toBe(true);

    // Update & remove edge
    const updatedEdge = applyGraphCommand(updatedApi.graph, {
      type: 'update-edge',
      id: 'e-ai',
      patch: { label: 'Inference', mode: 'async', networkLatencyMs: 15, weight: 0.8 },
    });
    expect(updatedEdge.changed).toBe(true);
    expect(updatedEdge.graph.edges[0]?.mode).toBe('async');

    const removedEdge = applyGraphCommand(updatedEdge.graph, {
      type: 'remove-edges',
      edgeIds: ['e-ai'],
    });
    expect(removedEdge.changed).toBe(true);
    expect(removedEdge.graph.edges).toHaveLength(0);

    // replace-graph & empty redo guard
    const replaced = executeCommandWithHistory(removedEdge.graph, createHistoryState(), {
      type: 'replace-graph',
      graph,
    });
    expect(replaced.changed).toBe(true);
    expect(replaced.graph).toEqual(graph);
    expect(redoHistory(replaced.graph, replaced.history).changed).toBe(false);
  });
});
