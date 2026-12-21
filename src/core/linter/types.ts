import type { ArchGraph } from '../model/types';
import type { SimulationSnapshot } from '../simulation/types';

export type LintSeverity = 'error' | 'warning' | 'info';
export type LintCategory = 'static' | 'dynamic';

export type LintRuleId =
  | 'AP-001'
  | 'AP-002'
  | 'AP-003'
  | 'AP-004'
  | 'AP-005'
  | 'AP-006'
  | 'AP-007'
  | 'AP-008'
  | 'AP-009'
  | 'AP-010'
  | 'AP-011'
  | 'AP-012';

export interface LintIssue {
  id: string;
  ruleId: LintRuleId;
  severity: LintSeverity;
  category: LintCategory;
  nodeIds: string[];
  edgeIds?: string[];
  titleKo: string;
  titleEn: string;
  messageKo: string;
  messageEn: string;
  remediationKo: string;
  remediationEn: string;
}

export interface LintReport {
  score: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  issues: LintIssue[];
}

/**
 * Extension boundary defined in ADR-003:
 * Core uses LocalRuleLinter (100% Zero-API), while allowing optional BYOK advisors in the future.
 */
export interface ArchitectureAdvisor {
  readonly name: string;
  analyze(graph: ArchGraph, snapshot?: SimulationSnapshot | null): LintReport;
}
