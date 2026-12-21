import React, { useMemo } from 'react';
import { Server, Sparkles } from 'lucide-react';
import { CATEGORY_COLORS, estimateMonthlyCost } from '../../core';
import { TRANSLATIONS } from '../../i18n/translations';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

function formatUsd(amount: number): string {
  if (amount >= 100000) return `$${(amount / 1000).toFixed(1)}k`;
  return `$${Math.round(amount).toLocaleString()}`;
}

export const CostPanel: React.FC = () => {
  const graph = useWorkspaceStore((s) => s.document.graph);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const setSelectedNodes = useWorkspaceStore((s) => s.setSelectedNodes);
  const snapshot = useSimulationStore((s) => s.snapshot);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const report = useMemo(() => estimateMonthlyCost(graph, snapshot), [graph, snapshot]);
  const total = Math.max(1, report.totalMonthlyUsd);
  const infraPct = Math.round((report.monthlyInfraUsd / total) * 100);
  const llmPct = 100 - infraPct;

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
      {/* Total Monthly Spend Summary */}
      <div
        className={`rounded-lg border p-3.5 ${
          isDark ? 'border-white/[0.08] bg-[#0e0f13]' : 'border-neutral-200 bg-neutral-50'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
            {t.cost.totalMonthly}
          </span>
          <span
            className={`font-mono-num rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
              report.isLiveProjection
                ? isDark
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-emerald-100 text-emerald-800'
                : isDark
                  ? 'bg-white/[0.06] text-neutral-400'
                  : 'bg-neutral-200 text-neutral-700'
            }`}
          >
            {report.isLiveProjection ? 'LIVE RPS' : 'STATIC'}
          </span>
        </div>

        <div
          className={`font-mono-num mt-1.5 text-2xl font-semibold tracking-tight ${
            isDark ? 'text-neutral-100' : 'text-neutral-900'
          }`}
        >
          ${Math.round(report.totalMonthlyUsd).toLocaleString()}
          <span className="ml-1 text-xs font-normal text-neutral-500">/mo</span>
        </div>

        {/* Infra vs LLM Split Bar */}
        <div
          className={`mt-3 h-1.5 w-full overflow-hidden rounded-full flex ${
            isDark ? 'bg-white/[0.08]' : 'bg-neutral-200'
          }`}
        >
          <div
            className="h-full bg-blue-500 transition-all duration-300"
            style={{ width: `${infraPct}%` }}
          />
          <div
            className="h-full bg-violet-500 transition-all duration-300"
            style={{ width: `${llmPct}%` }}
          />
        </div>

        <div className="font-mono-num mt-2 grid grid-cols-2 gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <Server className={`h-3 w-3 shrink-0 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
            <span className={isDark ? 'text-neutral-400' : 'text-neutral-600'}>{t.cost.infra}:</span>
            <strong className={isDark ? 'text-neutral-200' : 'text-neutral-900'}>
              {formatUsd(report.monthlyInfraUsd)}
            </strong>
          </div>
          <div className="flex items-center gap-1.5 justify-end">
            <Sparkles
              className={`h-3 w-3 shrink-0 ${isDark ? 'text-violet-400' : 'text-violet-600'}`}
            />
            <span className={isDark ? 'text-neutral-400' : 'text-neutral-600'}>
              {t.cost.llmTokens}:
            </span>
            <strong className={isDark ? 'text-violet-300' : 'text-violet-700'}>
              {formatUsd(report.monthlyLlmTokensUsd)}
            </strong>
          </div>
        </div>

        {report.isLiveProjection ? (
          <div
            className={`font-mono-num mt-2.5 flex items-center justify-between border-t pt-2 text-[11px] ${
              isDark
                ? 'border-white/[0.08] text-neutral-400'
                : 'border-neutral-200 text-neutral-600'
            }`}
          >
            <span>{t.cost.per1MReq}</span>
            <strong className={isDark ? 'text-neutral-200' : 'text-neutral-900'}>
              ${report.costPer1MRequestsUsd.toFixed(2)}
            </strong>
          </div>
        ) : (
          <p className={`mt-2.5 text-[10.5px] ${isDark ? 'text-neutral-500' : 'text-neutral-600'}`}>
            {t.cost.runForTokensHint}
          </p>
        )}
      </div>

      {/* Per-Node Cost Breakdown */}
      <div className="space-y-1.5">
        <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
          {t.cost.nodeBreakdown}
        </h3>

        {report.items.map((item) => {
          const sharePct = Math.round((item.totalMonthlyUsd / total) * 100);
          return (
            <button
              key={item.nodeId}
              type="button"
              onClick={() => setSelectedNodes([item.nodeId])}
              className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                isDark
                  ? 'border-white/[0.07] bg-[#0e0f13] hover:border-white/[0.15] hover:bg-white/[0.04]'
                  : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
                  />
                  <span className="truncate text-xs font-medium">{item.label}</span>
                  <span className="font-mono-num text-[10px] text-neutral-500">
                    ×{item.instances}
                  </span>
                </div>
                <span className="font-mono-num text-xs font-semibold shrink-0">
                  {formatUsd(item.totalMonthlyUsd)}
                </span>
              </div>

              <div
                className={`mt-1.5 h-1 w-full overflow-hidden rounded-full ${
                  isDark ? 'bg-white/[0.06]' : 'bg-neutral-200'
                }`}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(2, sharePct)}%`,
                    backgroundColor:
                      item.monthlyLlmTokensUsd > item.monthlyInfraUsd
                        ? '#8b5cf6'
                        : CATEGORY_COLORS[item.category],
                  }}
                />
              </div>

              <div
                className={`font-mono-num mt-1 flex items-center justify-between text-[10px] ${
                  isDark ? 'text-neutral-500' : 'text-neutral-600'
                }`}
              >
                <span>
                  {t.cost.infra} {formatUsd(item.monthlyInfraUsd)}
                  {item.monthlyLlmTokensUsd > 0 && (
                    <span className={`ml-2 ${isDark ? 'text-violet-400' : 'text-violet-700'}`}>
                      + LLM {formatUsd(item.monthlyLlmTokensUsd)} (
                      {item.monthlyTokensMillions.toFixed(0)}M tok)
                    </span>
                  )}
                </span>
                <span>{sharePct}%</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
