import type { ArchEdge, ArchGraph, ArchNode, NodeKind } from '../model/types';
import type { SimulationSnapshot } from '../simulation/types';
import type { ArchitectureAdvisor, LintIssue, LintReport } from './types';

const SPOF_KINDS: ReadonlySet<NodeKind> = new Set(['api-server', 'rdbms', 'load-balancer']);
const EXTERNAL_RISK_TARGETS: ReadonlySet<NodeKind> = new Set(['external-api', 'llm-gateway']);
const CB_CAPABLE_UPSTREAMS: ReadonlySet<NodeKind> = new Set([
  'api-gateway',
  'api-server',
  'agent-orchestrator',
]);

function collectUpstreamReachable(
  startIds: readonly string[],
  reverseAdj: Map<string, string[]>,
): Set<string> {
  const visited = new Set<string>();
  const queue: string[] = [...startIds];
  let head = 0;
  while (head < queue.length) {
    const id = queue[head++]!;
    for (const prev of reverseAdj.get(id) ?? []) {
      if (!visited.has(prev)) {
        visited.add(prev);
        queue.push(prev);
      }
    }
  }
  return visited;
}

function collectDownstreamReachable(
  startIds: readonly string[],
  forwardAdj: Map<string, string[]>,
): Set<string> {
  const visited = new Set<string>(startIds);
  const queue: string[] = [...startIds];
  let head = 0;
  while (head < queue.length) {
    const id = queue[head++]!;
    for (const next of forwardAdj.get(id) ?? []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited;
}

function findCycleNodeIds(graph: ArchGraph, forwardAdj: Map<string, string[]>): string[] {
  // 0 = unvisited, 1 = visiting (on stack), 2 = visited
  const color = new Map<string, number>();
  const stack: string[] = [];
  const inCycle = new Set<string>();

  const dfs = (u: string) => {
    color.set(u, 1);
    stack.push(u);
    for (const v of forwardAdj.get(u) ?? []) {
      const c = color.get(v) ?? 0;
      if (c === 1) {
        const idx = stack.lastIndexOf(v);
        if (idx >= 0) {
          for (let i = idx; i < stack.length; i++) {
            inCycle.add(stack[i]!);
          }
        }
      } else if (c === 0) {
        dfs(v);
      }
    }
    stack.pop();
    color.set(u, 2);
  };

  for (const node of graph.nodes) {
    if ((color.get(node.id) ?? 0) === 0) {
      dfs(node.id);
    }
  }
  return Array.from(inCycle);
}

/**
 * Deterministic 12-rule local architecture linter (AP-001 ~ AP-012, docs/03 §4).
 */
export function lintArchitecture(
  graph: ArchGraph,
  snapshot?: SimulationSnapshot | null,
): LintReport {
  const issues: LintIssue[] = [];
  const nodeMap = new Map<string, ArchNode>(graph.nodes.map((n) => [n.id, n]));
  const forwardAdj = new Map<string, string[]>();
  const reverseAdj = new Map<string, string[]>();
  const outEdges = new Map<string, ArchEdge[]>();

  for (const node of graph.nodes) {
    forwardAdj.set(node.id, []);
    reverseAdj.set(node.id, []);
    outEdges.set(node.id, []);
  }
  for (const edge of graph.edges) {
    if (!nodeMap.has(edge.sourceId) || !nodeMap.has(edge.targetId)) continue;
    forwardAdj.get(edge.sourceId)!.push(edge.targetId);
    reverseAdj.get(edge.targetId)!.push(edge.sourceId);
    outEdges.get(edge.sourceId)!.push(edge);
  }

  // AP-001: Single Point of Failure (SPOF)
  for (const node of graph.nodes) {
    if (SPOF_KINDS.has(node.kind) && node.config.instances === 1) {
      issues.push({
        id: `AP-001:${node.id}`,
        ruleId: 'AP-001',
        severity: 'warning',
        category: 'static',
        nodeIds: [node.id],
        titleKo: `단일 장애점(SPOF): ${node.label}`,
        titleEn: `Single Point of Failure (SPOF): ${node.label}`,
        messageKo: `${node.label}의 인스턴스가 1대뿐이어서 장애 발생 시 전체 가용성이 중단됩니다.`,
        messageEn: `${node.label} runs with a single instance (×1), creating a single point of failure.`,
        remediationKo: '인스턴스 수를 2대 이상으로 이중화하거나 레플리카를 배치하세요.',
        remediationEn: 'Scale instances to 2+ for redundancy and failover resilience.',
      });
    }
  }

  // AP-002 & AP-003: Missing Timeout / Circuit Breaker before External API or LLM Gateway
  for (const node of graph.nodes) {
    if (node.kind === 'traffic-source') continue;
    const riskyTargets = (outEdges.get(node.id) ?? [])
      .map((e) => nodeMap.get(e.targetId))
      .filter((t): t is ArchNode => t !== undefined && EXTERNAL_RISK_TARGETS.has(t.kind));

    if (riskyTargets.length === 0) continue;

    if (node.config.timeoutMs === 0) {
      issues.push({
        id: `AP-002:${node.id}`,
        ruleId: 'AP-002',
        severity: 'error',
        category: 'static',
        nodeIds: [node.id, ...riskyTargets.map((t) => t.id)],
        titleKo: `타임아웃 미설정: ${node.label}`,
        titleEn: `Missing Timeout on External/LLM Caller: ${node.label}`,
        messageKo: `${node.label}이(가) 외부/LLM 노드를 호출하지만 타임아웃(timeoutMs)이 0으로 무제한 대기 위험이 있습니다.`,
        messageEn: `${node.label} calls an external/LLM dependency with timeoutMs=0, risking thread exhaustion.`,
        remediationKo: '적절한 타임아웃(예: 외부 API 1500~3000ms, LLM 10000~15000ms)을 설정하세요.',
        remediationEn: 'Configure a bounded timeout (e.g., 1500-3000ms for External API, 10-15s for LLM).',
      });
    }

    if (CB_CAPABLE_UPSTREAMS.has(node.kind) && !node.config.circuitBreaker?.enabled) {
      issues.push({
        id: `AP-003:${node.id}`,
        ruleId: 'AP-003',
        severity: 'warning',
        category: 'static',
        nodeIds: [node.id, ...riskyTargets.map((t) => t.id)],
        titleKo: `서킷 브레이커 미보호: ${node.label}`,
        titleEn: `Missing Circuit Breaker: ${node.label}`,
        messageKo: `${node.label}에서 외부/LLM 장애가 발생해도 서킷 브레이커가 꺼져 있어 연쇄 장애가 전파됩니다.`,
        messageEn: `${node.label} lacks an active circuit breaker before an external/LLM dependency.`,
        remediationKo: '노드 속성에서 서킷 브레이커를 활성화해 장애 시 Fast-Fail 차단을 적용하세요.',
        remediationEn: 'Enable Circuit Breaker in Node Properties to fail fast and isolate cascading failures.',
      });
    }
  }

  // AP-004: Retry Storm Risk
  for (const node of graph.nodes) {
    const retries = node.config.maxRetries ?? 0;
    const hasCb = Boolean(node.config.circuitBreaker?.enabled);
    const hasTimeout = node.config.timeoutMs > 0;
    if (retries >= 3 && (!hasCb || !hasTimeout)) {
      issues.push({
        id: `AP-004:${node.id}`,
        ruleId: 'AP-004',
        severity: 'error',
        category: 'static',
        nodeIds: [node.id],
        titleKo: `재시도 폭주 위험 (Retry Storm): ${node.label}`,
        titleEn: `Retry Storm Risk: ${node.label}`,
        messageKo: `${node.label}의 최대 재시도가 ${retries}회이지만 서킷 브레이커 또는 타임아웃 보호가 없어 장애 시 트래픽을 폭증시킵니다.`,
        messageEn: `${node.label} configures ${retries} retries without both circuit breaker and timeout protection.`,
        remediationKo: '재시도 횟수를 1~2회로 줄이거나 서킷 브레이커 및 타임아웃을 함께 활성화하세요.',
        remediationEn: 'Lower maxRetries (1-2) and enable both Circuit Breaker and bounded timeout.',
      });
    }
  }

  // AP-005: Cyclic Dependency
  const cycleNodeIds = findCycleNodeIds(graph, forwardAdj);
  if (cycleNodeIds.length > 0) {
    const labels = cycleNodeIds.map((id) => nodeMap.get(id)?.label ?? id).join(' ↔ ');
    issues.push({
      id: `AP-005:${cycleNodeIds.join(',')}`,
      ruleId: 'AP-005',
      severity: 'error',
      category: 'static',
      nodeIds: cycleNodeIds,
      titleKo: '순환 참조(Cycle) 감지',
      titleEn: 'Cyclic Dependency Detected',
      messageKo: `그래프에 순환 호출 경로(${labels})가 존재해 트래픽 무한 증폭 위험이 있습니다.`,
      messageEn: `A directed cycle (${labels}) exists in the topology, risking unbounded amplification.`,
      remediationKo: '단방향 DAG 구조로 정리하거나 비동기 메시지 큐를 통해 이벤트를 분리하세요.',
      remediationEn: 'Refactor into an acyclic DAG or decouple feedback via an asynchronous queue.',
    });
  }

  // AP-006: Direct API Server -> RDBMS without Cache
  for (const edge of graph.edges) {
    const src = nodeMap.get(edge.sourceId);
    const dst = nodeMap.get(edge.targetId);
    if (!src || !dst) continue;
    if (src.kind === 'api-server' && dst.kind === 'rdbms') {
      const upstreamOfDb = collectUpstreamReachable([dst.id], reverseAdj);
      const hasRedisUpstream = Array.from(upstreamOfDb).some(
        (id) => nodeMap.get(id)?.kind === 'cache-redis',
      );
      if (!hasRedisUpstream) {
        issues.push({
          id: `AP-006:${edge.id}`,
          ruleId: 'AP-006',
          severity: 'info',
          category: 'static',
          nodeIds: [src.id, dst.id],
          edgeIds: [edge.id],
          titleKo: `캐시 없는 직접 RDBMS 조회: ${src.label} → ${dst.label}`,
          titleEn: `Uncached Direct RDBMS Access: ${src.label} → ${dst.label}`,
          messageKo: `${src.label}이(가) Redis 캐시 계층 없이 ${dst.label}에 직접 요청을 전달합니다.`,
          messageEn: `${src.label} queries ${dst.label} directly without a Redis cache tier.`,
          remediationKo: '읽기 비중이 높다면 중간에 Redis 캐시를 배치해 DB 커넥션 부하를 줄이세요.',
          remediationEn: 'Consider placing a Redis Cache layer in front of RDBMS to absorb read load.',
        });
      }
    }
  }

  // AP-007: LLM Gateway without upstream Semantic Cache
  const llmNodes = graph.nodes.filter((n) => n.kind === 'llm-gateway');
  for (const llm of llmNodes) {
    const upstreamIds = collectUpstreamReachable([llm.id], reverseAdj);
    const hasSemCache = Array.from(upstreamIds).some(
      (id) => nodeMap.get(id)?.kind === 'semantic-cache',
    );
    if (!hasSemCache) {
      issues.push({
        id: `AP-007:${llm.id}`,
        ruleId: 'AP-007',
        severity: 'warning',
        category: 'static',
        nodeIds: [llm.id],
        titleKo: `시맨틱 캐시 없는 LLM 호출: ${llm.label}`,
        titleEn: `LLM Gateway Without Semantic Cache: ${llm.label}`,
        messageKo: `${llm.label} 앞단에 시맨틱 캐시가 없어 반복/유사 질의도 매번 고비용 LLM 토큰과 TTFT를 소모합니다.`,
        messageEn: `${llm.label} has no upstream Semantic Cache, incurring full LLM latency and token cost on repeated prompts.`,
        remediationKo: '앞단에 Semantic Cache를 배치해 유사 질의를 18ms 이내로 단축하고 월 토큰 비용을 절감하세요.',
        remediationEn: 'Insert a Semantic Cache upstream to short-circuit similar prompts and cut monthly token spend.',
      });
    }
  }

  // AP-008: Unprotected Agent Amplification (>= 3x steps without API Gateway upstream)
  const agentNodes = graph.nodes.filter(
    (n) => n.kind === 'agent-orchestrator' && (n.config.agentStepMultiplier ?? 1) >= 3,
  );
  for (const agent of agentNodes) {
    const downstreamIds = collectDownstreamReachable([agent.id], forwardAdj);
    const callsLlm = Array.from(downstreamIds).some(
      (id) => nodeMap.get(id)?.kind === 'llm-gateway',
    );
    if (!callsLlm) continue;
    const upstreamIds = collectUpstreamReachable([agent.id], reverseAdj);
    const hasGateway = Array.from(upstreamIds).some(
      (id) => nodeMap.get(id)?.kind === 'api-gateway',
    );
    if (!hasGateway) {
      issues.push({
        id: `AP-008:${agent.id}`,
        ruleId: 'AP-008',
        severity: 'warning',
        category: 'static',
        nodeIds: [agent.id],
        titleKo: `에이전트 증폭 미보호: ${agent.label}`,
        titleEn: `Unprotected Agent Loop Amplification: ${agent.label}`,
        messageKo: `${agent.label}이(가) 요청을 ×${agent.config.agentStepMultiplier} 증폭해 LLM을 호출하지만 앞단에 API 게이트웨이(레이트 보호)가 없습니다.`,
        messageEn: `${agent.label} amplifies traffic ×${agent.config.agentStepMultiplier} toward LLM without an upstream API Gateway.`,
        remediationKo: '앞단에 API Gateway를 추가해 버스트 유입을 제어하고 LLM 429 폭주를 방지하세요.',
        remediationEn: 'Place an API Gateway upstream to guard against burst traffic causing LLM 429 storms.',
      });
    }
  }

  // AP-009: Orphan / Unreachable Nodes
  const trafficSources = graph.nodes.filter((n) => n.kind === 'traffic-source');
  if (trafficSources.length > 0) {
    const reachable = collectDownstreamReachable(
      trafficSources.map((s) => s.id),
      forwardAdj,
    );
    const orphans = graph.nodes.filter((n) => !reachable.has(n.id));
    if (orphans.length > 0) {
      issues.push({
        id: `AP-009:${orphans.map((o) => o.id).join(',')}`,
        ruleId: 'AP-009',
        severity: 'info',
        category: 'static',
        nodeIds: orphans.map((o) => o.id),
        titleKo: `고립된 노드 ${orphans.length}개 감지`,
        titleEn: `${orphans.length} Unreachable Orphan Node(s)`,
        messageKo: `트래픽 소스에서 도달할 수 없는 노드가 있습니다: ${orphans.map((o) => o.label).join(', ')}`,
        messageEn: `Nodes unreachable from any Traffic Source: ${orphans.map((o) => o.label).join(', ')}`,
        remediationKo: '누락된 연결선을 잇거나 사용하지 않는 노드를 정리하세요.',
        remediationEn: 'Connect missing edges or remove unused nodes from the canvas.',
      });
    }
  }

  // AP-012: Synchronous blocking call from API Server to slow Worker Service
  const isLive = snapshot !== undefined && snapshot !== null && snapshot.tick > 0;
  for (const edge of graph.edges) {
    const src = nodeMap.get(edge.sourceId);
    const dst = nodeMap.get(edge.targetId);
    if (!src || !dst) continue;
    if (src.kind === 'api-server' && dst.kind === 'worker-service' && edge.mode === 'sync') {
      const workerLat =
        isLive && snapshot.nodeStats[dst.id]
          ? snapshot.nodeStats[dst.id]!.effectiveLatencyMs
          : dst.config.baseLatencyMs;
      if (workerLat > 100) {
        issues.push({
          id: `AP-012:${edge.id}`,
          ruleId: 'AP-012',
          severity: 'warning',
          category: isLive ? 'dynamic' : 'static',
          nodeIds: [src.id, dst.id],
          edgeIds: [edge.id],
          titleKo: `동기 워커 블로킹 안티패턴: ${src.label} → ${dst.label}`,
          titleEn: `Synchronous Worker Blocking: ${src.label} → ${dst.label}`,
          messageKo: `${src.label}이(가) 느린 워커(${Math.round(workerLat)}ms)를 동기(sync) 모드로 호출해 응답 지연을 블로킹합니다.`,
          messageEn: `${src.label} synchronously blocks on slow worker ${dst.label} (${Math.round(workerLat)}ms).`,
          remediationKo: '중간에 Message Queue를 두거나 엣지 통신 모드를 비동기(Async)로 전환하세요.',
          remediationEn: 'Decouple via a Message Queue or switch the edge delivery mode to Asynchronous.',
        });
      }
    }
  }

  // Dynamic Runtime Rules (AP-010 & AP-011) when simulation has stepped
  if (isLive) {
    for (const node of graph.nodes) {
      const st = snapshot.nodeStats[node.id];
      if (!st || node.kind === 'traffic-source') continue;

      // AP-010: Bottleneck Queue Saturation / 503 drops > 5%
      const dropRatio = st.incomingRps > 1 ? st.error503Rps / st.incomingRps : 0;
      if (!st.killed && (st.queueUtilization >= 0.85 || dropRatio > 0.05)) {
        issues.push({
          id: `AP-010:${node.id}`,
          ruleId: 'AP-010',
          severity: 'error',
          category: 'dynamic',
          nodeIds: [node.id],
          titleKo: `런타임 병목 포화: ${node.label}`,
          titleEn: `Runtime Bottleneck Saturated: ${node.label}`,
          messageKo: `큐 점유율 ${Math.round(st.queueUtilization * 100)}%, 503 드롭 ${st.error503Rps.toFixed(1)} RPS로 용량이 한계에 도달했습니다.`,
          messageEn: `Queue at ${Math.round(st.queueUtilization * 100)}% with ${st.error503Rps.toFixed(1)} RPS HTTP 503 drops.`,
          remediationKo: '인스턴스를 스케일아웃하거나 앞단에 캐시·메시지 큐 버퍼를 추가하세요.',
          remediationEn: 'Scale out instances or buffer burst traffic with a Cache or Message Queue.',
        });
      }

      // AP-011: LLM 429 Rate Limit Throttling > 5%
      if (node.kind === 'llm-gateway' && st.incomingRps > 0.5) {
        const rate429 = st.rateLimited429Rps / st.incomingRps;
        if (rate429 > 0.05) {
          issues.push({
            id: `AP-011:${node.id}`,
            ruleId: 'AP-011',
            severity: 'error',
            category: 'dynamic',
            nodeIds: [node.id],
            titleKo: `LLM 429 한도 초과: ${node.label}`,
            titleEn: `LLM 429 Rate-Limit Throttling: ${node.label}`,
            messageKo: `${node.label} 요청의 ${Math.round(rate429 * 100)}%가 RPM/TPM 한도로 거부(HTTP 429)되고 있습니다.`,
            messageEn: `${Math.round(rate429 * 100)}% of calls to ${node.label} are throttled with HTTP 429.`,
            remediationKo: 'Semantic Cache 적중률을 높이거나 RPM/TPM 한도 상향·멀티 엔드포인트 분산을 적용하세요.',
            remediationEn: 'Add/tune Semantic Cache or raise RPM/TPM quotas across multi-region endpoints.',
          });
        }
      }
    }
  }

  // Sort: error -> warning -> info, then by ruleId
  const sevRank = { error: 0, warning: 1, info: 2 };
  issues.sort((a, b) => sevRank[a.severity] - sevRank[b.severity] || a.ruleId.localeCompare(b.ruleId));

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;
  const score = Math.max(0, Math.min(100, 100 - errorCount * 14 - warningCount * 7 - infoCount * 2));

  return {
    score,
    errorCount,
    warningCount,
    infoCount,
    issues,
  };
}

export class LocalRuleLinter implements ArchitectureAdvisor {
  readonly name = 'ArchPulse Local Rule Linter (12 Rules)';

  analyze(graph: ArchGraph, snapshot?: SimulationSnapshot | null): LintReport {
    return lintArchitecture(graph, snapshot);
  }
}
