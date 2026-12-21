import { createEdge, createNodeFromCatalog } from '../model/catalog';
import {
  NODE_HEIGHT,
  NODE_WIDTH,
  type ArchEdge,
  type ArchGraph,
  type ArchNode,
  type NodeKind,
  type Point,
} from '../model/types';

const NEXT_HOP_RECOMMENDATIONS: Record<NodeKind, readonly NodeKind[]> = {
  'traffic-source': ['cdn', 'api-gateway', 'load-balancer', 'api-server'],
  cdn: ['api-gateway', 'load-balancer', 'object-storage', 'api-server'],
  'api-gateway': ['api-server', 'load-balancer', 'agent-orchestrator', 'serverless-fn'],
  'load-balancer': ['api-server', 'worker-service', 'agent-orchestrator', 'serverless-fn'],
  'api-server': ['cache-redis', 'rdbms', 'message-queue', 'semantic-cache', 'llm-gateway'],
  'worker-service': ['rdbms', 'nosql-db', 'object-storage', 'external-api'],
  'serverless-fn': ['nosql-db', 'object-storage', 'external-api', 'llm-gateway'],
  'cache-redis': ['rdbms', 'nosql-db', 'object-storage'],
  'message-queue': ['worker-service', 'serverless-fn', 'agent-orchestrator'],
  rdbms: ['cache-redis', 'object-storage', 'message-queue'],
  'nosql-db': ['object-storage', 'worker-service', 'vector-db'],
  'object-storage': ['cdn', 'worker-service', 'vector-db'],
  'agent-orchestrator': ['semantic-cache', 'vector-db', 'llm-gateway', 'external-api'],
  'semantic-cache': ['llm-gateway', 'vector-db'],
  'vector-db': ['llm-gateway', 'rdbms', 'object-storage'],
  'llm-gateway': ['external-api', 'nosql-db', 'object-storage'],
  'external-api': ['message-queue', 'rdbms', 'nosql-db'],
};

/**
 * Returns the most idiomatic next-hop NodeKinds for a given source node.
 */
export function getRecommendedNextKinds(sourceKind: NodeKind): readonly NodeKind[] {
  return NEXT_HOP_RECOMMENDATIONS[sourceKind] ?? ['api-server', 'cache-redis', 'rdbms'];
}

function overlapsAnyNode(pos: Point, nodes: readonly ArchNode[]): boolean {
  const minDx = NODE_WIDTH + 24;
  const minDy = NODE_HEIGHT + 20;
  return nodes.some(
    (n) => Math.abs(n.position.x - pos.x) < minDx && Math.abs(n.position.y - pos.y) < minDy,
  );
}

/**
 * Computes a clean, overlap-free node + edge pair to attach right of `sourceNodeId`.
 * Suitable for atomic undoable execution via `{ type: 'add-subgraph', nodes: [node], edges: [edge] }`.
 */
export function computeQuickAddSubgraph(
  graph: ArchGraph,
  sourceNodeId: string,
  targetKind: NodeKind,
  locale: 'ko' | 'en' = 'ko',
): { node: ArchNode; edge: ArchEdge } | null {
  const source = graph.nodes.find((n) => n.id === sourceNodeId);
  if (!source) return null;

  const baseX = Math.round((source.position.x + 300) / 24) * 24;
  const baseY = Math.round(source.position.y / 24) * 24;

  // Probe vertical offsets around source Y first so sibling branches fan out cleanly
  const yOffsets = [0, 144, -144, 288, -288, 432, -432];
  let chosenPos: Point = { x: baseX, y: baseY };
  let placed = false;

  for (const dy of yOffsets) {
    const candidate = { x: baseX, y: baseY + dy };
    if (!overlapsAnyNode(candidate, graph.nodes)) {
      chosenPos = candidate;
      placed = true;
      break;
    }
  }

  if (!placed) {
    for (let col = 1; col <= 4; col++) {
      const candidate = { x: baseX + col * 264, y: baseY };
      if (!overlapsAnyNode(candidate, graph.nodes)) {
        chosenPos = candidate;
        break;
      }
    }
  }

  const node = createNodeFromCatalog(targetKind, chosenPos, { locale });
  const isAsync =
    source.kind === 'message-queue' ||
    targetKind === 'message-queue' ||
    (source.kind === 'api-server' && targetKind === 'worker-service');

  const edge = createEdge(source.id, node.id, {
    mode: isAsync ? 'async' : 'sync',
    networkLatencyMs: targetKind === 'llm-gateway' || targetKind === 'external-api' ? 8 : 3,
  });

  return { node, edge };
}
