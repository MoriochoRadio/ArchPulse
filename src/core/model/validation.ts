import { VALID_NODE_KINDS } from './catalog';
import {
  ARCH_SCHEMA_VERSION,
  type ArchDocument,
  type ArchEdge,
  type ArchGraph,
  type ArchNode,
  type NodeKind,
} from './types';

export interface ValidationIssue {
  path: string;
  message: string;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: ValidationIssue[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validateNode(raw: unknown, index: number, errors: ValidationIssue[]): ArchNode | null {
  const path = `graph.nodes[${index}]`;
  if (!isRecord(raw)) {
    errors.push({ path, message: 'Node must be an object' });
    return null;
  }

  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    errors.push({ path: `${path}.id`, message: 'Node id must be a non-empty string' });
  }
  if (typeof raw.kind !== 'string' || !VALID_NODE_KINDS.has(raw.kind)) {
    errors.push({ path: `${path}.kind`, message: `Unsupported node kind: ${String(raw.kind)}` });
  }
  if (typeof raw.label !== 'string' || raw.label.trim().length === 0) {
    errors.push({ path: `${path}.label`, message: 'Node label must be a non-empty string' });
  }
  if (!isRecord(raw.position) || !isFiniteNumber(raw.position.x) || !isFiniteNumber(raw.position.y)) {
    errors.push({ path: `${path}.position`, message: 'Node position must have finite numeric x and y' });
  }
  if (!isRecord(raw.config)) {
    errors.push({ path: `${path}.config`, message: 'Node config must be an object' });
    return null;
  }

  const cfg = raw.config;
  if (!isFiniteNumber(cfg.instances) || cfg.instances < 1) {
    errors.push({ path: `${path}.config.instances`, message: 'instances must be >= 1' });
  }
  if (!isFiniteNumber(cfg.capacityPerInstanceRps) || cfg.capacityPerInstanceRps < 0) {
    errors.push({ path: `${path}.config.capacityPerInstanceRps`, message: 'capacityPerInstanceRps must be >= 0' });
  }
  if (!isFiniteNumber(cfg.baseLatencyMs) || cfg.baseLatencyMs < 0) {
    errors.push({ path: `${path}.config.baseLatencyMs`, message: 'baseLatencyMs must be >= 0' });
  }
  if (!isFiniteNumber(cfg.maxQueueSize) || cfg.maxQueueSize < 0) {
    errors.push({ path: `${path}.config.maxQueueSize`, message: 'maxQueueSize must be >= 0' });
  }
  if (!isFiniteNumber(cfg.timeoutMs) || cfg.timeoutMs < 0) {
    errors.push({ path: `${path}.config.timeoutMs`, message: 'timeoutMs must be >= 0' });
  }
  if (!isFiniteNumber(cfg.baseErrorRate) || cfg.baseErrorRate < 0 || cfg.baseErrorRate > 1) {
    errors.push({ path: `${path}.config.baseErrorRate`, message: 'baseErrorRate must be between 0 and 1' });
  }
  if (!isFiniteNumber(cfg.monthlyCostPerInstanceUsd) || cfg.monthlyCostPerInstanceUsd < 0) {
    errors.push({
      path: `${path}.config.monthlyCostPerInstanceUsd`,
      message: 'monthlyCostPerInstanceUsd must be >= 0',
    });
  }

  if (errors.length > 0) return null;

  return {
    id: raw.id as string,
    kind: raw.kind as NodeKind,
    label: raw.label as string,
    position: {
      x: (raw.position as Record<string, number>).x!,
      y: (raw.position as Record<string, number>).y!,
    },
    config: raw.config as unknown as ArchNode['config'],
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
  };
}

function validateEdge(
  raw: unknown,
  index: number,
  nodeIds: ReadonlySet<string>,
  errors: ValidationIssue[],
): ArchEdge | null {
  const path = `graph.edges[${index}]`;
  if (!isRecord(raw)) {
    errors.push({ path, message: 'Edge must be an object' });
    return null;
  }

  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    errors.push({ path: `${path}.id`, message: 'Edge id must be a non-empty string' });
  }
  if (typeof raw.sourceId !== 'string' || !nodeIds.has(raw.sourceId)) {
    errors.push({ path: `${path}.sourceId`, message: `Unknown sourceId: ${String(raw.sourceId)}` });
  }
  if (typeof raw.targetId !== 'string' || !nodeIds.has(raw.targetId)) {
    errors.push({ path: `${path}.targetId`, message: `Unknown targetId: ${String(raw.targetId)}` });
  }
  if (raw.sourceId === raw.targetId) {
    errors.push({ path, message: 'Self-loop edges are not allowed' });
  }
  if (!isFiniteNumber(raw.weight) || raw.weight <= 0) {
    errors.push({ path: `${path}.weight`, message: 'weight must be > 0' });
  }
  if (!isFiniteNumber(raw.networkLatencyMs) || raw.networkLatencyMs < 0) {
    errors.push({ path: `${path}.networkLatencyMs`, message: 'networkLatencyMs must be >= 0' });
  }
  if (raw.mode !== 'sync' && raw.mode !== 'async') {
    errors.push({ path: `${path}.mode`, message: 'mode must be "sync" or "async"' });
  }

