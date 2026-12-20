export const ARCH_SCHEMA_VERSION = '1.0.0' as const;

export const NODE_WIDTH = 216;
export const NODE_HEIGHT = 96;
export const GRID_SIZE = 24;

export type NodeCategory = 'ingress' | 'compute' | 'data' | 'ai' | 'external';

export type NodeKind =
  // Ingress & Traffic (4)
  | 'traffic-source'
  | 'cdn'
  | 'api-gateway'
  | 'load-balancer'
  // Compute (3)
  | 'api-server'
  | 'worker-service'
  | 'serverless-fn'
  // Data & Messaging (5)
  | 'cache-redis'
  | 'message-queue'
  | 'rdbms'
  | 'nosql-db'
  | 'object-storage'
  // AI / LLM Infrastructure (4)
  | 'llm-gateway'
  | 'semantic-cache'
  | 'vector-db'
  | 'agent-orchestrator'
  // External (1)
  | 'external-api';

export type TrafficPattern = 'constant' | 'ramp' | 'spike' | 'wave';

export interface Point {
  x: number;
  y: number;
}

export interface CircuitBreakerConfig {
  enabled: boolean;
  errorRateThreshold: number; // 0.05 ~ 0.95
  minRpsToTrip: number;
  openDurationMs: number;
  halfOpenProbeRatio: number;
}

export interface LlmConfig {
  ttftMs: number;
  tpotMs: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  rpmLimit: number;
  tpmLimit: number;
  inputCostPer1M: number;
  outputCostPer1M: number;
}

export interface NodeConfig {
  instances: number;
  capacityPerInstanceRps: number;
  baseLatencyMs: number;
  maxQueueSize: number;
  timeoutMs: number;
  baseErrorRate: number;
  monthlyCostPerInstanceUsd: number;
  trafficRps?: number;
  trafficPattern?: TrafficPattern;
  cacheHitRate?: number;
  cacheWarmupSec?: number;
  maxRetries?: number;
  agentStepMultiplier?: number;
  circuitBreaker?: CircuitBreakerConfig;
  llm?: LlmConfig;
}

export interface ArchNode {
  id: string;
  kind: NodeKind;
  label: string;
  position: Point;
  config: NodeConfig;
  notes?: string;
}

export type EdgeMode = 'sync' | 'async';

export interface ArchEdge {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string;
  weight: number;
  networkLatencyMs: number;
  mode: EdgeMode;
  retryOnError?: boolean;
}

export interface ArchGraph {
  nodes: ArchNode[];
  edges: ArchEdge[];
}

export interface ArchDocument {
  schemaVersion: typeof ARCH_SCHEMA_VERSION;
  id: string;
  name: string;
  description?: string;
  seed: number;
  createdAt: string;
  updatedAt: string;
  graph: ArchGraph;
}

export interface NodeCatalogEntry {
  kind: NodeKind;
  category: NodeCategory;
  shortTag: string;
  defaultLabel: {
    ko: string;
    en: string;
  };
  description: {
    ko: string;
    en: string;
  };
  accentColor: string;
  defaultConfig: NodeConfig;
}
