import React, { useMemo } from 'react';
import { DollarSign, Server, Sparkles } from 'lucide-react';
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
        className={`rounded-xl border p-3.5 ${
          isDark
            ? 'border-emerald-500/25 bg-gradient-to-br from-slate-900 to-emerald-950/20'
            : 'border-emerald-200 bg-emerald-50/50'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
            {t.cost.totalMonthly}
          </span>
          <span
            className={`font-mono-num rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
              report.isLiveProjection
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {report.isLiveProjection ? 'LIVE RPS' : 'STATIC'}
          </span>
        </div>

        <div className="font-mono-num mt-1.5 text-2xl font-bold text-emerald-400">
          ${Math.round(report.totalMonthlyUsd).toLocaleString()}
          <span className="ml-1 text-xs font-normal text-slate-400">/mo</span>
        </div>

        {/* Infra vs LLM Split Bar */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800 flex">
          <div
            className="h-full bg-cyan-500 transition-all duration-300"
            style={{ width: `${infraPct}%` }}
          />
          <div
            className="h-full bg-violet-500 transition-all duration-300"
            style={{ width: `${llmPct}%` }}
          />
        </div>

        <div className="font-mono-num mt-2 grid grid-cols-2 gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <Server className="h-3 w-3 text-cyan-400 shrink-0" />
            <span className="text-slate-400">{t.cost.infra}:</span>
            <strong className="text-cyan-300">{formatUsd(report.monthlyInfraUsd)}</strong>
          </div>
          <div className="flex items-center gap-1.5 justify-end">
            <Sparkles className="h-3 w-3 text-violet-400 shrink-0" />
            <span className="text-slate-400">{t.cost.llmTokens}:</span>
            <strong className="text-violet-300">{formatUsd(report.monthlyLlmTokensUsd)}</strong>
          </div>
        </div>

        {report.isLiveProjection ? (
          <div className="font-mono-num mt-2.5 flex items-center justify-between border-t border-slate-800/70 pt-2 text-[11px] text-slate-400">
            <span>{t.cost.per1MReq}</span>
            <strong className="text-slate-200">${report.costPer1MRequestsUsd.toFixed(2)}</strong>
          </div>
        ) : (
          <p className="mt-2.5 text-[10.5px] text-slate-400">{t.cost.runForTokensHint}</p>
        )}
      </div>

      {/* Per-Node Cost Breakdown */}
      <div className="space-y-1.5">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                  ? 'border-slate-800/80 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-800/70'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
                  />
                  <span className="truncate text-xs font-medium">{item.label}</span>
                  <span className="font-mono-num text-[10px] text-slate-500">×{item.instances}</span>
                </div>
                <span className="font-mono-num text-xs font-semibold shrink-0">
                  {formatUsd(item.totalMonthlyUsd)}
                </span>
              </div>

              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800/80">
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

              <div className="font-mono-num mt-1 flex items-center justify-between text-[10px] text-slate-500">
                <span>
                  {t.cost.infra} {formatUsd(item.monthlyInfraUsd)}
                  {item.monthlyLlmTokensUsd > 0 && (
                    <span className="ml-2 text-violet-400">
                      + LLM {formatUsd(item.monthlyLlmTokensUsd)} ({item.monthlyTokensMillions.toFixed(0)}M tok)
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