  if (errors.length > 0) return null;

  return {
    id: raw.id as string,
    sourceId: raw.sourceId as string,
    targetId: raw.targetId as string,
    label: typeof raw.label === 'string' ? raw.label : undefined,
    weight: raw.weight as number,
    networkLatencyMs: raw.networkLatencyMs as number,
    mode: raw.mode as 'sync' | 'async',
    retryOnError: typeof raw.retryOnError === 'boolean' ? raw.retryOnError : false,
  };
}

export function validateArchGraph(raw: unknown): ValidationResult<ArchGraph> {
  const errors: ValidationIssue[] = [];
  if (!isRecord(raw)) {
    return { ok: false, errors: [{ path: 'graph', message: 'Graph must be an object' }] };
  }
  if (!Array.isArray(raw.nodes)) {
    errors.push({ path: 'graph.nodes', message: 'nodes must be an array' });
  }
  if (!Array.isArray(raw.edges)) {
    errors.push({ path: 'graph.edges', message: 'edges must be an array' });
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const nodes: ArchNode[] = [];
  const nodeIds = new Set<string>();

  (raw.nodes as unknown[]).forEach((item, idx) => {
    const localErrors: ValidationIssue[] = [];
    const validated = validateNode(item, idx, localErrors);
    if (localErrors.length > 0) {
      errors.push(...localErrors);
    } else if (validated) {
      if (nodeIds.has(validated.id)) {
        errors.push({ path: `graph.nodes[${idx}].id`, message: `Duplicate node id: ${validated.id}` });
      } else {
        nodeIds.add(validated.id);
        nodes.push(validated);
      }
    }
  });

  const edges: ArchEdge[] = [];
  const edgeIds = new Set<string>();

  (raw.edges as unknown[]).forEach((item, idx) => {
    const localErrors: ValidationIssue[] = [];
    const validated = validateEdge(item, idx, nodeIds, localErrors);
    if (localErrors.length > 0) {
      errors.push(...localErrors);
    } else if (validated) {
      if (edgeIds.has(validated.id)) {
        errors.push({ path: `graph.edges[${idx}].id`, message: `Duplicate edge id: ${validated.id}` });
      } else {
        edgeIds.add(validated.id);
        edges.push(validated);
      }
    }
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { nodes, edges } };
}

export function validateArchDocument(raw: unknown): ValidationResult<ArchDocument> {
  const errors: ValidationIssue[] = [];
  if (!isRecord(raw)) {
    return { ok: false, errors: [{ path: '$', message: 'Document root must be a JSON object' }] };
  }

  if (raw.schemaVersion !== ARCH_SCHEMA_VERSION) {
    errors.push({
      path: 'schemaVersion',
      message: `Unsupported schemaVersion "${String(raw.schemaVersion)}" (expected "${ARCH_SCHEMA_VERSION}")`,
    });
  }
  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    errors.push({ path: 'id', message: 'Document id must be a non-empty string' });
  }
  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    errors.push({ path: 'name', message: 'Document name must be a non-empty string' });
  }
  if (!isFiniteNumber(raw.seed)) {
    errors.push({ path: 'seed', message: 'seed must be a finite number' });
  }

  const graphResult = validateArchGraph(raw.graph);
  if (!graphResult.ok) {
    errors.push(...graphResult.errors);
  }

  if (errors.length > 0 || !graphResult.ok) {
    return { ok: false, errors };
  }

  const now = new Date().toISOString();
  return {
    ok: true,
    value: {
      schemaVersion: ARCH_SCHEMA_VERSION,
      id: raw.id as string,
      name: raw.name as string,
      description: typeof raw.description === 'string' ? raw.description : undefined,
      seed: Math.trunc(raw.seed as number),
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
      graph: graphResult.value,
    },
  };
}

export function serializeDocument(doc: ArchDocument): string {
  return JSON.stringify(doc, null, 2);
}

export function parseDocumentJson(rawJson: string): ValidationResult<ArchDocument> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return { ok: false, errors: [{ path: '$', message: `JSON parse failed: ${msg}` }] };
  }
  return validateArchDocument(parsed);
}
