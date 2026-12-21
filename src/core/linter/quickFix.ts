import { cloneGraph } from '../commands/commandEngine';
import { applyLayeredLayout } from '../io/layout';
import { createEdge, createNodeFromCatalog } from '../model/catalog';
import type { ArchGraph, ArchNode, NodeKind } from '../model/types';
import type { LintIssue } from './types';

export interface QuickFixDescriptor {
  labelKo: string;
  labelEn: string;
}

export interface QuickFixResult {
  graph: ArchGraph;
  focusNodeIds: string[];
  summaryKo: string;
  summaryEn: string;
}

function hasUpstreamOfKind(graph: ArchGraph, targetId: string, kind: NodeKind): boolean {
  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const rev = new Map<string, string[]>();
  for (const n of graph.nodes) rev.set(n.id, []);
  for (const e of graph.edges) {
    rev.get(e.targetId)?.push(e.sourceId);
  }
  const visited = new Set<string>();
  const q = [targetId];
  while (q.length > 0) {
    const cur = q.shift()!;
    for (const prev of rev.get(cur) ?? []) {
      if (!visited.has(prev)) {
        visited.add(prev);
        if (nodeMap.get(prev)?.kind === kind) return true;
        q.push(prev);
      }
    }
  }
  return false;
}

/**
 * Returns a localized button label if a 1-click Quick Fix is available for the given LintIssue.
 */
export function getQuickFixDescriptor(
  issue: LintIssue,
  graph: ArchGraph,
): QuickFixDescriptor | null {
  switch (issue.ruleId) {
    case 'AP-001':
      return { labelKo: '×2 이중화', labelEn: 'Scale to ×2' };
    case 'AP-002':
      return { labelKo: '안전 타임아웃 설정', labelEn: 'Set Safe Timeout' };
    case 'AP-003':
      return { labelKo: '서킷 브레이커 켜기', labelEn: 'Enable Circuit Breaker' };
    case 'AP-004':
      return { labelKo: '재시도 제한 · CB 보호', labelEn: 'Cap Retries & Enable CB' };
    case 'AP-005':
      return { labelKo: '순환 연결 제거', labelEn: 'Break Cycle Edge' };
    case 'AP-006':
      return { labelKo: 'Redis 캐시 자동 삽입', labelEn: 'Insert Redis Cache' };
    case 'AP-007':
      return { labelKo: '시맨틱 캐시 자동 삽입', labelEn: 'Insert Semantic Cache' };
    case 'AP-008':
      return { labelKo: 'API 게이트웨이 앞단 삽입', labelEn: 'Add API Gateway' };
    case 'AP-009':
      return { labelKo: '고립 노드 자동 연결', labelEn: 'Auto-Wire Orphans' };
    case 'AP-010':
      return { labelKo: '인스턴스 자동 증설', labelEn: 'Auto-Scale Instances' };
    case 'AP-011': {
      const llmId = issue.nodeIds[0];
      if (llmId && !hasUpstreamOfKind(graph, llmId, 'semantic-cache')) {
        return { labelKo: '시맨틱 캐시 자동 삽입', labelEn: 'Insert Semantic Cache' };
      }
      return { labelKo: 'LLM 한도 ×2 확장', labelEn: 'Double LLM Quotas' };
    }
    case 'AP-012':
      return { labelKo: '비동기 큐 자동 삽입', labelEn: 'Insert Async Queue' };
    default:
      return null;
  }
}

/**
 * Applies a deterministic, pure 1-click Quick Fix to resolve a Linter issue.
 * Intended to be dispatched via `{ type: 'replace-graph', graph }` so Ctrl+Z cleanly undoes it.
 */
