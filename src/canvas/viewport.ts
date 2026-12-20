import {
  GRID_SIZE,
  NODE_HEIGHT,
  NODE_WIDTH,
  type ArchEdge,
  type ArchGraph,
  type ArchNode,
  type Point,
} from '../core/model/types';

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2.5;

export interface CameraState {
  x: number; // screen offset X in px
  y: number; // screen offset Y in px
  zoom: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PortHit {
  nodeId: string;
  port: 'in' | 'out';
  position: Point;
}

export interface BezierPoints {
  p0: Point;
  c1: Point;
  c2: Point;
  p3: Point;
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToWorld(screenPoint: Point, camera: CameraState): Point {
  return {
    x: (screenPoint.x - camera.x) / camera.zoom,
    y: (screenPoint.y - camera.y) / camera.zoom,
  };
}

export function worldToScreen(worldPoint: Point, camera: CameraState): Point {
  return {
    x: worldPoint.x * camera.zoom + camera.x,
    y: worldPoint.y * camera.zoom + camera.y,
  };
}

export function zoomAtScreenPoint(
  camera: CameraState,
  screenPoint: Point,
  targetZoom: number,
): CameraState {
  const nextZoom = clampZoom(targetZoom);
  const worldBefore = screenToWorld(screenPoint, camera);
  return {
    zoom: nextZoom,
    x: screenPoint.x - worldBefore.x * nextZoom,
    y: screenPoint.y - worldBefore.y * nextZoom,
  };
}

export function snapPointToGrid(point: Point, enabled: boolean, gridSize = GRID_SIZE): Point {
  if (!enabled) return { x: Math.round(point.x), y: Math.round(point.y) };
  return {
    x: Math.round(point.x / gridSize) * gridSize,
    y: Math.round(point.y / gridSize) * gridSize,
  };
}

export function getNodePorts(node: ArchNode): { input: Point; output: Point } {
  return {
    input: { x: node.position.x, y: node.position.y + NODE_HEIGHT / 2 },
    output: { x: node.position.x + NODE_WIDTH, y: node.position.y + NODE_HEIGHT / 2 },
  };
}

export function getEdgeBezierPoints(sourceNode: ArchNode, targetNode: ArchNode): BezierPoints {
  const p0 = getNodePorts(sourceNode).output;
  const p3 = getNodePorts(targetNode).input;
  const dx = p3.x - p0.x;
  const dy = p3.y - p0.y;
  const controlOffset = dx >= 20 ? Math.max(60, Math.min(220, Math.abs(dx) * 0.45)) : Math.max(100, Math.abs(dx) * 0.4 + 60);
  const verticalAssist = dx < 20 ? (dy >= 0 ? 55 : -55) : 0;

  return {
    p0,
    c1: { x: p0.x + controlOffset, y: p0.y + verticalAssist },
    c2: { x: p3.x - controlOffset, y: p3.y - verticalAssist },
    p3,
  };
}

export function evaluateCubicBezier(b: BezierPoints, t: number): Point {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const a = mt2 * mt;
  const bCoef = 3 * mt2 * t;
  const cCoef = 3 * mt * t2;
  const d = t2 * t;

  return {
    x: a * b.p0.x + bCoef * b.c1.x + cCoef * b.c2.x + d * b.p3.x,
    y: a * b.p0.y + bCoef * b.c1.y + cCoef * b.c2.y + d * b.p3.y,
  };
}

export function evaluateCubicBezierTangent(b: BezierPoints, t: number): Point {
  const mt = 1 - t;
  return {
    x: 3 * mt * mt * (b.c1.x - b.p0.x) + 6 * mt * t * (b.c2.x - b.c1.x) + 3 * t * t * (b.p3.x - b.c2.x),
    y: 3 * mt * mt * (b.c1.y - b.p0.y) + 6 * mt * t * (b.c2.y - b.c1.y) + 3 * t * t * (b.p3.y - b.c2.y),
  };
}

export function hitTestPort(worldPoint: Point, nodes: readonly ArchNode[], radius = 12): PortHit | null {
  const r2 = radius * radius;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i]!;
    const ports = getNodePorts(node);
    const outDx = worldPoint.x - ports.output.x;
    const outDy = worldPoint.y - ports.output.y;
    if (outDx * outDx + outDy * outDy <= r2) {
      return { nodeId: node.id, port: 'out', position: ports.output };
    }
    const inDx = worldPoint.x - ports.input.x;
    const inDy = worldPoint.y - ports.input.y;
    if (inDx * inDx + inDy * inDy <= r2) {
      return { nodeId: node.id, port: 'in', position: ports.input };
    }
  }
  return null;
}

