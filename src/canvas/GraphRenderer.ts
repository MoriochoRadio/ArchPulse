import { getCatalogEntry } from '../core/model/catalog';
import {
  GRID_SIZE,
  NODE_HEIGHT,
  NODE_WIDTH,
  type ArchEdge,
  type ArchGraph,
  type ArchNode,
  type Point,
} from '../core/model/types';
import {
  evaluateCubicBezier,
  evaluateCubicBezierTangent,
  getEdgeBezierPoints,
  getNodePorts,
  type CameraState,
  type PortHit,
  type Rect,
} from './viewport';

export interface CanvasThemePalette {
  bg: string;
  gridDot: string;
  gridMajorDot: string;
  nodeBg: string;
  nodeHeaderBg: string;
  nodeBorder: string;
  nodeSelectedBorder: string;
  nodeShadow: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  edgeStroke: string;
  edgeSelected: string;
  edgeLabelBg: string;
  edgeLabelBorder: string;
  portFill: string;
  portBorder: string;
  marqueeFill: string;
  marqueeBorder: string;
}

export const DARK_CANVAS_PALETTE: CanvasThemePalette = {
  bg: '#090d16',
  gridDot: '#1b263b',
  gridMajorDot: '#2a3a57',
  nodeBg: '#141d2e',
  nodeHeaderBg: '#1a253a',
  nodeBorder: '#283652',
  nodeSelectedBorder: '#38bdf8',
  nodeShadow: 'rgba(2, 6, 23, 0.55)',
  textPrimary: '#f1f5f9',
  textSecondary: '#cbd5e1',
  textMuted: '#8da2be',
  edgeStroke: '#475e80',
  edgeSelected: '#38bdf8',
  edgeLabelBg: '#111827',
  edgeLabelBorder: '#2c3d59',
  portFill: '#0f172a',
  portBorder: '#64748b',
  marqueeFill: 'rgba(56, 189, 248, 0.12)',
  marqueeBorder: '#38bdf8',
};

export const LIGHT_CANVAS_PALETTE: CanvasThemePalette = {
  bg: '#f8fafc',
  gridDot: '#d7e0eb',
  gridMajorDot: '#b6c5d8',
  nodeBg: '#ffffff',
  nodeHeaderBg: '#f1f5f9',
  nodeBorder: '#cbd5e1',
  nodeSelectedBorder: '#0284c7',
  nodeShadow: 'rgba(15, 23, 42, 0.08)',
  textPrimary: '#0f172a',
  textSecondary: '#334155',
  textMuted: '#64748b',
  edgeStroke: '#94a3b8',
  edgeSelected: '#0284c7',
  edgeLabelBg: '#ffffff',
  edgeLabelBorder: '#cbd5e1',
  portFill: '#ffffff',
  portBorder: '#64748b',
  marqueeFill: 'rgba(2, 132, 199, 0.1)',
  marqueeBorder: '#0284c7',
};

export interface DraftConnectionState {
  sourceNodeId: string;
  cursorWorld: Point;
  snapTargetNodeId: string | null;
}

