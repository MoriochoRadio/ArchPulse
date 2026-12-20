import { cloneNodeConfig, generateId } from '../model/catalog';
import type { ArchEdge, ArchGraph, ArchNode, Point } from '../model/types';
import type { CommandHistoryState, GraphCommand } from './types';

export const DEFAULT_HISTORY_MAX_DEPTH = 100;

export function cloneGraph(graph: ArchGraph): ArchGraph {
  return {
    nodes: graph.nodes.map((node) => ({
      ...node,
      position: { ...node.position },
      config: cloneNodeConfig(node.config),
    })),
    edges: graph.edges.map((edge) => ({ ...edge })),
  };
}

export function applyGraphCommand(graph: ArchGraph, command: GraphCommand): { graph: ArchGraph; changed: boolean } {
  switch (command.type) {
    case 'add-node': {
      if (graph.nodes.some((n) => n.id === command.node.id)) {
        return { graph, changed: false };
      }
      const nextNode: ArchNode = {
        ...command.node,
        position: { ...command.node.position },
        config: cloneNodeConfig(command.node.config),
      };
      return {
        graph: {
          nodes: [...graph.nodes, nextNode],
          edges: graph.edges,
        },
        changed: true,
      };
    }

    case 'remove-nodes': {
      if (command.nodeIds.length === 0) return { graph, changed: false };
      const removeSet = new Set(command.nodeIds);
      const nextNodes = graph.nodes.filter((n) => !removeSet.has(n.id));
      if (nextNodes.length === graph.nodes.length) {
        return { graph, changed: false };
      }
      const nextEdges = graph.edges.filter(
        (e) => !removeSet.has(e.sourceId) && !removeSet.has(e.targetId),
      );
      return {
        graph: { nodes: nextNodes, edges: nextEdges },
        changed: true,
      };
    }

    case 'move-nodes': {
      if (command.moves.length === 0) return { graph, changed: false };
      const moveMap = new Map<string, Point>(command.moves.map((m) => [m.id, m.to]));
      let changed = false;
      const nextNodes = graph.nodes.map((node) => {
        const target = moveMap.get(node.id);
        if (!target) return node;
        if (target.x === node.position.x && target.y === node.position.y) return node;
        changed = true;
        return {
          ...node,
          position: { x: target.x, y: target.y },
        };
      });
      return changed ? { graph: { nodes: nextNodes, edges: graph.edges }, changed: true } : { graph, changed: false };
    }

    case 'update-node': {
      let changed = false;
      const nextNodes = graph.nodes.map((node) => {
        if (node.id !== command.id) return node;
        changed = true;
        const baseCfg = cloneNodeConfig(node.config);
        const mergedCfg = command.patch.config
          ? {
              ...baseCfg,
              ...command.patch.config,
              circuitBreaker:
                command.patch.config.circuitBreaker !== undefined
                  ? { ...command.patch.config.circuitBreaker }
                  : baseCfg.circuitBreaker,
              llm:
                command.patch.config.llm !== undefined
                  ? { ...command.patch.config.llm }
                  : baseCfg.llm,
            }
          : baseCfg;

        return {
          ...node,
          label: command.patch.label !== undefined ? command.patch.label : node.label,
          notes: command.patch.notes !== undefined ? command.patch.notes : node.notes,
          config: mergedCfg,
        };
      });
      return changed ? { graph: { nodes: nextNodes, edges: graph.edges }, changed: true } : { graph, changed: false };
    }

    case 'add-edge': {
      const { edge } = command;
      if (edge.sourceId === edge.targetId) return { graph, changed: false };
      const hasSource = graph.nodes.some((n) => n.id === edge.sourceId);
      const hasTarget = graph.nodes.some((n) => n.id === edge.targetId);
      if (!hasSource || !hasTarget) return { graph, changed: false };
      const duplicate = graph.edges.some(
        (e) => e.id === edge.id || (e.sourceId === edge.sourceId && e.targetId === edge.targetId),
      );
      if (duplicate) return { graph, changed: false };
      return {
        graph: {
          nodes: graph.nodes,
          edges: [...graph.edges, { ...edge }],
        },
        changed: true,
      };
    }

    case 'remove-edges': {
      if (command.edgeIds.length === 0) return { graph, changed: false };
      const removeSet = new Set(command.edgeIds);
      const nextEdges = graph.edges.filter((e) => !removeSet.has(e.id));
      if (nextEdges.length === graph.edges.length) return { graph, changed: false };
      return {
        graph: { nodes: graph.nodes, edges: nextEdges },
        changed: true,
      };
    }

    case 'update-edge': {
      let changed = false;
      const nextEdges = graph.edges.map((edge) => {
        if (edge.id !== command.id) return edge;
        changed = true;
        return {
          ...edge,
          ...command.patch,
        };
      });
      return changed ? { graph: { nodes: graph.nodes, edges: nextEdges }, changed: true } : { graph, changed: false };
    }

    case 'add-subgraph': {
      if (command.nodes.length === 0) return { graph, changed: false };
      const existingIds = new Set(graph.nodes.map((n) => n.id));
      const newNodes = command.nodes
        .filter((n) => !existingIds.has(n.id))
        .map((n) => ({
          ...n,
          position: { ...n.position },
          config: cloneNodeConfig(n.config),
        }));
      if (newNodes.length === 0) return { graph, changed: false };

      const allNodeIds = new Set([...existingIds, ...newNodes.map((n) => n.id)]);
      const existingEdgeIds = new Set(graph.edges.map((e) => e.id));
      const newEdges = command.edges
        .filter(
          (e) =>
            !existingEdgeIds.has(e.id) &&
            e.sourceId !== e.targetId &&
            allNodeIds.has(e.sourceId) &&
            allNodeIds.has(e.targetId),
        )
        .map((e) => ({ ...e }));

      return {
        graph: {
          nodes: [...graph.nodes, ...newNodes],
          edges: [...graph.edges, ...newEdges],
        },
        changed: true,
      };
    }

    case 'replace-graph': {
      return {
        graph: cloneGraph(command.graph),
        changed: true,
      };
    }
  }
}

