export const SIM_TICK_MS = 50;
export const SIM_DT_SEC = SIM_TICK_MS / 1000;

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface NodeChaosState {
  killed: boolean;
  addedLatencyMs: number;
  cacheFlushSimTimeSec: number | null;
}

export interface ChaosConfig {
  globalTrafficMultiplier: number;
  spikeActive: boolean;
  nodeChaos: Record<string, NodeChaosState>;
}

export interface NodeMetricsSnapshot {
  nodeId: string;
  incomingRps: number;
  processedRps: number;
  successRps: number;
  cacheHitRps: number;
  error503Rps: number;
  error504Rps: number;
  error5xxRps: number;
  rateLimited429Rps: number;
  errorRate: number;
  queueDepth: number;
  maxQueueSize: number;
  queueUtilization: number;
  utilization: number;
  selfLatencyMs: number;
  effectiveLatencyMs: number;
  effectiveCacheHitRate: number;
  circuitBreakerState: CircuitBreakerState;
  killed: boolean;
  addedLatencyMs: number;
  estimatedTokensPerSec: number;
}

export interface EdgeMetricsSnapshot {
  edgeId: string;
  sourceId: string;
  targetId: string;
  flowRps: number;
  successRps: number;
  errorRps: number;
  rateLimitedRps: number;
  cacheHitRps: number;
  latencyMs: number;
  blockedByCircuit: boolean;
}

export type SimEventSeverity = 'info' | 'warning' | 'critical' | 'recovery';

export interface SimEvent {
  id: number;
  tick: number;
  simTimeSec: number;
  severity: SimEventSeverity;
  code: string;
  nodeId?: string;
  messageKo: string;
  messageEn: string;
}

export interface TelemetryPoint {
  simTimeSec: number;
  totalIngressRps: number;
  totalSuccessRps: number;
  totalErrorRps: number;
  total429Rps: number;
  errorRate: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  avgUtilization: number;
  activeQueueDepth: number;
}

export interface SimulationSnapshot {
  tick: number;
  simTimeSec: number;
  seed: number;
  chaos: ChaosConfig;
  summary: TelemetryPoint;
  nodeStats: Record<string, NodeMetricsSnapshot>;
  edgeStats: Record<string, EdgeMetricsSnapshot>;
  history: TelemetryPoint[];
  events: SimEvent[];
}
