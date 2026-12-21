import type { ArchEdge, ArchGraph, ArchNode, TrafficPattern } from '../model/types';
import { SlidingLatencyWindow, TelemetryHistoryBuffer } from './metrics';
import { createPrng, type DeterministicPrng } from './prng';
import {
  SIM_DT_SEC,
  type ChaosConfig,
  type CircuitBreakerState,
  type EdgeMetricsSnapshot,
  type NodeChaosState,
  type NodeMetricsSnapshot,
  type SimEvent,
  type SimEventSeverity,
  type SimulationSnapshot,
  type TelemetryPoint,
} from './types';

interface NodeRuntimeState {
  queueDepth: number;
  retryBufferRps: number;
  cycleCarryRps: number;
  cbState: CircuitBreakerState;
  cbOpenedAtSec: number;
  rpmTokens: number;
  tpmTokens: number;
  lastSaturationAlertTick: number;
  last429AlertTick: number;
  lastDownstreamErrorRate: number;
}

const MAX_EVENTS = 120;
const ALERT_COOLDOWN_TICKS = 60; // 3 seconds

function defaultNodeChaos(): NodeChaosState {
  return {
    killed: false,
    addedLatencyMs: 0,
    cacheFlushSimTimeSec: null,
  };
}

function createInitialRuntime(node: ArchNode): NodeRuntimeState {
  const rpmPerSec = node.config.llm ? node.config.llm.rpmLimit / 60 : 0;
  const tpmPerSec = node.config.llm ? node.config.llm.tpmLimit / 60 : 0;
  return {
    queueDepth: 0,
    retryBufferRps: 0,
    cycleCarryRps: 0,
    cbState: 'CLOSED',
    cbOpenedAtSec: 0,
    rpmTokens: rpmPerSec,
    tpmTokens: tpmPerSec,
    lastSaturationAlertTick: -ALERT_COOLDOWN_TICKS,
    last429AlertTick: -ALERT_COOLDOWN_TICKS,
    lastDownstreamErrorRate: 0,
  };
}

/**
 * Computes a deterministic topological order of nodes.
 * Nodes participating in cycles are appended in stable graph declaration order
 * so cyclic topologies never hang (UT-SIM-006).
 */
function computeCycleSafeOrder(graph: ArchGraph): {
  orderedIds: string[];
  orderIndex: Map<string, number>;
} {
  const inDegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();

  for (const node of graph.nodes) {
    inDegree.set(node.id, 0);
    outgoing.set(node.id, []);
  }
  for (const edge of graph.edges) {
    if (!inDegree.has(edge.sourceId) || !inDegree.has(edge.targetId)) continue;
    outgoing.get(edge.sourceId)!.push(edge.targetId);
    inDegree.set(edge.targetId, inDegree.get(edge.targetId)! + 1);
  }

  const queue: string[] = [];
  for (const node of graph.nodes) {
    if (inDegree.get(node.id) === 0) {
      queue.push(node.id);
    }
  }

  const orderedIds: string[] = [];
  const visited = new Set<string>();
  let head = 0;

  while (head < queue.length) {
    const id = queue[head++]!;
    orderedIds.push(id);
    visited.add(id);
    for (const next of outgoing.get(id) ?? []) {
      const deg = inDegree.get(next)! - 1;
      inDegree.set(next, deg);
      if (deg === 0) {
        queue.push(next);
      }
    }
  }

  // Append cyclic remainder deterministically
  for (const node of graph.nodes) {
    if (!visited.has(node.id)) {
      orderedIds.push(node.id);
    }
  }

  const orderIndex = new Map<string, number>();
  orderedIds.forEach((id, idx) => orderIndex.set(id, idx));
  return { orderedIds, orderIndex };
}

