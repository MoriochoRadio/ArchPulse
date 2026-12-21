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
import type {
  EdgeMetricsSnapshot,
  NodeMetricsSnapshot,
  SimulationSnapshot,
} from '../core/simulation/types';
import type { PacketParticleSystem } from './PacketRenderer';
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
  meterTrack: string;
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
  meterTrack: '#0b1120',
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
  meterTrack: '#e2e8f0',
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
  simSnapshot?: SimulationSnapshot | null;
  particles?: PacketParticleSystem | null;
  animTimeSec?: number;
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

function getHealthColor(stat: NodeMetricsSnapshot): string {
  if (stat.killed) return '#f43f5e';
  if (stat.utilization >= 0.9 || stat.errorRate >= 0.1 || stat.queueUtilization >= 0.85) {
    return '#f43f5e';
  }
  if (stat.utilization >= 0.7 || stat.rateLimited429Rps > 0.5 || stat.errorRate >= 0.03) {
    return '#f59e0b';
  }
  return '#10b981';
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
  edgeStat: EdgeMetricsSnapshot | undefined,
  isLive: boolean,
): void {
  const bezier = getEdgeBezierPoints(sourceNode, targetNode);

  let strokeColor = palette.edgeStroke;
  let lineWidth = 1.8;

  if (isLive && edgeStat) {
    if (edgeStat.blockedByCircuit) {
      strokeColor = '#f43f5e';
      lineWidth = 2.2;
    } else if (edgeStat.flowRps > 0.1) {
      const errRatio = (edgeStat.errorRps + edgeStat.rateLimitedRps) / Math.max(0.1, edgeStat.flowRps);
      if (errRatio >= 0.15) {
        strokeColor = '#f43f5e';
      } else if (edgeStat.rateLimitedRps > 0.5 || errRatio >= 0.04) {
        strokeColor = '#f59e0b';
      } else if (edge.mode === 'async') {
        strokeColor = '#a78bfa';
      } else {
        strokeColor = '#38bdf8';
      }
      lineWidth = Math.min(3.5, 1.8 + Math.log10(1 + edgeStat.flowRps) * 0.55);
    }
  } else if (edge.mode === 'async') {
    strokeColor = '#a78bfa';
  }

  if (isSelected) {
    strokeColor = palette.edgeSelected;
    lineWidth = Math.max(lineWidth, 2.7);
  } else if (isHovered) {
    strokeColor = '#7dd3fc';
    lineWidth = Math.max(lineWidth, 2.3);
  }

  ctx.save();
  if (isSelected || isHovered || (isLive && edgeStat && edgeStat.flowRps > 5)) {
    ctx.shadowColor = strokeColor;
    ctx.shadowBlur = isSelected ? 10 : isHovered ? 7 : 5;
  }

  ctx.beginPath();
  ctx.moveTo(bezier.p0.x, bezier.p0.y);
  ctx.bezierCurveTo(bezier.c1.x, bezier.c1.y, bezier.c2.x, bezier.c2.y, bezier.p3.x, bezier.p3.y);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  if (edge.mode === 'async' || edgeStat?.blockedByCircuit) {
    ctx.setLineDash(edgeStat?.blockedByCircuit ? [4, 4] : [7, 5]);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  const arrowPoint = evaluateCubicBezier(bezier, 0.96);
  const arrowTangent = evaluateCubicBezierTangent(bezier, 0.96);
  drawArrowhead(ctx, arrowPoint, arrowTangent, strokeColor);

  // Midpoint pill label
  const mid = evaluateCubicBezier(bezier, 0.5);
  let pillText: string;
  if (isLive && edgeStat) {
    if (edgeStat.blockedByCircuit) {
      pillText = 'CB BLOCKED';
    } else {
      const rpsStr =
        edgeStat.flowRps >= 1000
          ? `${(edgeStat.flowRps / 1000).toFixed(1)}k`
          : `${Math.round(edgeStat.flowRps)}`;
      pillText = `${rpsStr} rps · ${edge.networkLatencyMs}ms`;
    }
  } else {
    pillText = edge.label
      ? `${edge.label} · ${edge.networkLatencyMs}ms`
      : `${edge.mode === 'async' ? 'async · ' : ''}${edge.networkLatencyMs}ms`;
  }

  ctx.font = '500 10px "JetBrains Mono", monospace';
  const textW = ctx.measureText(pillText).width;
  const pillW = textW + 14;
  const pillH = 20;

  drawRoundedRectPath(ctx, mid.x - pillW / 2, mid.y - pillH / 2, pillW, pillH, 6);
  ctx.fillStyle = edgeStat?.blockedByCircuit ? '#3f0c18' : palette.edgeLabelBg;
  ctx.fill();
  ctx.strokeStyle = isSelected
    ? palette.edgeSelected
    : edgeStat?.blockedByCircuit
      ? '#f43f5e'
      : palette.edgeLabelBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = edgeStat?.blockedByCircuit
    ? '#fda4af'
    : isSelected
      ? palette.edgeSelected
      : isLive && edgeStat && edgeStat.flowRps > 0.1
        ? palette.textPrimary
        : palette.textMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, mid.x, mid.y + 0.5);
  ctx.restore();
}