export function createHistoryState(maxDepth = DEFAULT_HISTORY_MAX_DEPTH): CommandHistoryState {
  return {
    past: [],
    future: [],
    maxDepth,
  };
}

export function pushHistoryEntry(
  history: CommandHistoryState,
  before: ArchGraph,
  after: ArchGraph,
  label: string,
): CommandHistoryState {
  const nextPast = [...history.past, { before: cloneGraph(before), after: cloneGraph(after), label }];
  const trimmedPast =
    nextPast.length > history.maxDepth ? nextPast.slice(nextPast.length - history.maxDepth) : nextPast;
  return {
    ...history,
    past: trimmedPast,
    future: [],
  };
}

export function executeCommandWithHistory(
  graph: ArchGraph,
  history: CommandHistoryState,
  command: GraphCommand,
): { graph: ArchGraph; history: CommandHistoryState; changed: boolean } {
  const result = applyGraphCommand(graph, command);
  if (!result.changed) {
    return { graph, history, changed: false };
  }
  return {
    graph: result.graph,
    history: pushHistoryEntry(history, graph, result.graph, command.type),
    changed: true,
  };
}

export function undoHistory(
  graph: ArchGraph,
  history: CommandHistoryState,
): { graph: ArchGraph; history: CommandHistoryState; changed: boolean } {
  if (history.past.length === 0) {
    return { graph, history, changed: false };
  }
  const entry = history.past[history.past.length - 1]!;
  return {
    graph: cloneGraph(entry.before),
    history: {
      ...history,
      past: history.past.slice(0, -1),
      future: [entry, ...history.future],
    },
    changed: true,
  };
}

export function redoHistory(
  graph: ArchGraph,
  history: CommandHistoryState,
): { graph: ArchGraph; history: CommandHistoryState; changed: boolean } {
  if (history.future.length === 0) {
    return { graph, history, changed: false };
  }
  const entry = history.future[0]!;
  return {
    graph: cloneGraph(entry.after),
    history: {
      ...history,
      past: [...history.past, entry],
      future: history.future.slice(1),
    },
    changed: true,
  };
}

export function cloneSubgraphForPaste(
  graph: ArchGraph,
  nodeIds: readonly string[],
  offset: Point = { x: 48, y: 48 },
): { nodes: ArchNode[]; edges: ArchEdge[] } {
  const selectedSet = new Set(nodeIds);
  const idMap = new Map<string, string>();
  const nodes: ArchNode[] = [];

  for (const node of graph.nodes) {
    if (!selectedSet.has(node.id)) continue;
    const newId = generateId('node');
    idMap.set(node.id, newId);
    nodes.push({
      ...node,
      id: newId,
      position: {
        x: node.position.x + offset.x,
        y: node.position.y + offset.y,
      },
      config: cloneNodeConfig(node.config),
    });
  }

  const edges: ArchEdge[] = [];
  for (const edge of graph.edges) {
    const mappedSource = idMap.get(edge.sourceId);
    const mappedTarget = idMap.get(edge.targetId);
    if (mappedSource && mappedTarget) {
      edges.push({
        ...edge,
        id: generateId('edge'),
        sourceId: mappedSource,
        targetId: mappedTarget,
      });
    }
  }

  return { nodes, edges };
}
