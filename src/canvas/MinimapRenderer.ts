import { getCatalogEntry } from '../core/model/catalog';
import { NODE_HEIGHT, NODE_WIDTH, type ArchGraph, type Point } from '../core/model/types';
import { getGraphBounds, screenToWorld, type CameraState, type Rect } from './viewport';

export interface MinimapProjection {
  worldOriginX: number;
  worldOriginY: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export function computeMinimapProjection(
  graph: ArchGraph,
  camera: CameraState,
  viewportWidth: number,
  viewportHeight: number,
  mapWidth: number,
  mapHeight: number,
): { projection: MinimapProjection; viewportWorldRect: Rect } {
  const topLeft = screenToWorld({ x: 0, y: 0 }, camera);
  const bottomRight = screenToWorld({ x: viewportWidth, y: viewportHeight }, camera);
  const viewportWorldRect: Rect = {
    x: topLeft.x,
    y: topLeft.y,
    width: bottomRight.x - topLeft.x,
    height: bottomRight.y - topLeft.y,
  };

  const graphBounds = getGraphBounds(graph.nodes);
  const pad = 160;
  const minX = Math.min(viewportWorldRect.x, graphBounds ? graphBounds.x - pad : -400);
  const minY = Math.min(viewportWorldRect.y, graphBounds ? graphBounds.y - pad : -300);
  const maxX = Math.max(
    viewportWorldRect.x + viewportWorldRect.width,
    graphBounds ? graphBounds.x + graphBounds.width + pad : 800,
  );
  const maxY = Math.max(
    viewportWorldRect.y + viewportWorldRect.height,
    graphBounds ? graphBounds.y + graphBounds.height + pad : 600,
  );

  const worldW = Math.max(1, maxX - minX);
  const worldH = Math.max(1, maxY - minY);
  const innerPad = 10;
  const scale = Math.min((mapWidth - innerPad * 2) / worldW, (mapHeight - innerPad * 2) / worldH);
  const offsetX = (mapWidth - worldW * scale) / 2;
  const offsetY = (mapHeight - worldH * scale) / 2;

  return {
    projection: { worldOriginX: minX, worldOriginY: minY, scale, offsetX, offsetY },
    viewportWorldRect,
  };
}

export function minimapPointToWorld(point: Point, projection: MinimapProjection): Point {
  return {
    x: (point.x - projection.offsetX) / projection.scale + projection.worldOriginX,
    y: (point.y - projection.offsetY) / projection.scale + projection.worldOriginY,
  };
}

export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  graph: ArchGraph,
  camera: CameraState,
  viewportWidth: number,
  viewportHeight: number,
  mapWidth: number,
  mapHeight: number,
  theme: 'dark' | 'light',
  selectedNodeIds: ReadonlySet<string>,
): MinimapProjection {
  ctx.clearRect(0, 0, mapWidth, mapHeight);
  ctx.fillStyle = theme === 'dark' ? '#0d1424' : '#f1f5f9';
  ctx.fillRect(0, 0, mapWidth, mapHeight);

  const { projection, viewportWorldRect } = computeMinimapProjection(
    graph,
    camera,
    viewportWidth,
    viewportHeight,
    mapWidth,
    mapHeight,
  );

  const toMap = (wx: number, wy: number): Point => ({
    x: (wx - projection.worldOriginX) * projection.scale + projection.offsetX,
    y: (wy - projection.worldOriginY) * projection.scale + projection.offsetY,
  });

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));

  // Edges
  ctx.strokeStyle = theme === 'dark' ? 'rgba(100, 116, 139, 0.5)' : 'rgba(100, 116, 139, 0.45)';
  ctx.lineWidth = 1;
  for (const edge of graph.edges) {
    const s = nodeMap.get(edge.sourceId);
    const t = nodeMap.get(edge.targetId);
    if (!s || !t) continue;
    const p1 = toMap(s.position.x + NODE_WIDTH, s.position.y + NODE_HEIGHT / 2);
    const p2 = toMap(t.position.x, t.position.y + NODE_HEIGHT / 2);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  // Nodes
  for (const node of graph.nodes) {
    const entry = getCatalogEntry(node.kind);
    const p = toMap(node.position.x, node.position.y);
    const w = Math.max(4, NODE_WIDTH * projection.scale);
    const h = Math.max(3, NODE_HEIGHT * projection.scale);
    ctx.fillStyle = selectedNodeIds.has(node.id) ? '#38bdf8' : entry.accentColor;
    ctx.fillRect(p.x, p.y, w, h);
  }

  // Viewport rectangle
  const vp = toMap(viewportWorldRect.x, viewportWorldRect.y);
  const vpW = viewportWorldRect.width * projection.scale;
  const vpH = viewportWorldRect.height * projection.scale;
  ctx.fillStyle = theme === 'dark' ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.08)';
  ctx.fillRect(vp.x, vp.y, vpW, vpH);
  ctx.strokeStyle = theme === 'dark' ? '#38bdf8' : '#0284c7';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(vp.x, vp.y, vpW, vpH);

  return projection;
}
