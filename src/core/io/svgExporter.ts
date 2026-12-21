import { getCatalogEntry } from '../model/catalog';
import { NODE_HEIGHT, NODE_WIDTH, type ArchGraph, type ArchNode } from '../model/types';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function summarizeSpec(node: ArchNode): string {
  const c = node.config;
  if (node.kind === 'traffic-source') {
    return `${c.trafficRps ?? 120} RPS · ${(c.trafficPattern ?? 'constant').toUpperCase()}`;
  }
  if (node.kind === 'llm-gateway' && c.llm) {
    return `TTFT ${c.llm.ttftMs}ms · ${c.llm.rpmLimit} RPM`;
  }
  if (c.cacheHitRate !== undefined) {
    return `Hit ${Math.round(c.cacheHitRate * 100)}% · ${c.baseLatencyMs}ms`;
  }
  return `${(c.capacityPerInstanceRps * c.instances).toLocaleString()} RPS · ${c.baseLatencyMs}ms`;
}

/**
 * Generates a crisp standalone vector SVG diagram directly from an ArchGraph (FR-605, UT-IO-005).
 */
export function exportGraphToSvg(
  graph: ArchGraph,
  options?: { theme?: 'dark' | 'light'; title?: string },
): string {
  const isDark = (options?.theme ?? 'dark') === 'dark';
  const bg = isDark ? '#090d16' : '#f8fafc';
  const cardBg = isDark ? '#141d2e' : '#ffffff';
  const cardHeader = isDark ? '#1a253a' : '#f1f5f9';
  const border = isDark ? '#283652' : '#cbd5e1';
  const textPrimary = isDark ? '#f1f5f9' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const edgeColor = isDark ? '#475e80' : '#94a3b8';

  const pad = 56;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of graph.nodes) {
    minX = Math.min(minX, n.position.x);
    minY = Math.min(minY, n.position.y);
    maxX = Math.max(maxX, n.position.x + NODE_WIDTH);
    maxY = Math.max(maxY, n.position.y + NODE_HEIGHT);
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 600;
    maxY = 300;
  }

  const vbX = Math.floor(minX - pad);
  const vbY = Math.floor(minY - pad - (options?.title ? 28 : 0));
  const vbW = Math.ceil(maxX - minX + pad * 2);
  const vbH = Math.ceil(maxY - minY + pad * 2 + (options?.title ? 28 : 0));

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${vbW} ${vbH}" width="${vbW}" height="${vbH}">`,
    `  <defs>`,
    `    <marker id="ap-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">`,
    `      <path d="M 0 1 L 10 5 L 0 9 z" fill="${edgeColor}" />`,
    `    </marker>`,
    `    <marker id="ap-arrow-async" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">`,
    `      <path d="M 0 1 L 10 5 L 0 9 z" fill="#a78bfa" />`,
    `    </marker>`,
    `  </defs>`,
    `  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="${bg}" />`,
  ];

  if (options?.title) {
    parts.push(
      `  <text x="${vbX + 24}" y="${vbY + 30}" font-family="Inter, sans-serif" font-size="16" font-weight="700" fill="${textPrimary}">${escapeXml(options.title)}</text>`,
    );
  }

  // Edges
  for (const edge of graph.edges) {
    const src = nodeMap.get(edge.sourceId);
    const dst = nodeMap.get(edge.targetId);
    if (!src || !dst) continue;

    const x0 = src.position.x + NODE_WIDTH;
    const y0 = src.position.y + NODE_HEIGHT / 2;
    const x3 = dst.position.x;
    const y3 = dst.position.y + NODE_HEIGHT / 2;
    const ctrl = Math.max(60, Math.min(200, Math.abs(x3 - x0) * 0.45));
    const isAsync = edge.mode === 'async';
    const stroke = isAsync ? '#a78bfa' : edgeColor;
    const marker = isAsync ? 'url(#ap-arrow-async)' : 'url(#ap-arrow)';
    const dash = isAsync ? ' stroke-dasharray="7 5"' : '';

    parts.push(
      `  <path d="M ${x0} ${y0} C ${x0 + ctrl} ${y0}, ${x3 - ctrl} ${y3}, ${x3} ${y3}" fill="none" stroke="${stroke}" stroke-width="2"${dash} marker-end="${marker}" />`,
    );

    const midX = (x0 + x3) / 2;
    const midY = (y0 + y3) / 2;
    const labelText = edge.label
      ? `${edge.label} · ${edge.networkLatencyMs}ms`
      : `${edge.networkLatencyMs}ms`;
    const pillW = Math.max(46, labelText.length * 6.4 + 14);

    parts.push(
      `  <rect x="${midX - pillW / 2}" y="${midY - 10}" width="${pillW}" height="20" rx="6" fill="${cardBg}" stroke="${border}" stroke-width="1" />`,
      `  <text x="${midX}" y="${midY + 3.5}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="${textMuted}">${escapeXml(labelText)}</text>`,
    );
  }

  // Nodes
  for (const node of graph.nodes) {
    const entry = getCatalogEntry(node.kind);
    const { x, y } = node.position;
    const inst = node.kind === 'traffic-source' ? 'ENTRY' : `×${node.config.instances}`;
    const spec = summarizeSpec(node);

    parts.push(
      `  <g>`,
      `    <rect x="${x}" y="${y}" width="${NODE_WIDTH}" height="${NODE_HEIGHT}" rx="11" fill="${cardBg}" stroke="${border}" stroke-width="1.4" />`,
      `    <path d="M ${x + 11} ${y} H ${x + NODE_WIDTH - 11} Q ${x + NODE_WIDTH} ${y} ${x + NODE_WIDTH} ${y + 11} V ${y + 32} H ${x} V ${y + 11} Q ${x} ${y} ${x + 11} ${y} Z" fill="${cardHeader}" />`,
      `    <rect x="${x}" y="${y}" width="5" height="${NODE_HEIGHT}" rx="2.5" fill="${entry.accentColor}" />`,
      `    <rect x="${x + 13}" y="${y + 7}" width="46" height="18" rx="5" fill="${entry.accentColor}26" stroke="${entry.accentColor}80" stroke-width="1" />`,
      `    <text x="${x + 36}" y="${y + 19.5}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700" fill="${entry.accentColor}">${escapeXml(entry.shortTag)}</text>`,
      `    <text x="${x + NODE_WIDTH - 12}" y="${y + 19.5}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600" fill="${textMuted}">${escapeXml(inst)}</text>`,
      `    <text x="${x + 14}" y="${y + 53}" font-family="Inter, sans-serif" font-size="13" font-weight="600" fill="${textPrimary}">${escapeXml(node.label)}</text>`,
      `    <text x="${x + 14}" y="${y + 78}" font-family="JetBrains Mono, monospace" font-size="10" fill="${textMuted}">${escapeXml(spec)}</text>`,
      `  </g>`,
    );
  }

  parts.push(`</svg>`);
  return parts.join('\n');
}