function drawFloatingPill(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  y: number,
  text: string,
  bg: string,
  border: string,
  textColor: string,
): void {
  ctx.save();
  ctx.font = '700 9.5px "JetBrains Mono", monospace';
  const tw = ctx.measureText(text).width;
  const pw = tw + 12;
  const ph = 18;
  drawRoundedRectPath(ctx, centerX - pw / 2, y, pw, ph, 5);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, centerX, y + ph / 2 + 0.5);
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
  nodeStat: NodeMetricsSnapshot | undefined,
  isLive: boolean,
  animTimeSec: number,
): void {
  const entry = getCatalogEntry(node.kind);
  const { x, y } = node.position;
  const w = NODE_WIDTH;
  const h = NODE_HEIGHT;
  const radius = 11;

  const healthColor = isLive && nodeStat ? getHealthColor(nodeStat) : null;
  const isCritical =
    isLive &&
    nodeStat !== undefined &&
    (nodeStat.killed ||
      nodeStat.utilization >= 0.9 ||
      nodeStat.errorRate >= 0.1 ||
      nodeStat.queueUtilization >= 0.85);
  const isWarn =
    isLive &&
    nodeStat !== undefined &&
    !isCritical &&
    (nodeStat.utilization >= 0.7 || nodeStat.rateLimited429Rps > 0.5 || nodeStat.errorRate >= 0.03);

  ctx.save();

  // Outer heat-map / selection glow
  if (isCritical) {
    const pulse = 14 + Math.sin(animTimeSec * 7) * 6;
    ctx.shadowColor = 'rgba(244, 63, 94, 0.55)';
    ctx.shadowBlur = pulse;
  } else if (isWarn) {
    ctx.shadowColor = 'rgba(245, 158, 11, 0.42)';
    ctx.shadowBlur = 16;
  } else if (isSelected) {
    ctx.shadowColor = 'rgba(56, 189, 248, 0.38)';
    ctx.shadowBlur = 18;
  } else if (isSnapTarget) {
    ctx.shadowColor = 'rgba(16, 185, 129, 0.45)';
    ctx.shadowBlur = 18;
  } else {
    ctx.shadowColor = palette.nodeShadow;
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
  }

  // Card body
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = palette.nodeBg;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Clipped interior
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  ctx.fillStyle = palette.nodeHeaderBg;
  ctx.fillRect(x, y, w, 32);

  // Left accent stripe (shifts to health color under overload/kill)
  ctx.fillStyle = isCritical || isWarn ? healthColor! : entry.accentColor;
  ctx.fillRect(x, y, 4.5, h);

  // Subtle divider line below header
  ctx.fillStyle = palette.nodeBorder;
  ctx.fillRect(x + 4.5, y + 32, w - 4.5, 1);

  // Offline diagonal hatch overlay when killed
  if (nodeStat?.killed) {
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.18)';
    ctx.lineWidth = 6;
    for (let offset = -h; offset < w + h; offset += 16) {
      ctx.beginPath();
      ctx.moveTo(x + offset, y);
      ctx.lineTo(x + offset - h, y + h);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Card border
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = isSnapTarget
    ? '#10b981'
    : isSelected
      ? palette.nodeSelectedBorder
      : isCritical
        ? '#f43f5e'
        : isWarn
          ? '#f59e0b'
          : isHovered
            ? '#4c658a'
            : palette.nodeBorder;
  ctx.lineWidth = isSelected || isSnapTarget || isCritical ? 2.1 : isWarn ? 1.7 : 1.25;
  ctx.stroke();

  // ShortTag pill in header
  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  const tagW = Math.max(34, ctx.measureText(entry.shortTag).width + 12);
  drawRoundedRectPath(ctx, x + 13, y + 7, tagW, 18, 5);
  ctx.fillStyle = `${entry.accentColor}26`;
  ctx.fill();
  ctx.strokeStyle = `${entry.accentColor}70`;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = entry.accentColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(entry.shortTag, x + 13 + tagW / 2, y + 16.5);

  // Header right chip: live status or instance count
  if (node.kind !== 'traffic-source') {
    const instText = `×${node.config.instances}`;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    const instW = ctx.measureText(instText).width + 12;
    drawRoundedRectPath(ctx, x + w - instW - 10, y + 7, instW, 18, 5);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.fill();
    ctx.fillStyle = palette.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(instText, x + w - instW / 2 - 10, y + 16.5);
  }

  // Circuit breaker status dot in header
  if (node.config.circuitBreaker?.enabled) {
    const cbColor =
      nodeStat?.circuitBreakerState === 'OPEN'
        ? '#f43f5e'
        : nodeStat?.circuitBreakerState === 'HALF_OPEN'
          ? '#f59e0b'
          : '#10b981';
    ctx.beginPath();
    ctx.arc(x + w - 42, y + 16, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = cbColor;
    ctx.fill();
  }

  // Node label
  ctx.font = '600 12.5px "Inter", sans-serif';
  ctx.fillStyle = nodeStat?.killed ? '#fda4af' : palette.textPrimary;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, node.label, w - 28), x + 14, y + 47);

  if (isLive && nodeStat) {
    // Live Load Progress Bar
    const barX = x + 14;
    const barY = y + 60;
    const barW = w - 28;
    const barH = 5.5;
    const fillRatio = Math.max(0, Math.min(1, nodeStat.utilization));

    drawRoundedRectPath(ctx, barX, barY, barW, barH, 3);
    ctx.fillStyle = palette.meterTrack;
    ctx.fill();

    if (fillRatio > 0.01) {
      drawRoundedRectPath(ctx, barX, barY, Math.max(4, barW * fillRatio), barH, 3);
      ctx.fillStyle = healthColor!;
      ctx.fill();
    }

    // Bottom live metrics row
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    const rpsText = `${Math.round(nodeStat.incomingRps)} rps`;
    const latText =
      node.kind === 'traffic-source'
        ? (node.config.trafficPattern ?? 'const').toUpperCase()
        : `${Math.round(nodeStat.selfLatencyMs)}ms`;
    ctx.fillStyle = palette.textSecondary;
    ctx.fillText(`${rpsText} · ${latText}`, x + 14, y + 80);

    ctx.textAlign = 'right';
    if (nodeStat.killed) {
      ctx.fillStyle = '#fb7185';
      ctx.fillText('DOWN', x + w - 12, y + 80);
    } else if (nodeStat.rateLimited429Rps > 0.5) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`429:${Math.round(nodeStat.rateLimited429Rps)}`, x + w - 12, y + 80);
    } else if (nodeStat.errorRate >= 0.03 && node.kind !== 'traffic-source') {
      ctx.fillStyle = '#fb7185';
      ctx.fillText(`ERR ${Math.round(nodeStat.errorRate * 100)}%`, x + w - 12, y + 80);
    } else if (nodeStat.queueDepth >= 1) {
      ctx.fillStyle = nodeStat.queueUtilization >= 0.7 ? '#fbbf24' : palette.textMuted;
      ctx.fillText(`Q ${Math.round(nodeStat.queueDepth)}`, x + w - 12, y + 80);
    } else if (node.config.cacheHitRate !== undefined) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`HIT ${Math.round(nodeStat.effectiveCacheHitRate * 100)}%`, x + w - 12, y + 80);
    } else {
      ctx.fillStyle = healthColor!;
      ctx.fillText(`${Math.round(nodeStat.utilization * 100)}%`, x + w - 12, y + 80);
    }
  } else {
    // Static design-time spec summary
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillStyle = palette.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText(truncateText(ctx, formatNodeSpecSummary(node), w - 76), x + 14, y + 76);

    ctx.textAlign = 'right';
    ctx.fillStyle = entry.category === 'ai' ? '#a78bfa' : palette.textSecondary;
    ctx.fillText(formatNodeFooterRight(node), x + w - 12, y + 76);
  }

  // Floating status pills above card (OFFLINE / CB OPEN / +Latency)
  if (nodeStat?.killed) {
    drawFloatingPill(ctx, x + w / 2, y - 12, 'OFFLINE', '#4c0519', '#f43f5e', '#fecdd3');
  } else if (nodeStat?.circuitBreakerState === 'OPEN') {
    drawFloatingPill(ctx, x + w / 2, y - 12, 'CB: OPEN', '#4c0519', '#f43f5e', '#fecdd3');
  } else if (nodeStat?.circuitBreakerState === 'HALF_OPEN') {
    drawFloatingPill(ctx, x + w / 2, y - 12, 'CB: HALF-OPEN', '#451a03', '#f59e0b', '#fde68a');
  } else if (nodeStat && nodeStat.addedLatencyMs > 0) {
    drawFloatingPill(
      ctx,
      x + w / 2,
      y - 12,
      `+${nodeStat.addedLatencyMs}ms CHAOS`,
      '#451a03',
      '#f59e0b',
      '#fde68a',
    );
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
    ctx.strokeStyle = highlighted
      ? '#ffffff'
      : isSelected || isHovered
        ? activeColor
        : palette.portBorder;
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
  const sim = state.simSnapshot ?? null;
  const isLive = sim !== null && sim.tick > 0;
  const animTime = state.animTimeSec ?? 0;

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

  // 1. Draw edges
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
      sim?.edgeStats[edge.id],
      isLive,
    );
  }

  // 2. Draw live glowing packet particles + node ripples
  if (state.particles && isLive) {
    state.particles.render(ctx, graph);
  }

  // 3. Draft connection preview wire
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

  // 4. Draw nodes with live heat-map & metrics
  for (const node of graph.nodes) {
    drawNode(
      ctx,
      node,
      state.selectedNodeIds.has(node.id),
      state.hoveredNodeId === node.id,
      state.hoveredPort,
      state.draftConnection?.snapTargetNodeId === node.id,
      palette,
      sim?.nodeStats[node.id],
      isLive,
      animTime,
    );
  }

  // 5. Draw marquee box selection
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