export function hitTestNode(worldPoint: Point, nodes: readonly ArchNode[]): ArchNode | null {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i]!;
    if (
      worldPoint.x >= node.position.x &&
      worldPoint.x <= node.position.x + NODE_WIDTH &&
      worldPoint.y >= node.position.y &&
      worldPoint.y <= node.position.y + NODE_HEIGHT
    ) {
      return node;
    }
  }
  return null;
}

function pointToSegmentDistSq(p: Point, a: Point, b: Point): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) {
    const dx = p.x - a.x;
    const dy = p.y - a.y;
    return dx * dx + dy * dy;
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
  const projX = a.x + t * abx;
  const projY = a.y + t * aby;
  const dx = p.x - projX;
  const dy = p.y - projY;
  return dx * dx + dy * dy;
}

export function hitTestEdge(
  worldPoint: Point,
  graph: ArchGraph,
  threshold = 9,
): ArchEdge | null {
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const thresholdSq = threshold * threshold;
  const steps = 20;

  for (let i = graph.edges.length - 1; i >= 0; i--) {
    const edge = graph.edges[i]!;
    const source = nodeMap.get(edge.sourceId);
    const target = nodeMap.get(edge.targetId);
    if (!source || !target) continue;

    const bezier = getEdgeBezierPoints(source, target);
    let prev = evaluateCubicBezier(bezier, 0);
    for (let s = 1; s <= steps; s++) {
      const curr = evaluateCubicBezier(bezier, s / steps);
      if (pointToSegmentDistSq(worldPoint, prev, curr) <= thresholdSq) {
        return edge;
      }
      prev = curr;
    }
  }
  return null;
}

export function normalizeRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

export function getNodesInWorldRect(rect: Rect, nodes: readonly ArchNode[]): string[] {
  const rx2 = rect.x + rect.width;
  const ry2 = rect.y + rect.height;
  return nodes
    .filter((node) => {
      const nx2 = node.position.x + NODE_WIDTH;
      const ny2 = node.position.y + NODE_HEIGHT;
      return node.position.x <= rx2 && nx2 >= rect.x && node.position.y <= ry2 && ny2 >= rect.y;
    })
    .map((n) => n.id);
}

export function getGraphBounds(nodes: readonly ArchNode[]): Rect | null {
  if (nodes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    if (node.position.x < minX) minX = node.position.x;
    if (node.position.y < minY) minY = node.position.y;
    if (node.position.x + NODE_WIDTH > maxX) maxX = node.position.x + NODE_WIDTH;
    if (node.position.y + NODE_HEIGHT > maxY) maxY = node.position.y + NODE_HEIGHT;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function computeFitToViewCamera(
  nodes: readonly ArchNode[],
  viewportWidth: number,
  viewportHeight: number,
  padding = 52,
): CameraState {
  const bounds = getGraphBounds(nodes);
  if (!bounds || viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 0, y: 0, zoom: 1 };
  }

  const availW = Math.max(120, viewportWidth - padding * 2);
  const availH = Math.max(120, viewportHeight - padding * 2);
  const zoom = clampZoom(Math.min(availW / bounds.width, availH / bounds.height, 1.15));

  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;

  return {
    zoom,
    x: viewportWidth / 2 - centerX * zoom,
    y: viewportHeight / 2 - centerY * zoom,
  };
}
