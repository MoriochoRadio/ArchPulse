import type { ArchEdge, ArchGraph, ArchNode, NodeConfig, Point } from '../model/types';

export interface NodeMoveDelta {
  id: string;
  to: Point;
}

export interface NodeUpdatePatch {
  label?: string;
  notes?: string;
  config?: Partial<NodeConfig>;
}

export interface EdgeUpdatePatch {
  label?: string;
  weight?: number;
  networkLatencyMs?: number;
  mode?: 'sync' | 'async';
  retryOnError?: boolean;
}

export type GraphCommand =
  | { type: 'add-node'; node: ArchNode }
  | { type: 'remove-nodes'; nodeIds: string[] }
  | { type: 'move-nodes'; moves: NodeMoveDelta[] }
  | { type: 'update-node'; id: string; patch: NodeUpdatePatch }
  | { type: 'add-edge'; edge: ArchEdge }
  | { type: 'remove-edges'; edgeIds: string[] }
  | { type: 'update-edge'; id: string; patch: EdgeUpdatePatch }
  | { type: 'add-subgraph'; nodes: ArchNode[]; edges: ArchEdge[] }
  | { type: 'replace-graph'; graph: ArchGraph };

export interface HistoryEntry {
  before: ArchGraph;
  after: ArchGraph;
  label: string;
}

export interface CommandHistoryState {
  past: HistoryEntry[];
  future: HistoryEntry[];
  maxDepth: number;
}