function evaluateTrafficPattern(
  pattern: TrafficPattern,
  baseRps: number,
  simTimeSec: number,
  jitter: number,
): number {
  let factor = 1.0;
  switch (pattern) {
    case 'constant':
      factor = 1.0;
      break;
    case 'ramp':
      factor = Math.min(3.0, 0.3 + simTimeSec / 20);
      break;
    case 'spike': {
      const cyclePos = simTimeSec % 15;
      factor = cyclePos >= 5 && cyclePos < 8 ? 4.5 : 1.0;
      break;
    }
    case 'wave':
      factor = 1.0 + 0.65 * Math.sin((2 * Math.PI * simTimeSec) / 24);
      break;
  }
  return Math.max(0, baseRps * factor * (1 + jitter));
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export class SimulationEngine {
  private graph: ArchGraph;
  private seed: number;
  private prng: DeterministicPrng;
  private tick = 0;
  private simTimeSec = 0;
  private chaos: ChaosConfig = {
    globalTrafficMultiplier: 1.0,
    spikeActive: false,
    nodeChaos: {},
  };

  private runtime = new Map<string, NodeRuntimeState>();
  private latencyWindow = new SlidingLatencyWindow(60);
  private history = new TelemetryHistoryBuffer(240);
  private events: SimEvent[] = [];
  private nextEventId = 1;
  private lastSnapshot: SimulationSnapshot;

  constructor(graph: ArchGraph, seed = 42) {
    this.graph = graph;
    this.seed = Math.trunc(seed);
    this.prng = createPrng(this.seed);
    this.syncRuntimeWithGraph();
    this.lastSnapshot = this.buildEmptySnapshot();
  }

  private syncRuntimeWithGraph(): void {
    const validIds = new Set(this.graph.nodes.map((n) => n.id));
    for (const id of this.runtime.keys()) {
      if (!validIds.has(id)) {
        this.runtime.delete(id);
      }
    }
    for (const id of Object.keys(this.chaos.nodeChaos)) {
      if (!validIds.has(id)) {
        delete this.chaos.nodeChaos[id];
      }
    }
    for (const node of this.graph.nodes) {
      if (!this.runtime.has(node.id)) {
        this.runtime.set(node.id, createInitialRuntime(node));
      }
    }
  }

  private cloneChaos(): ChaosConfig {
    const nodeChaos: Record<string, NodeChaosState> = {};
    for (const [id, st] of Object.entries(this.chaos.nodeChaos)) {
      nodeChaos[id] = { ...st };
    }
    return {
      globalTrafficMultiplier: this.chaos.globalTrafficMultiplier,
      spikeActive: this.chaos.spikeActive,
      nodeChaos,
    };
  }

  private buildEmptySnapshot(): SimulationSnapshot {
    const nodeStats: Record<string, NodeMetricsSnapshot> = {};
    for (const node of this.graph.nodes) {
      const nc = this.getNodeChaos(node.id);
      nodeStats[node.id] = {
        nodeId: node.id,
        incomingRps: 0,
        processedRps: 0,
        successRps: 0,
        cacheHitRps: 0,
        error503Rps: 0,
        error504Rps: 0,
        error5xxRps: 0,
        rateLimited429Rps: 0,
        errorRate: 0,
        queueDepth: 0,
        maxQueueSize: node.config.maxQueueSize,
        queueUtilization: 0,
        utilization: 0,
        selfLatencyMs: node.config.baseLatencyMs,
        effectiveLatencyMs: node.config.baseLatencyMs,
        effectiveCacheHitRate: node.config.cacheHitRate ?? 0,
        circuitBreakerState: 'CLOSED',
        killed: nc.killed,
        addedLatencyMs: nc.addedLatencyMs,
        estimatedTokensPerSec: 0,
      };
    }

    const edgeStats: Record<string, EdgeMetricsSnapshot> = {};
    for (const edge of this.graph.edges) {
      edgeStats[edge.id] = {
        edgeId: edge.id,
        sourceId: edge.sourceId,
        targetId: edge.targetId,
        flowRps: 0,
        successRps: 0,
        errorRps: 0,
        rateLimitedRps: 0,
        cacheHitRps: 0,
        latencyMs: edge.networkLatencyMs,
        blockedByCircuit: false,
      };
    }

    return {
      tick: this.tick,
      simTimeSec: this.simTimeSec,
      seed: this.seed,
      chaos: this.cloneChaos(),
      summary: {
        simTimeSec: 0,
        totalIngressRps: 0,
        totalSuccessRps: 0,
        totalErrorRps: 0,
        total429Rps: 0,
        errorRate: 0,
        p50Ms: 0,
        p95Ms: 0,
        p99Ms: 0,
        avgUtilization: 0,
        activeQueueDepth: 0,
      },
      nodeStats,
      edgeStats,
      history: [],
      events: [],
    };
  }

  private getNodeChaos(nodeId: string): NodeChaosState {
    return this.chaos.nodeChaos[nodeId] ?? defaultNodeChaos();
  }

  private ensureNodeChaos(nodeId: string): NodeChaosState {
    if (!this.chaos.nodeChaos[nodeId]) {
      this.chaos.nodeChaos[nodeId] = defaultNodeChaos();
    }
    return this.chaos.nodeChaos[nodeId]!;
  }

  private emitEvent(
    severity: SimEventSeverity,
    code: string,
    messageKo: string,
    messageEn: string,
    nodeId?: string,
  ): void {
    this.events.unshift({
      id: this.nextEventId++,
      tick: this.tick,
      simTimeSec: round1(this.simTimeSec),
      severity,
      code,
      nodeId,
      messageKo,
      messageEn,
    });
    if (this.events.length > MAX_EVENTS) {
      this.events.length = MAX_EVENTS;
    }
  }

  updateGraph(graph: ArchGraph): void {
    this.graph = graph;
    this.syncRuntimeWithGraph();
  }

  getSnapshot(): SimulationSnapshot {
    return this.lastSnapshot;
  }

  getChaosConfig(): ChaosConfig {
    return this.cloneChaos();
  }

  reset(seed?: number): SimulationSnapshot {
    if (seed !== undefined && Number.isFinite(seed)) {
      this.seed = Math.trunc(seed);
    }
    this.prng = createPrng(this.seed);
    this.tick = 0;
    this.simTimeSec = 0;
    this.chaos = {
      globalTrafficMultiplier: 1.0,
      spikeActive: false,
      nodeChaos: {},
    };
    this.runtime.clear();
    this.syncRuntimeWithGraph();
    this.latencyWindow.reset();
    this.history.reset();
    this.events = [];
    this.nextEventId = 1;
    this.lastSnapshot = this.buildEmptySnapshot();
    return this.lastSnapshot;
  }

  // --- Chaos Controls (FR-306) ---

  setNodeKilled(nodeId: string, killed: boolean): void {
    const node = this.graph.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const nc = this.ensureNodeChaos(nodeId);
    if (nc.killed === killed) return;
    nc.killed = killed;
    if (killed) {
      this.emitEvent(
        'critical',
        'CHAOS_KILL',
        `[카오스] ${node.label} 노드 강제 장애(OFFLINE) 주입`,
        `[Chaos] Killed node ${node.label} (OFFLINE)`,
        nodeId,
      );
    } else {
      this.emitEvent(
        'recovery',
        'CHAOS_REVIVE',
        `[복구] ${node.label} 노드 정상 가동 복구`,
        `[Recovery] Revived node ${node.label}`,
        nodeId,
      );
    }
  }

  toggleKillNode(nodeId: string): boolean {
    const next = !this.getNodeChaos(nodeId).killed;
    this.setNodeKilled(nodeId, next);
    return next;
  }

  setNodeLatencyInjection(nodeId: string, addedLatencyMs: number): void {
    const node = this.graph.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const clamped = Math.max(0, Math.min(10000, Math.round(addedLatencyMs)));
    const nc = this.ensureNodeChaos(nodeId);
    if (nc.addedLatencyMs === clamped) return;
    nc.addedLatencyMs = clamped;
    this.emitEvent(
      clamped > 0 ? 'warning' : 'recovery',
      'CHAOS_LATENCY',
      clamped > 0
        ? `[카오스] ${node.label}에 +${clamped}ms 지연 주입`
        : `[복구] ${node.label} 지연 주입 해제`,
      clamped > 0
        ? `[Chaos] Injected +${clamped}ms latency on ${node.label}`
        : `[Recovery] Cleared latency injection on ${node.label}`,
      nodeId,
    );
  }

  flushCacheNode(nodeId: string): void {
    const node = this.graph.nodes.find((n) => n.id === nodeId);
    if (!node || node.config.cacheHitRate === undefined) return;
    const nc = this.ensureNodeChaos(nodeId);
    nc.cacheFlushSimTimeSec = this.simTimeSec;
    this.emitEvent(
      'warning',
      'CHAOS_CACHE_FLUSH',
      `[카오스] ${node.label} 캐시 전체 비움 (Cache Stampede 유발)`,
      `[Chaos] Flushed cache on ${node.label} (Cache Stampede)`,
      nodeId,
    );
  }

  setGlobalTrafficMultiplier(multiplier: number): void {
    const clamped = Math.max(0.2, Math.min(10, Math.round(multiplier * 10) / 10));
    this.chaos.globalTrafficMultiplier = clamped;
  }

  toggleGlobalSpike(): boolean {
    this.chaos.spikeActive = !this.chaos.spikeActive;
    this.emitEvent(
      this.chaos.spikeActive ? 'warning' : 'recovery',
      'CHAOS_SPIKE',
      this.chaos.spikeActive
        ? '[카오스] 글로벌 트래픽 ×5 스파이크 발동'
        : '[복구] 글로벌 트래픽 스파이크 해제',
      this.chaos.spikeActive
        ? '[Chaos] Global Traffic Spike ×5 activated'
        : '[Recovery] Global Traffic Spike deactivated',
    );
    return this.chaos.spikeActive;
  }

  clearAllChaos(): void {
    this.chaos = {
      globalTrafficMultiplier: 1.0,
      spikeActive: false,
      nodeChaos: {},
    };
    this.emitEvent(
      'recovery',
      'CHAOS_CLEAR',
      '[복구] 모든 카오스 장애 및 스파이크 해제',
      '[Recovery] Cleared all active chaos injections',
    );
  }

  // --- Core Deterministic Fixed-Step Tick (dt = 50ms) ---

  stepTick(): SimulationSnapshot {
    this.tick += 1;
    this.simTimeSec = round4(this.tick * SIM_DT_SEC);
    this.syncRuntimeWithGraph();

    const { orderedIds, orderIndex } = computeCycleSafeOrder(this.graph);
    const nodeMap = new Map<string, ArchNode>(this.graph.nodes.map((n) => [n.id, n]));
    const outEdgesMap = new Map<string, ArchEdge[]>();
    for (const node of this.graph.nodes) {
      outEdgesMap.set(node.id, []);
    }
    for (const edge of this.graph.edges) {
      outEdgesMap.get(edge.sourceId)?.push(edge);
    }

    // Per-tick accumulators
    const directInflow = new Map<string, number>();
    const nextCycleCarry = new Map<string, number>();
    const nodeStats: Record<string, NodeMetricsSnapshot> = {};
    const edgeStats: Record<string, EdgeMetricsSnapshot> = {};

    const forwardSentByNode = new Map<string, number>();
    const cbActiveByNode = new Map<string, boolean>();
    const selfErrorFracByNode = new Map<string, number>();
    const self429FracByNode = new Map<string, number>();
    const cacheHitFracByNode = new Map<string, number>();

    const effectiveGlobalMult =
      this.chaos.globalTrafficMultiplier * (this.chaos.spikeActive ? 5.0 : 1.0);

    let totalIngressRps = 0;

    // 1. FORWARD PASS (topological order)
    for (const nodeId of orderedIds) {
      const node = nodeMap.get(nodeId)!;
      const rt = this.runtime.get(nodeId)!;
      const nc = this.getNodeChaos(nodeId);
      const cfg = node.config;
      const outEdges = outEdgesMap.get(nodeId) ?? [];

      // Consume jitter deterministically per node per tick
      const jitter = this.prng.range(-0.04, 0.04);

      let incomingRps = (directInflow.get(nodeId) ?? 0) + rt.retryBufferRps + rt.cycleCarryRps;
      rt.retryBufferRps = 0;
      rt.cycleCarryRps = 0;

      if (node.kind === 'traffic-source') {
        const baseRps = cfg.trafficRps ?? 120;
        const pattern = cfg.trafficPattern ?? 'constant';
        const generated = nc.killed
          ? 0
          : evaluateTrafficPattern(pattern, baseRps, this.simTimeSec, jitter) * effectiveGlobalMult;
        incomingRps = generated;
        totalIngressRps += generated;
      }

      const effectiveCapacity = nc.killed ? 0 : cfg.instances * cfg.capacityPerInstanceRps;
      const arrivals = incomingRps * SIM_DT_SEC;
      const maxServed = effectiveCapacity * SIM_DT_SEC;

      let processedRps = 0;
      let error503Rps = 0;
      let utilization = 0;

      if (node.kind === 'traffic-source') {
        processedRps = incomingRps;
        utilization = incomingRps > 0 ? Math.min(1, incomingRps / Math.max(1, (cfg.trafficRps ?? 120) * 3)) : 0;
      } else {
        const totalDemand = rt.queueDepth + arrivals;
        const served = Math.min(totalDemand, maxServed);
        const remaining = totalDemand - served;
        const dropped503 = Math.max(0, remaining - cfg.maxQueueSize);
        rt.queueDepth = Math.min(remaining, cfg.maxQueueSize);

        processedRps = served / SIM_DT_SEC;
        error503Rps = dropped503 / SIM_DT_SEC;

        if (nc.killed) {
          utilization = totalDemand > 0 ? 1.0 : 0;
          // If killed and queue overflows or no queue, incoming fails as 503
          if (cfg.maxQueueSize === 0 && arrivals > 0) {
            error503Rps = incomingRps;
          }
        } else {
          utilization = maxServed > 0 ? Math.min(1.5, totalDemand / maxServed) : 0;
        }
      }

      // Compute node self latency
      let baseLat = cfg.baseLatencyMs;
      if (node.kind === 'llm-gateway' && cfg.llm) {
        baseLat = cfg.llm.ttftMs + cfg.llm.avgOutputTokens * cfg.llm.tpotMs;
      } else if (node.kind === 'serverless-fn' && incomingRps > 0) {
        // Mild deterministic cold-start jitter under sudden burst
        const coldJitter = utilization > 0.7 ? Math.abs(jitter) * 400 : 0;
        baseLat = cfg.baseLatencyMs + coldJitter;
      }

      const queueDelayMs =
        effectiveCapacity > 0
          ? (rt.queueDepth / effectiveCapacity) * 1000
          : nc.killed && rt.queueDepth > 0
            ? 2500
            : 0;
      const loadOver = Math.max(0, utilization - 0.65);
      const loadLatMs = baseLat * (1 + Math.min(12, 2.5 * loadOver * loadOver * 10));
      const selfLatencyMs =
        node.kind === 'traffic-source' ? 0 : loadLatMs + queueDelayMs + nc.addedLatencyMs;

      // LLM Token Bucket (RPM / TPM -> HTTP 429)
      let rateLimited429Rps = 0;
      let allowedRps = processedRps;
      let estimatedTokensPerSec = 0;

      if (node.kind === 'llm-gateway' && cfg.llm && !nc.killed) {
        const rpmPerSec = cfg.llm.rpmLimit / 60;
        const tpmPerSec = cfg.llm.tpmLimit / 60;
        const tokensPerReq = Math.max(1, cfg.llm.avgInputTokens + cfg.llm.avgOutputTokens);

        // Refill 1-tick allowance capped at 1-second burst capacity
        rt.rpmTokens = Math.min(rpmPerSec, rt.rpmTokens + rpmPerSec * SIM_DT_SEC);
        rt.tpmTokens = Math.min(tpmPerSec, rt.tpmTokens + tpmPerSec * SIM_DT_SEC);

        const reqDemand = processedRps * SIM_DT_SEC;
        if (reqDemand > 0) {
          const allowedByRpm = Math.min(reqDemand, rt.rpmTokens);
          const allowedByTpm = Math.min(reqDemand, rt.tpmTokens / tokensPerReq);
          const allowedReq = Math.max(0, Math.min(allowedByRpm, allowedByTpm));

          rt.rpmTokens = Math.max(0, rt.rpmTokens - allowedReq);
          rt.tpmTokens = Math.max(0, rt.tpmTokens - allowedReq * tokensPerReq);

          allowedRps = allowedReq / SIM_DT_SEC;
          rateLimited429Rps = Math.max(0, processedRps - allowedRps);
          estimatedTokensPerSec = allowedRps * tokensPerReq;

          if (
            rateLimited429Rps / Math.max(1e-6, processedRps) > 0.05 &&
            this.tick - rt.last429AlertTick >= ALERT_COOLDOWN_TICKS
          ) {
            rt.last429AlertTick = this.tick;
            this.emitEvent(
              'warning',
              'LLM_429',
              `${node.label}: RPM/TPM 한도 초과 (429: ${round1(rateLimited429Rps)} RPS)`,
              `${node.label}: RPM/TPM quota exceeded (429: ${round1(rateLimited429Rps)} RPS)`,
              nodeId,
            );
          }
        }
      }

      // Base error rate on allowed requests
      const baseErrRps = allowedRps * cfg.baseErrorRate;
      const healthyRps = Math.max(0, allowedRps - baseErrRps);

      // Cache / Semantic Cache short-circuit & Flush Stampede warmup
      let effectiveCacheHitRate = 0;
      let cacheHitRps = 0;
      let forwardRps = healthyRps;

      if (cfg.cacheHitRate !== undefined && !nc.killed) {
        const target = Math.max(0, Math.min(0.99, cfg.cacheHitRate));
        if (nc.cacheFlushSimTimeSec !== null) {
          const elapsed = Math.max(0, this.simTimeSec - nc.cacheFlushSimTimeSec);
          const tau = Math.max(1, cfg.cacheWarmupSec ?? 15);
          effectiveCacheHitRate = target * (1 - Math.exp(-elapsed / tau));
        } else {
          effectiveCacheHitRate = target;
        }
        cacheHitRps = healthyRps * effectiveCacheHitRate;
        forwardRps = Math.max(0, healthyRps - cacheHitRps);
      }

      // Agent Orchestrator step amplification
      const stepMult =
        node.kind === 'agent-orchestrator' && cfg.agentStepMultiplier
          ? Math.max(1, cfg.agentStepMultiplier)
          : 1;
      const amplifiedForwardRps = forwardRps * stepMult;

      // Circuit Breaker State Machine (evaluates previous tick downstream error rate)
      let cbFastFailRps = 0;
      let downstreamForwardRps = amplifiedForwardRps;
      let blockedByCircuit = false;

      if (cfg.circuitBreaker?.enabled && outEdges.length > 0) {
        const cb = cfg.circuitBreaker;
        if (rt.cbState === 'CLOSED') {
          if (
            rt.lastDownstreamErrorRate >= cb.errorRateThreshold &&
            amplifiedForwardRps >= cb.minRpsToTrip
          ) {
            rt.cbState = 'OPEN';
            rt.cbOpenedAtSec = this.simTimeSec;
            this.emitEvent(
              'critical',
              'CB_OPEN',
              `${node.label}: 서킷 브레이커 OPEN (하위 오류율 ${Math.round(rt.lastDownstreamErrorRate * 100)}%)`,
              `${node.label}: Circuit Breaker OPEN (downstream error ${Math.round(rt.lastDownstreamErrorRate * 100)}%)`,
              nodeId,
            );
          }
        } else if (rt.cbState === 'OPEN') {
          const elapsedMs = (this.simTimeSec - rt.cbOpenedAtSec) * 1000;
          if (elapsedMs >= cb.openDurationMs) {
            rt.cbState = 'HALF_OPEN';
            this.emitEvent(
              'warning',
              'CB_HALF_OPEN',
              `${node.label}: 서킷 브레이커 HALF_OPEN (복구 시험 중)`,
              `${node.label}: Circuit Breaker HALF_OPEN (probing recovery)`,
              nodeId,
            );
          }
        } else if (rt.cbState === 'HALF_OPEN') {
          if (rt.lastDownstreamErrorRate < cb.errorRateThreshold * 0.5) {
            rt.cbState = 'CLOSED';
            this.emitEvent(
              'recovery',
              'CB_CLOSED',
              `${node.label}: 서킷 브레이커 CLOSED (정상 복귀)`,
              `${node.label}: Circuit Breaker CLOSED (recovered)`,
              nodeId,
            );
          } else {
            rt.cbState = 'OPEN';
            rt.cbOpenedAtSec = this.simTimeSec;
            this.emitEvent(
              'critical',
              'CB_REOPEN',
              `${node.label}: 복구 시험 실패 -> 서킷 브레이커 재개방(OPEN)`,
              `${node.label}: Recovery probe failed -> Circuit Breaker re-OPEN`,
              nodeId,
            );
          }
        }

        if (rt.cbState === 'OPEN') {
          blockedByCircuit = true;
          cbFastFailRps = forwardRps;
          downstreamForwardRps = 0;
        } else if (rt.cbState === 'HALF_OPEN') {
          const probe = Math.max(0.05, Math.min(0.5, cb.halfOpenProbeRatio));
          downstreamForwardRps = amplifiedForwardRps * probe;
          cbFastFailRps = forwardRps * (1 - probe);
        }
      } else {
        rt.cbState = 'CLOSED';
      }

      cbActiveByNode.set(nodeId, blockedByCircuit);
      forwardSentByNode.set(nodeId, downstreamForwardRps);

      // Queue saturation alert
      const queueUtil = cfg.maxQueueSize > 0 ? rt.queueDepth / cfg.maxQueueSize : 0;
      if (
        (queueUtil >= 0.85 || (incomingRps > 5 && error503Rps / incomingRps > 0.1)) &&
        !nc.killed &&
        this.tick - rt.lastSaturationAlertTick >= ALERT_COOLDOWN_TICKS
      ) {
        rt.lastSaturationAlertTick = this.tick;
        this.emitEvent(
          'critical',
          'QUEUE_SATURATED',
          `${node.label}: 병목 포화 (큐 ${Math.round(queueUtil * 100)}%, 503 드롭 ${round1(error503Rps)} RPS)`,
          `${node.label}: Bottleneck saturated (Queue ${Math.round(queueUtil * 100)}%, 503 drop ${round1(error503Rps)} RPS)`,
          nodeId,
        );
      }

      // Propagate to outgoing edges
      if (outEdges.length > 0) {
        const totalWeight = outEdges.reduce((sum, e) => sum + Math.max(0.0001, e.weight), 0);
        const srcOrder = orderIndex.get(nodeId) ?? 0;

        for (const edge of outEdges) {
          const share = Math.max(0.0001, edge.weight) / totalWeight;
          const edgeFlow = downstreamForwardRps * share;
          const targetOrder = orderIndex.get(edge.targetId) ?? 0;

          if (targetOrder > srcOrder) {
            directInflow.set(edge.targetId, (directInflow.get(edge.targetId) ?? 0) + edgeFlow);
          } else {
            // Back-edge (cycle): damped 1-tick carry bounded to prevent runaway explosion (UT-SIM-006)
            const damped = Math.min(edgeFlow * 0.6, Math.max(10, totalIngressRps * 3));
            nextCycleCarry.set(edge.targetId, (nextCycleCarry.get(edge.targetId) ?? 0) + damped);
          }

          edgeStats[edge.id] = {
            edgeId: edge.id,
            sourceId: edge.sourceId,
            targetId: edge.targetId,
            flowRps: round1(edgeFlow),
            successRps: round1(edgeFlow),
            errorRps: 0,
            rateLimitedRps: 0,
            cacheHitRps: 0,
            latencyMs: edge.networkLatencyMs,
            blockedByCircuit,
          };
        }
      }

      // Store provisional self metrics (downstream sync rollup happens in Pass 2)
      const total503 = error503Rps + cbFastFailRps;
      const totalSelfErr = total503 + baseErrRps + rateLimited429Rps;
      const denom = Math.max(1e-6, incomingRps);
      selfErrorFracByNode.set(nodeId, Math.min(1, totalSelfErr / denom));
      self429FracByNode.set(nodeId, Math.min(1, rateLimited429Rps / denom));
      cacheHitFracByNode.set(nodeId, Math.min(1, cacheHitRps / denom));

      nodeStats[nodeId] = {
        nodeId,
        incomingRps: round1(incomingRps),
        processedRps: round1(processedRps),
        successRps: round1(Math.max(0, incomingRps - totalSelfErr)),
        cacheHitRps: round1(cacheHitRps),
        error503Rps: round1(total503),
        error504Rps: 0,
        error5xxRps: round1(total503 + baseErrRps),
        rateLimited429Rps: round1(rateLimited429Rps),
        errorRate: round4(Math.min(1, totalSelfErr / denom)),
        queueDepth: round1(rt.queueDepth),
        maxQueueSize: cfg.maxQueueSize,
        queueUtilization: round4(queueUtil),
        utilization: round4(utilization),
        selfLatencyMs: round1(selfLatencyMs),
        effectiveLatencyMs: round1(selfLatencyMs),
        effectiveCacheHitRate: round4(effectiveCacheHitRate),
        circuitBreakerState: rt.cbState,
        killed: nc.killed,
        addedLatencyMs: nc.addedLatencyMs,
        estimatedTokensPerSec: Math.round(estimatedTokensPerSec),
      };
    }

    // Store damped cycle carry for next tick
    for (const [id, val] of nextCycleCarry.entries()) {
      const rt = this.runtime.get(id);
      if (rt) rt.cycleCarryRps = val;
    }

    // 2. REVERSE PASS: Synchronous end-to-end latency, 504 Timeout & Retry Storm feedback
    const effectivePathLatency = new Map<string, number>();
    const effectivePathErrorFrac = new Map<string, number>();
    const effectivePath429Frac = new Map<string, number>();

    for (let i = orderedIds.length - 1; i >= 0; i--) {
      const nodeId = orderedIds[i]!;
      const node = nodeMap.get(nodeId)!;
      const rt = this.runtime.get(nodeId)!;
      const stat = nodeStats[nodeId]!;
      const cfg = node.config;
      const outEdges = outEdgesMap.get(nodeId) ?? [];
      const blocked = cbActiveByNode.get(nodeId) ?? false;

      let downstreamSyncLat = 0;
      let downstreamSyncErrFrac = 0;
      let downstream429Frac = 0;
      let branchTimeoutFrac = 0;

      const stepMult =
        node.kind === 'agent-orchestrator' && cfg.agentStepMultiplier
          ? Math.max(1, cfg.agentStepMultiplier)
          : 1;
      const missFraction = Math.max(0, 1 - (cacheHitFracByNode.get(nodeId) ?? 0));

      if (outEdges.length > 0 && !blocked) {
        const totalWeight = outEdges.reduce((sum, e) => sum + Math.max(0.0001, e.weight), 0);
        for (const edge of outEdges) {
          const share = Math.max(0.0001, edge.weight) / totalWeight;
          const targetLat = effectivePathLatency.get(edge.targetId) ?? 0;
          const targetErr = effectivePathErrorFrac.get(edge.targetId) ?? 0;
          const target429 = effectivePath429Frac.get(edge.targetId) ?? 0;

          // Update edge visual health stats based on target
          const eStat = edgeStats[edge.id];
          if (eStat) {
            const targetCacheFrac = cacheHitFracByNode.get(edge.targetId) ?? 0;
            const eErr = eStat.flowRps * targetErr;
            const e429 = eStat.flowRps * target429;
            const eCache = eStat.flowRps * targetCacheFrac;
            eStat.errorRps = round1(Math.max(0, eErr - e429));
            eStat.rateLimitedRps = round1(e429);
            eStat.cacheHitRps = round1(eCache);
            eStat.successRps = round1(Math.max(0, eStat.flowRps - eErr));
          }

          // Async edges (e.g., Queue -> Worker) decouple synchronous upstream latency & failures!
          if (edge.mode === 'sync') {
            const branchPathLat = stat.selfLatencyMs + (edge.networkLatencyMs + targetLat) * stepMult;
            downstreamSyncLat += share * (edge.networkLatencyMs + targetLat);
            downstreamSyncErrFrac += share * targetErr;
            downstream429Frac += share * target429;

            if (
              node.kind !== 'traffic-source' &&
              cfg.timeoutMs > 0 &&
              branchPathLat > cfg.timeoutMs
            ) {
              const ratio = (branchPathLat - cfg.timeoutMs) / Math.max(1, cfg.timeoutMs * 0.25);
              branchTimeoutFrac += share * missFraction * Math.min(1, Math.max(0.25, ratio));
            }
          }
        }
      }

      const weightedDownLat = blocked ? 1 : downstreamSyncLat * stepMult * missFraction;
      const totalNodePathLat = stat.selfLatencyMs + weightedDownLat;

      // 504 Timeout evaluation (per-branch when sync downstream exists, else self latency)
      let timeoutFrac = branchTimeoutFrac;
      if (
        outEdges.length === 0 &&
        node.kind !== 'traffic-source' &&
        cfg.timeoutMs > 0 &&
        !blocked &&
        stat.selfLatencyMs > cfg.timeoutMs
      ) {
        const ratio = (stat.selfLatencyMs - cfg.timeoutMs) / Math.max(1, cfg.timeoutMs * 0.25);
        timeoutFrac = Math.min(1, Math.max(0.25, ratio));
      }

      let error504Rps = 0;
      if (timeoutFrac > 0 && stat.incomingRps > 0) {
        const eligibleRps = Math.max(0, stat.incomingRps - stat.error5xxRps - stat.rateLimited429Rps);
        error504Rps = eligibleRps * Math.min(1, timeoutFrac);
      }

      const selfErr = selfErrorFracByNode.get(nodeId) ?? 0;
      const propagatedDownErr = blocked ? 0 : missFraction * downstreamSyncErrFrac;
      const combinedErrFrac = Math.min(
        1,
        selfErr + (1 - selfErr) * (timeoutFrac + (1 - timeoutFrac) * propagatedDownErr),
      );
      const combined429Frac = Math.min(
        1,
        (self429FracByNode.get(nodeId) ?? 0) + missFraction * downstream429Frac,
      );

      // Save downstream error rate for next tick's Circuit Breaker decision
      rt.lastDownstreamErrorRate = Math.min(1, Math.max(downstreamSyncErrFrac, timeoutFrac));

      // Retry Storm feedback when retries enabled and CB is not open
      const maxRetries = cfg.maxRetries ?? 0;
      const forwardSent = forwardSentByNode.get(nodeId) ?? 0;
      if (maxRetries > 0 && !blocked && rt.lastDownstreamErrorRate > 0.02 && forwardSent > 0) {
        const failedForward = forwardSent * rt.lastDownstreamErrorRate;
        const retryFactor = Math.min(2.5, maxRetries * 0.65);
        const retryInflow = Math.min(forwardSent * 2.5, failedForward * retryFactor);
        // Feed retries into downstream targets (for next tick)
        const totalWeight = outEdges.reduce((sum, e) => sum + Math.max(0.0001, e.weight), 0);
        for (const edge of outEdges) {
          if (edge.mode !== 'sync') continue;
          const targetRt = this.runtime.get(edge.targetId);
          if (targetRt) {
            const share = Math.max(0.0001, edge.weight) / Math.max(1e-6, totalWeight);
            targetRt.retryBufferRps = Math.min(
              50000,
              targetRt.retryBufferRps + retryInflow * share,
            );
          }
        }
      }

      // Finalize node stats
      stat.error504Rps = round1(error504Rps);
      stat.error5xxRps = round1(stat.error503Rps + error504Rps + (stat.error5xxRps - stat.error503Rps));
      stat.effectiveLatencyMs = round1(Math.min(30000, totalNodePathLat));
      stat.errorRate = round4(combinedErrFrac);
      stat.successRps = round1(Math.max(0, stat.incomingRps * (1 - combinedErrFrac)));

      effectivePathLatency.set(nodeId, stat.effectiveLatencyMs);
      effectivePathErrorFrac.set(nodeId, combinedErrFrac);
      effectivePath429Frac.set(nodeId, combined429Frac);
    }

    // 3. GLOBAL SUMMARY & SLIDING PERCENTILES
    this.latencyWindow.beginTick();

    let totalSuccessRps = 0;
    let totalErrorRps = 0;
    let total429Rps = 0;

    const sources = this.graph.nodes.filter((n) => n.kind === 'traffic-source');
    for (const src of sources) {
      const sStat = nodeStats[src.id]!;
      const rps = sStat.incomingRps;
      if (rps <= 0) continue;

      const errFrac = effectivePathErrorFrac.get(src.id) ?? 0;
      const err429Frac = effectivePath429Frac.get(src.id) ?? 0;
      const okRps = rps * (1 - errFrac);
      const errRps = rps * errFrac;
      const r429 = rps * err429Frac;

      totalSuccessRps += okRps;
      totalErrorRps += errRps;
      total429Rps += r429;

      // Record realistic latency distribution spread around path mean into histogram
      const meanLat = Math.max(1, effectivePathLatency.get(src.id) ?? 1);
      const count = rps * SIM_DT_SEC;
      this.latencyWindow.record(meanLat * 0.65, count * 0.25);
      this.latencyWindow.record(meanLat * 0.95, count * 0.45);
      this.latencyWindow.record(meanLat * 1.35, count * 0.22);
      this.latencyWindow.record(meanLat * 2.1, count * 0.08);
    }

    this.latencyWindow.endTick();
    const pct = this.latencyWindow.getPercentiles();

    let utilSum = 0;
    let utilCount = 0;
    let activeQueueDepth = 0;
    for (const node of this.graph.nodes) {
      if (node.kind === 'traffic-source') continue;
      const st = nodeStats[node.id]!;
      utilSum += Math.min(1, st.utilization);
      utilCount += 1;
      activeQueueDepth += st.queueDepth;
    }

    const summary: TelemetryPoint = {
      simTimeSec: round1(this.simTimeSec),
      totalIngressRps: round1(totalIngressRps),
      totalSuccessRps: round1(totalSuccessRps),
      totalErrorRps: round1(totalErrorRps),
      total429Rps: round1(total429Rps),
      errorRate: totalIngressRps > 0 ? round4(Math.min(1, totalErrorRps / totalIngressRps)) : 0,
      p50Ms: pct.p50,
      p95Ms: pct.p95,
      p99Ms: pct.p99,
      avgUtilization: utilCount > 0 ? round4(utilSum / utilCount) : 0,
      activeQueueDepth: round1(activeQueueDepth),
    };

    // Push to time-series chart buffer every 2 ticks (10Hz = 100ms resolution)
    if (this.tick % 2 === 0 || this.tick === 1) {
      this.history.push(summary);
    }

    this.lastSnapshot = {
      tick: this.tick,
      simTimeSec: round1(this.simTimeSec),
      seed: this.seed,
      chaos: this.cloneChaos(),
      summary,
      nodeStats,
      edgeStats,
      history: this.history.toArray(),
      events: this.events.slice(),
    };

    return this.lastSnapshot;
  }
}