export function applyLintQuickFix(
  graph: ArchGraph,
  issue: LintIssue,
  locale: 'ko' | 'en' = 'ko',
): QuickFixResult | null {
  const next = cloneGraph(graph);
  const findNode = (id: string | undefined): ArchNode | undefined =>
    id ? next.nodes.find((n) => n.id === id) : undefined;

  switch (issue.ruleId) {
    case 'AP-001': {
      const node = findNode(issue.nodeIds[0]);
      if (!node) return null;
      node.config.instances = Math.max(2, node.config.instances);
      return {
        graph: next,
        focusNodeIds: [node.id],
        summaryKo: `${node.label} 인스턴스를 ×${node.config.instances}로 이중화했습니다.`,
        summaryEn: `Scaled ${node.label} to ×${node.config.instances} for redundancy.`,
      };
    }

    case 'AP-002': {
      const caller = findNode(issue.nodeIds[0]);
      if (!caller) return null;
      const callsLlm = issue.nodeIds.some((id) => findNode(id)?.kind === 'llm-gateway');
      caller.config.timeoutMs = callsLlm ? 15000 : 2500;
      return {
        graph: next,
        focusNodeIds: [caller.id],
        summaryKo: `${caller.label} 타임아웃을 ${caller.config.timeoutMs}ms로 설정했습니다.`,
        summaryEn: `Set ${caller.label} timeout to ${caller.config.timeoutMs}ms.`,
      };
    }

    case 'AP-003': {
      const caller = findNode(issue.nodeIds[0]);
      if (!caller) return null;
      caller.config.circuitBreaker = {
        enabled: true,
        errorRateThreshold: caller.config.circuitBreaker?.errorRateThreshold ?? 0.45,
        minRpsToTrip: caller.config.circuitBreaker?.minRpsToTrip ?? 5,
        openDurationMs: caller.config.circuitBreaker?.openDurationMs ?? 5000,
        halfOpenProbeRatio: caller.config.circuitBreaker?.halfOpenProbeRatio ?? 0.1,
      };
      return {
        graph: next,
        focusNodeIds: [caller.id],
        summaryKo: `${caller.label}의 서킷 브레이커를 활성화했습니다.`,
        summaryEn: `Enabled Circuit Breaker on ${caller.label}.`,
      };
    }

    case 'AP-004': {
      const node = findNode(issue.nodeIds[0]);
      if (!node) return null;
      node.config.maxRetries = Math.min(2, node.config.maxRetries ?? 2);
      if (node.config.timeoutMs === 0) node.config.timeoutMs = 3000;
      node.config.circuitBreaker = {
        enabled: true,
        errorRateThreshold: node.config.circuitBreaker?.errorRateThreshold ?? 0.45,
        minRpsToTrip: node.config.circuitBreaker?.minRpsToTrip ?? 5,
        openDurationMs: node.config.circuitBreaker?.openDurationMs ?? 5000,
        halfOpenProbeRatio: node.config.circuitBreaker?.halfOpenProbeRatio ?? 0.1,
      };
      return {
        graph: next,
        focusNodeIds: [node.id],
        summaryKo: `${node.label}에 재시도 제한(×${node.config.maxRetries})과 서킷 브레이커를 적용했습니다.`,
        summaryEn: `Capped retries (×${node.config.maxRetries}) and enabled Circuit Breaker on ${node.label}.`,
      };
    }

    case 'AP-005': {
      const cycleSet = new Set(issue.nodeIds);
      const backEdge = [...next.edges]
        .reverse()
        .find((e) => cycleSet.has(e.sourceId) && cycleSet.has(e.targetId));
      if (!backEdge) return null;
      next.edges = next.edges.filter((e) => e.id !== backEdge.id);
      return {
        graph: next,
        focusNodeIds: [backEdge.sourceId, backEdge.targetId],
        summaryKo: '순환 참조를 유발하던 연결선을 제거했습니다.',
        summaryEn: 'Removed the cyclic back-edge to restore a clean DAG.',
      };
    }

    case 'AP-006': {
      const edgeId = issue.edgeIds?.[0];
      const directEdge = edgeId
        ? next.edges.find((e) => e.id === edgeId)
        : next.edges.find(
            (e) => e.sourceId === issue.nodeIds[0] && e.targetId === issue.nodeIds[1],
          );
      if (!directEdge) return null;

      const cache = createNodeFromCatalog('cache-redis', { x: 0, y: 0 }, {
        locale,
        configOverrides: { instances: 2, cacheHitRate: 0.8 },
      });
      next.nodes.push(cache);
      next.edges = next.edges.filter((e) => e.id !== directEdge.id);
      next.edges.push(
        createEdge(directEdge.sourceId, cache.id, {
          label: directEdge.label ?? (locale === 'ko' ? '조회 캐시' : 'Read Cache'),
          weight: directEdge.weight,
          networkLatencyMs: 2,
        }),
        createEdge(cache.id, directEdge.targetId, {
          label: 'Cache Miss',
          networkLatencyMs: 3,
        }),
      );
      return {
        graph: applyLayeredLayout(next),
        focusNodeIds: [cache.id],
        summaryKo: 'API 서버와 DB 사이에 Redis 캐시를 자동 삽입했습니다.',
        summaryEn: 'Inserted a Redis Cache tier between API Server and RDBMS.',
      };
    }

    case 'AP-007': {
      const llm = findNode(issue.nodeIds[0]);
      if (!llm) return null;
      const incoming = next.edges.filter((e) => e.targetId === llm.id);

      const sc = createNodeFromCatalog('semantic-cache', { x: 0, y: 0 }, {
        locale,
        configOverrides: { instances: 2, cacheHitRate: 0.6, timeoutMs: 15000 },
      });
      next.nodes.push(sc);

      for (const e of incoming) {
        e.targetId = sc.id;
      }
      next.edges.push(
        createEdge(sc.id, llm.id, {
          label: 'Cache Miss',
          networkLatencyMs: 8,
        }),
      );
      return {
        graph: applyLayeredLayout(next),
        focusNodeIds: [sc.id],
        summaryKo: `${llm.label} 앞단에 시맨틱 캐시를 자동 삽입했습니다.`,
        summaryEn: `Inserted a Semantic Cache upstream of ${llm.label}.`,
      };
    }

    case 'AP-008': {
      const agent = findNode(issue.nodeIds[0]);
      if (!agent) return null;
      const incoming = next.edges.filter((e) => e.targetId === agent.id);
      const gw = createNodeFromCatalog('api-gateway', { x: 0, y: 0 }, {
        locale,
        configOverrides: {
          instances: 2,
          timeoutMs: 15000,
          circuitBreaker: {
            enabled: true,
            errorRateThreshold: 0.45,
            minRpsToTrip: 5,
            openDurationMs: 5000,
            halfOpenProbeRatio: 0.1,
          },
        },
      });
      next.nodes.push(gw);
      for (const e of incoming) {
        e.targetId = gw.id;
      }
      next.edges.push(
        createEdge(gw.id, agent.id, {
          label: 'Rate Guard',
          networkLatencyMs: 3,
        }),
      );
      return {
        graph: applyLayeredLayout(next),
        focusNodeIds: [gw.id],
        summaryKo: `${agent.label} 앞단에 API 게이트웨이를 자동 삽입했습니다.`,
        summaryEn: `Inserted an API Gateway upstream of ${agent.label}.`,
      };
    }

    case 'AP-009': {
      const orphanSet = new Set(issue.nodeIds);
      const reachableNodes = next.nodes.filter((n) => !orphanSet.has(n.id));
      const anchor =
        reachableNodes.find((n) => n.kind === 'api-server') ??
        reachableNodes.find((n) => n.kind === 'agent-orchestrator') ??
        reachableNodes.find((n) => n.kind === 'api-gateway') ??
        reachableNodes.find((n) => n.kind === 'traffic-source') ??
        reachableNodes[0];

      if (!anchor) return null;
      const connectedIds: string[] = [];
      for (const oid of issue.nodeIds) {
        const orphan = findNode(oid);
        if (!orphan || orphan.kind === 'traffic-source') continue;
        // Connect only root orphans (no incoming edge from another orphan)
        const hasIncoming = next.edges.some((e) => e.targetId === orphan.id);
        if (!hasIncoming) {
          next.edges.push(
            createEdge(anchor.id, orphan.id, {
              mode: orphan.kind === 'message-queue' || orphan.kind === 'worker-service' ? 'async' : 'sync',
              networkLatencyMs: 4,
            }),
          );
          connectedIds.push(orphan.id);
        }
      }
      if (connectedIds.length === 0) return null;
      return {
        graph: next,
        focusNodeIds: connectedIds,
        summaryKo: `${anchor.label}에서 고립 노드 ${connectedIds.length}개를 자동 연결했습니다.`,
        summaryEn: `Auto-wired ${connectedIds.length} orphan node(s) from ${anchor.label}.`,
      };
    }

    case 'AP-010': {
      const node = findNode(issue.nodeIds[0]);
      if (!node) return null;
      const nextInst = Math.min(
        32,
        Math.max(node.config.instances + 2, Math.ceil(node.config.instances * 1.5)),
      );
      node.config.instances = nextInst;
      return {
        graph: next,
        focusNodeIds: [node.id],
        summaryKo: `병목 해소를 위해 ${node.label} 인스턴스를 ×${nextInst}로 증설했습니다.`,
        summaryEn: `Auto-scaled ${node.label} to ×${nextInst} to relieve bottleneck saturation.`,
      };
    }

    case 'AP-011': {
      const llm = findNode(issue.nodeIds[0]);
      if (!llm) return null;
      if (!hasUpstreamOfKind(next, llm.id, 'semantic-cache')) {
        const incoming = next.edges.filter((e) => e.targetId === llm.id);
        const sc = createNodeFromCatalog('semantic-cache', { x: 0, y: 0 }, {
          locale,
          configOverrides: { instances: 2, cacheHitRate: 0.65, timeoutMs: 15000 },
        });
        next.nodes.push(sc);
        for (const e of incoming) e.targetId = sc.id;
        next.edges.push(createEdge(sc.id, llm.id, { label: 'Cache Miss', networkLatencyMs: 8 }));
        return {
          graph: applyLayeredLayout(next),
          focusNodeIds: [sc.id],
          summaryKo: `LLM 429 완화를 위해 ${llm.label} 앞단에 시맨틱 캐시를 삽입했습니다.`,
          summaryEn: `Inserted a Semantic Cache ahead of ${llm.label} to mitigate 429 storms.`,
        };
      }
      if (llm.config.llm) {
        llm.config.llm.rpmLimit = Math.round(llm.config.llm.rpmLimit * 2);
        llm.config.llm.tpmLimit = Math.round(llm.config.llm.tpmLimit * 2);
        llm.config.instances = Math.min(16, llm.config.instances + 1);
      }
      return {
        graph: next,
        focusNodeIds: [llm.id],
        summaryKo: `${llm.label}의 RPM/TPM 한도를 2배로 확장했습니다.`,
        summaryEn: `Doubled RPM/TPM quotas on ${llm.label}.`,
      };
    }

    case 'AP-012': {
      const edgeId = issue.edgeIds?.[0];
      const blockingEdge = edgeId
        ? next.edges.find((e) => e.id === edgeId)
        : next.edges.find(
            (e) => e.sourceId === issue.nodeIds[0] && e.targetId === issue.nodeIds[1],
          );
      if (!blockingEdge) return null;

      const mq = createNodeFromCatalog('message-queue', { x: 0, y: 0 }, {
        locale,
        configOverrides: { instances: 2 },
      });
      next.nodes.push(mq);
      next.edges = next.edges.filter((e) => e.id !== blockingEdge.id);
      next.edges.push(
        createEdge(blockingEdge.sourceId, mq.id, {
          label: locale === 'ko' ? '비동기 발행' : 'Async Publish',
          mode: 'async',
          weight: blockingEdge.weight,
          networkLatencyMs: 3,
        }),
        createEdge(mq.id, blockingEdge.targetId, {
          label: locale === 'ko' ? '작업 소비' : 'Consume',
          mode: 'async',
          networkLatencyMs: 3,
        }),
      );
      return {
        graph: applyLayeredLayout(next),
        focusNodeIds: [mq.id],
        summaryKo: '동기 워커 호출을 비동기 메시지 큐 파이프라인으로 자동 전환했습니다.',
        summaryEn: 'Inserted an asynchronous Message Queue to decouple the blocking worker call.',
      };
    }

    default:
      return null;
  }
}
