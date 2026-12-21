import { getCatalogEntry } from '../model/catalog';
import type { ArchGraph, NodeCategory, NodeKind } from '../model/types';
import type { SimulationSnapshot } from '../simulation/types';

/** 30-day month = 2,592,000 seconds (docs/03 §3.7) */
export const SECONDS_PER_MONTH = 2_592_000;

export interface NodeCostItem {
  nodeId: string;
  label: string;
  kind: NodeKind;
  category: NodeCategory;
  instances: number;
  monthlyInfraUsd: number;
  monthlyLlmTokensUsd: number;
  totalMonthlyUsd: number;
  effectiveLlmRps: number;
  monthlyTokensMillions: number;
}

export interface CostReport {
  monthlyInfraUsd: number;
  monthlyLlmTokensUsd: number;
  totalMonthlyUsd: number;
  costPer1MRequestsUsd: number;
  totalIngressRps: number;
  isLiveProjection: boolean;
  items: NodeCostItem[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Estimates fixed monthly cloud infrastructure spend plus dynamic LLM token spend
 * based on live simulation throughput (docs/03 §3.7, FR-403).
 */
export function estimateMonthlyCost(
  graph: ArchGraph,
  snapshot?: SimulationSnapshot | null,
): CostReport {
  const isLive = snapshot !== undefined && snapshot !== null && snapshot.tick > 0;
  let monthlyInfraUsd = 0;
  let monthlyLlmTokensUsd = 0;
  const items: NodeCostItem[] = [];

  for (const node of graph.nodes) {
    const entry = getCatalogEntry(node.kind);
    const infra = node.config.instances * node.config.monthlyCostPerInstanceUsd;
    let llmTokenCost = 0;
    let effectiveLlmRps = 0;
    let monthlyTokensMillions = 0;

    if (node.kind === 'llm-gateway' && node.config.llm && isLive) {
      const stat = snapshot.nodeStats[node.id];
      if (stat && !stat.killed) {
        effectiveLlmRps = Math.max(0, stat.processedRps - stat.rateLimited429Rps);
        const monthlyReqs = effectiveLlmRps * SECONDS_PER_MONTH;
        const llm = node.config.llm;
        const costPerReq =
          (llm.avgInputTokens * llm.inputCostPer1M + llm.avgOutputTokens * llm.outputCostPer1M) /
          1_000_000;
        llmTokenCost = monthlyReqs * costPerReq;
        monthlyTokensMillions =
          (monthlyReqs * (llm.avgInputTokens + llm.avgOutputTokens)) / 1_000_000;
      }
    }

    const total = infra + llmTokenCost;
    monthlyInfraUsd += infra;
    monthlyLlmTokensUsd += llmTokenCost;

    items.push({
      nodeId: node.id,
      label: node.label,
      kind: node.kind,
      category: entry.category,
      instances: node.config.instances,
      monthlyInfraUsd: round2(infra),
      monthlyLlmTokensUsd: round2(llmTokenCost),
      totalMonthlyUsd: round2(total),
      effectiveLlmRps: round2(effectiveLlmRps),
      monthlyTokensMillions: round2(monthlyTokensMillions),
    });
  }

  items.sort((a, b) => b.totalMonthlyUsd - a.totalMonthlyUsd);

  const totalMonthlyUsd = round2(monthlyInfraUsd + monthlyLlmTokensUsd);
  const totalIngressRps = isLive ? snapshot.summary.totalIngressRps : 0;
  const monthlyIngressReqs = totalIngressRps * SECONDS_PER_MONTH;
  const costPer1MRequestsUsd =
    monthlyIngressReqs > 0 ? round2((totalMonthlyUsd / monthlyIngressReqs) * 1_000_000) : 0;

  return {
    monthlyInfraUsd: round2(monthlyInfraUsd),
    monthlyLlmTokensUsd: round2(monthlyLlmTokensUsd),
    totalMonthlyUsd,
    costPer1MRequestsUsd,
    totalIngressRps: round2(totalIngressRps),
    isLiveProjection: isLive,
    items,
  };
}