export interface CanvasRenderContext {
  graph: ArchGraph;
  camera: CameraState;
  width: number;
  height: number;
  theme: 'dark' | 'light';
  selectedNodeIds: ReadonlySet<string>;
  selectedEdgeId: string | null;
  hoveredNodeId: string | null;
  hoveredEdgeId: string | null;
  hoveredPort: PortHit | null;
  draftConnection: DraftConnectionState | null;
  marqueeWorldRect: Rect | null;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function formatNodeSpecSummary(node: ArchNode): string {
  const c = node.config;
  if (node.kind === 'traffic-source') {
    const rps = c.trafficRps ?? 100;
    const pattern = (c.trafficPattern ?? 'constant').toUpperCase();
    return `${rps} RPS · ${pattern}`;
  }
  if (node.kind === 'llm-gateway' && c.llm) {
    return `TTFT ${c.llm.ttftMs}ms · ${c.llm.rpmLimit} RPM`;
  }
  if (c.cacheHitRate !== undefined) {
    return `Hit ${Math.round(c.cacheHitRate * 100)}% · ${c.baseLatencyMs}ms`;
  }
  if (node.kind === 'agent-orchestrator' && c.agentStepMultiplier) {
    return `${c.agentStepMultiplier}x Steps · ${c.capacityPerInstanceRps * c.instances} RPS`;
  }
  const totalCap = c.capacityPerInstanceRps * c.instances;
  return `${totalCap.toLocaleString()} RPS · ${c.baseLatencyMs}ms`;
}

function formatNodeFooterRight(node: ArchNode): string {
  const c = node.config;
  const monthly = c.instances * c.monthlyCostPerInstanceUsd;
  if (node.kind === 'traffic-source') return 'ENTRY';
  if (node.kind === 'llm-gateway' && c.llm) {
    return `$${c.llm.inputCostPer1M}/$${c.llm.outputCostPer1M}`;
  }
  if (monthly === 0) return 'EXT';
  return `$${monthly}/mo`;
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  camera: CameraState,
  width: number,
  height: number,
  palette: CanvasThemePalette,
): void {
  const step = GRID_SIZE * camera.zoom;
  if (step < 8) return;

  const startX = ((camera.x % step) + step) % step;
  const startY = ((camera.y % step) + step) % step;
  const majorStep = step * 5;
  const majorStartX = ((camera.x % majorStep) + majorStep) % majorStep;
  const majorStartY = ((camera.y % majorStep) + majorStep) % majorStep;

  ctx.fillStyle = palette.gridDot;
  const dotRadius = camera.zoom > 0.7 ? 1.15 : 0.85;
  for (let x = startX; x < width; x += step) {
    for (let y = startY; y < height; y += step) {
      ctx.fillRect(x - dotRadius * 0.5, y - dotRadius * 0.5, dotRadius, dotRadius);
    }
  }

  ctx.fillStyle = palette.gridMajorDot;
  const majorRadius = 2.0;
  for (let x = majorStartX; x < width; x += majorStep) {
    for (let y = majorStartY; y < height; y += majorStep) {
      ctx.fillRect(x - majorRadius * 0.5, y - majorRadius * 0.5, majorRadius, majorRadius);
    }
  }
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  tip: Point,
  tangent: Point,
  color: string,
): void {
  const angle = Math.atan2(tangent.y, tangent.x);
  const size = 8.5;
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.52);
  ctx.lineTo(-size * 0.75, 0);
  ctx.lineTo(-size, size * 0.52);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawEdge(
  ctx: CanvasRenderingContext2D,
  edge: ArchEdge,
  sourceNode: ArchNode,
  targetNode: ArchNode,
  isSelected: boolean,
  isHovered: boolean,
  palette: CanvasThemePalette,
): void {
  const bezier = getEdgeBezierPoints(sourceNode, targetNode);
  const strokeColor = isSelected
    ? palette.edgeSelected
    : isHovered
      ? '#7dd3fc'
      : edge.mode === 'async'
        ? '#a78bfa'
        : palette.edgeStroke;

  ctx.save();
  if (isSelected || isHovered) {
    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = isSelected ? 10 : 6;
  }

  ctx.beginPath();
  ctx.moveTo(bezier.p0.x, bezier.p0.y);
  ctx.bezierCurveTo(bezier.c1.x, bezier.c1.y, bezier.c2.x, bezier.c2.y, bezier.p3.x, bezier.p3.y);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = isSelected ? 2.6 : isHovered ? 2.2 : 1.8;
  if (edge.mode === 'async') {
    ctx.setLineDash([7, 5]);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  // Arrowhead slightly inset before input port
  const arrowPoint = evaluateCubicBezier(bezier, 0.96);
  const arrowTangent = evaluateCubicBezierTangent(bezier, 0.96);
  drawArrowhead(ctx, arrowPoint, arrowTangent, strokeColor);

  // Midpoint pill label
  const mid = evaluateCubicBezier(bezier, 0.5);
  const pillText = edge.label
    ? `${edge.label} · ${edge.networkLatencyMs}ms`
    : `${edge.mode === 'async' ? 'async · ' : ''}${edge.networkLatencyMs}ms`;

  ctx.font = '500 10.5px "JetBrains Mono", monospace';
  const textW = ctx.measureText(pillText).width;
  const pillW = textW + 14;
  const pillH = 20;

  drawRoundedRectPath(ctx, mid.x - pillW / 2, mid.y - pillH / 2, pillW, pillH, 6);
  ctx.fillStyle = palette.edgeLabelBg;
  ctx.fill();
  ctx.strokeStyle = isSelected ? palette.edgeSelected : palette.edgeLabelBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = isSelected ? palette.edgeSelected : palette.textMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, mid.x, mid.y + 0.5);
  ctx.restore();
}

function drawNode(
  ctx: CanvasRenderingContext2D,
  node: ArchNode,
  isSelected: boolean,
  isHovered: boolean,
  hoveredPort: PortHit | null,
  isSnapTarget: boolean,
  palette: CanvasThemePalette,
): void {
  const entry = getCatalogEntry(node.kind);
  const { x, y } = node.position;
  const w = NODE_WIDTH;
  const h = NODE_HEIGHT;
  const radius = 11;

  ctx.save();

  // Outer shadow / selection glow
  ctx.shadowColor = isSelected
    ? 'rgba(56, 189, 248, 0.35)'
    : isSnapTarget
      ? 'rgba(16, 185, 129, 0.45)'
      : palette.nodeShadow;
  ctx.shadowBlur = isSelected || isSnapTarget ? 18 : 14;
  ctx.shadowOffsetY = isSelected ? 0 : 4;

  // Card body
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.nodeBg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Header tint strip (clipped to card)
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  ctx.fillStyle = palette.nodeHeaderBg;
  ctx.fillRect(x, y, w, 34);

  // Left category color stripe
  ctx.fillStyle = entry.accentColor;
  ctx.fillRect(x, y, 4.5, h);

  // Subtle divider line below header
  ctx.fillStyle = palette.nodeBorder;
  ctx.fillRect(x + 4.5, y + 34, w - 4.5, 1);
  ctx.restore();

  // Card border
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = isSnapTarget
    ? '#10b981'
    : isSelected
      ? palette.nodeSelectedBorder
      : isHovered
        ? '#4c658a'
        : palette.nodeBorder;
  ctx.lineWidth = isSelected || isSnapTarget ? 2.1 : 1.25;
  ctx.stroke();

  // ShortTag pill in header
  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  const tagW = Math.max(34, ctx.measureText(entry.shortTag).width + 12);
  drawRoundedRectPath(ctx, x + 13, y + 8, tagW, 18, 5);
  ctx.fillStyle = `${entry.accentColor}26`;
  ctx.fill();
  ctx.strokeStyle = `${entry.accentColor}70`;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = entry.accentColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(entry.shortTag, x + 13 + tagW / 2, y + 17.5);

  // Instances chip on header right (except traffic-source)
  if (node.kind !== 'traffic-source') {
    const instText = `×${node.config.instances}`;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    const instW = ctx.measureText(instText).width + 12;
    drawRoundedRectPath(ctx, x + w - instW - 10, y + 8, instW, 18, 5);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.fill();
    ctx.fillStyle = palette.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(instText, x + w - instW / 2 - 10, y + 17.5);
  }

  // Node label
  ctx.font = '600 13px "Inter", sans-serif';
  ctx.fillStyle = palette.textPrimary;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const labelText = truncateText(ctx, node.label, w - 28);
  ctx.fillText(labelText, x + 14, y + 51);

  // Spec telemetry footer line
  ctx.font = '500 10.5px "JetBrains Mono", monospace';
  ctx.fillStyle = palette.textMuted;
  ctx.textAlign = 'left';
  ctx.fillText(truncateText(ctx, formatNodeSpecSummary(node), w - 76), x + 14, y + 76);

  ctx.textAlign = 'right';
  ctx.fillStyle = entry.category === 'ai' ? '#a78bfa' : palette.textSecondary;
  ctx.fillText(formatNodeFooterRight(node), x + w - 12, y + 76);

  // Circuit breaker indicator dot if enabled
  if (node.config.circuitBreaker?.enabled) {
    ctx.beginPath();
    ctx.arc(x + w - 42, y + 17, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
  }

  // Connection ports
  const ports = getNodePorts(node);
  const inHovered = hoveredPort?.nodeId === node.id && hoveredPort.port === 'in';
  const outHovered = hoveredPort?.nodeId === node.id && hoveredPort.port === 'out';

  const drawPort = (pt: Point, highlighted: boolean, activeColor: string) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, highlighted ? 6.5 : 4.8, 0, Math.PI * 2);
    ctx.fillStyle = highlighted ? activeColor : palette.portFill;
    ctx.fill();
    ctx.strokeStyle = highlighted ? '#ffffff' : isSelected || isHovered ? activeColor : palette.portBorder;
    ctx.lineWidth = highlighted ? 2 : 1.5;
    ctx.stroke();
  };

