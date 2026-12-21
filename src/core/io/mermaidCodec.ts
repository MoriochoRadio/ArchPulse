import { createEdge, createNodeFromCatalog, getCatalogEntry } from '../model/catalog';
import {
  ARCH_SCHEMA_VERSION,
  type ArchDocument,
  type ArchEdge,
  type ArchGraph,
  type ArchNode,
  type NodeCategory,
} from '../model/types';
import type { ValidationResult } from '../model/validation';
import { applyLayeredLayout, inferNodeKind } from './layout';

function toSafeMermaidId(rawId: string, fallbackIdx: number): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_]/g, '_');
  if (!cleaned) return `N_${fallbackIdx}`;
  return /^[a-zA-Z]/.test(cleaned) ? cleaned : `N_${cleaned}`;
}

function escapeMermaidLabel(label: string): string {
  return label.replace(/"/g, "'").replace(/\r?\n/g, ' ');
}

/**
 * Exports an ArchGraph to clean GitHub-compatible Mermaid `flowchart LR` syntax (FR-603).
 */
export function exportGraphToMermaid(graph: ArchGraph): string {
  const lines: string[] = ['flowchart LR'];
  const idMap = new Map<string, string>();
  const usedIds = new Set<string>();

  graph.nodes.forEach((node, idx) => {
    let mid = toSafeMermaidId(node.id, idx);
    while (usedIds.has(mid)) {
      mid = `${mid}_${idx}`;
    }
    usedIds.add(mid);
    idMap.set(node.id, mid);

    const entry = getCatalogEntry(node.kind);
    const instSuffix = node.kind === 'traffic-source' ? '' : ` ×${node.config.instances}`;
    const label = escapeMermaidLabel(`${node.label} [${entry.shortTag}${instSuffix}]`);

    // Shape conventions: cylinder for DBs, stadium for traffic-source, rounded box for services
    if (node.kind === 'rdbms' || node.kind === 'nosql-db' || node.kind === 'vector-db') {
      lines.push(`  ${mid}[("${label}")]:::${entry.category}`);
    } else if (node.kind === 'traffic-source') {
      lines.push(`  ${mid}(["${label}"]):::${entry.category}`);
    } else {
      lines.push(`  ${mid}["${label}"]:::${entry.category}`);
    }
  });

  for (const edge of graph.edges) {
    const src = idMap.get(edge.sourceId);
    const dst = idMap.get(edge.targetId);
    if (!src || !dst) continue;

    const arrow = edge.mode === 'async' ? '-.->' : '-->';
    const parts: string[] = [];
    if (edge.label) parts.push(escapeMermaidLabel(edge.label));
    if (edge.networkLatencyMs > 0) parts.push(`${edge.networkLatencyMs}ms`);
    const edgeLabel = parts.join(' · ');

    if (edgeLabel) {
      lines.push(`  ${src} ${arrow}|"${edgeLabel}"| ${dst}`);
    } else {
      lines.push(`  ${src} ${arrow} ${dst}`);
    }
  }

  // Category class styles
  const categoriesPresent = new Set<NodeCategory>(
    graph.nodes.map((n) => getCatalogEntry(n.kind).category),
  );
  if (categoriesPresent.size > 0) {
    lines.push('');
    if (categoriesPresent.has('ingress')) {
      lines.push('  classDef ingress fill:#083344,stroke:#06b6d4,color:#e0f2fe');
    }
    if (categoriesPresent.has('compute')) {
      lines.push('  classDef compute fill:#172554,stroke:#3b82f6,color:#dbeafe');
    }
    if (categoriesPresent.has('data')) {
      lines.push('  classDef data fill:#042f2e,stroke:#14b8a6,color:#ccfbf1');
    }
    if (categoriesPresent.has('ai')) {
      lines.push('  classDef ai fill:#2e1065,stroke:#8b5cf6,color:#ede9fe');
    }
    if (categoriesPresent.has('external')) {
      lines.push('  classDef external fill:#451a03,stroke:#f59e0b,color:#fef3c7');
    }
  }

  return lines.join('\n');
}

interface ParsedNodeToken {
  id: string;
  label?: string;
}

function parseMermaidNodeToken(rawToken: string): ParsedNodeToken | null {
  // Strip optional :::className suffix
  const token = rawToken.trim().replace(/:::[a-zA-Z0-9_-]+$/, '').trim();
  if (!token) return null;

  // Match patterns: ID[("Label")], ID(["Label"]), ID["Label"], ID(Label), ID{Label}, ID
  const shapeMatch = token.match(
    /^([a-zA-Z0-9_-]+)\s*(?:\[\((.+)\)\]|\(\[(.+)\]\)|\[(.+)\]|\((.+)\)|\{(.+)\})$/,
  );
  if (shapeMatch) {
    const id = shapeMatch[1]!;
    const rawLabel =
      shapeMatch[2] ?? shapeMatch[3] ?? shapeMatch[4] ?? shapeMatch[5] ?? shapeMatch[6] ?? id;
    const label = rawLabel.trim().replace(/^["']|["']$/g, '');
    return { id, label };
  }

  const bareMatch = token.match(/^([a-zA-Z0-9_-]+)$/);
  if (bareMatch) {
    return { id: bareMatch[1]! };
  }
  return null;
}

/**
 * Parses standard Mermaid flowchart/graph text into a validated, auto-laid-out ArchDocument (FR-603).
 */
export function importMermaidToDocument(
  mermaidText: string,
  options?: { name?: string; locale?: 'ko' | 'en' },
): ValidationResult<ArchDocument> {
  const rawLines = mermaidText.split(/\r?\n/);
  const nodeMap = new Map<string, { label: string }>();
  const edgeSpecs: Array<{ sourceId: string; targetId: string; label?: string; mode: 'sync' | 'async' }> = [];

  const ensureNode = (tok: ParsedNodeToken) => {
    const existing = nodeMap.get(tok.id);
    if (!existing) {
      nodeMap.set(tok.id, { label: tok.label ?? tok.id });
    } else if (tok.label && existing.label === tok.id) {
      existing.label = tok.label;
    }
  };

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (
      !line ||
      line.startsWith('%%') ||
      /^(flowchart|graph|subgraph|end|classDef|class|style|linkStyle|direction)\b/i.test(line)
    ) {
      continue;
    }

    // Match edge statement: LHS (-->, -.->, ==>, ---, -- label -->) [|label|] RHS
    const edgeMatch = line.match(
      /^(.+?)\s*(-\.->|-\.-|==>|-->|---)\s*(?:\|([^|]+)\|)?\s*(.+?);?$/,
    );

    if (edgeMatch) {
      const lhs = parseMermaidNodeToken(edgeMatch[1]!);
      const arrow = edgeMatch[2]!;
      const rawEdgeLabel = edgeMatch[3]?.trim().replace(/^["']|["']$/g, '');
      const rhs = parseMermaidNodeToken(edgeMatch[4]!);

      if (lhs && rhs) {
        ensureNode(lhs);
        ensureNode(rhs);
        if (lhs.id !== rhs.id) {
          edgeSpecs.push({
            sourceId: lhs.id,
            targetId: rhs.id,
            label: rawEdgeLabel || undefined,
            mode: arrow.includes('.') ? 'async' : 'sync',
          });
        }
      }
      continue;
    }

    // Standalone node declaration
    const single = parseMermaidNodeToken(line.replace(/;$/, ''));
    if (single) {
      ensureNode(single);
    }
  }

  if (nodeMap.size === 0) {
    return {
      ok: false,
      errors: [
        {
          path: 'mermaid',
          message: 'No valid Mermaid nodes or edges found. Example: "API[API Server] --> DB[(Postgres)]"',
        },
      ],
    };
  }

  const locale = options?.locale ?? 'ko';
  const nodes: ArchNode[] = [];
  for (const [id, info] of nodeMap.entries()) {
    const kind = inferNodeKind(`${id} ${info.label}`);
    nodes.push(
      createNodeFromCatalog(kind, { x: 0, y: 0 }, {
        id: `m-${id}`,
        label: info.label,
        locale,
      }),
    );
  }

  const seenEdges = new Set<string>();
  const edges: ArchEdge[] = [];
  edgeSpecs.forEach((spec, idx) => {
    const srcId = `m-${spec.sourceId}`;
    const dstId = `m-${spec.targetId}`;
    const key = `${srcId}->${dstId}`;
    if (seenEdges.has(key)) return;
    seenEdges.add(key);
    edges.push(
      createEdge(srcId, dstId, {
        id: `me-${idx + 1}`,
        label: spec.label,
        mode: spec.mode,
      }),
    );
  });

  const laidOut = applyLayeredLayout({ nodes, edges });
  const now = new Date().toISOString();

  return {
    ok: true,
    value: {
      schemaVersion: ARCH_SCHEMA_VERSION,
      id: `doc-mermaid-${Date.now().toString(36)}`,
      name: options?.name ?? (locale === 'ko' ? 'Mermaid 가져온 아키텍처' : 'Imported Mermaid Architecture'),
      description: 'Imported from Mermaid flowchart',
      seed: 42,
      createdAt: now,
      updatedAt: now,
      graph: laidOut,
    },
  };
}