  if (node.kind !== 'traffic-source') {
    drawPort(ports.input, inHovered || isSnapTarget, isSnapTarget ? '#10b981' : '#38bdf8');
  }
  drawPort(ports.output, outHovered, entry.accentColor);

  ctx.restore();
}

export function renderArchitectureCanvas(
  ctx: CanvasRenderingContext2D,
  state: CanvasRenderContext,
): void {
  const palette = state.theme === 'dark' ? DARK_CANVAS_PALETTE : LIGHT_CANVAS_PALETTE;
  const { width, height, camera, graph } = state;

  // Clear background
  ctx.save();
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Screen-space dot grid
  drawGrid(ctx, camera, width, height, palette);

  // World-space transform
  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.zoom, camera.zoom);

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));

  // Draw edges
  for (const edge of graph.edges) {
    const source = nodeMap.get(edge.sourceId);
    const target = nodeMap.get(edge.targetId);
    if (!source || !target) continue;
    drawEdge(
      ctx,
      edge,
      source,
      target,
      state.selectedEdgeId === edge.id,
      state.hoveredEdgeId === edge.id,
      palette,
    );
  }

  // Draft connection preview wire
  if (state.draftConnection) {
    const sourceNode = nodeMap.get(state.draftConnection.sourceNodeId);
    if (sourceNode) {
      const p0 = getNodePorts(sourceNode).output;
      const snapNode = state.draftConnection.snapTargetNodeId
        ? nodeMap.get(state.draftConnection.snapTargetNodeId)
        : undefined;
      const p3 = snapNode ? getNodePorts(snapNode).input : state.draftConnection.cursorWorld;
      const ctrl = Math.max(50, Math.abs(p3.x - p0.x) * 0.45);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.bezierCurveTo(p0.x + ctrl, p0.y, p3.x - ctrl, p3.y, p3.x, p3.y);
      ctx.strokeStyle = snapNode ? '#10b981' : '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw nodes
  for (const node of graph.nodes) {
    drawNode(
      ctx,
      node,
      state.selectedNodeIds.has(node.id),
      state.hoveredNodeId === node.id,
      state.hoveredPort,
      state.draftConnection?.snapTargetNodeId === node.id,
      palette,
    );
  }

  // Draw marquee box selection
  if (state.marqueeWorldRect) {
    const r = state.marqueeWorldRect;
    ctx.save();
    ctx.fillStyle = palette.marqueeFill;
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.strokeStyle = palette.marqueeBorder;
    ctx.lineWidth = 1.25 / camera.zoom;
    ctx.setLineDash([5 / camera.zoom, 3 / camera.zoom]);
    ctx.strokeRect(r.x, r.y, r.width, r.height);
    ctx.restore();
  }

  ctx.restore();
}
