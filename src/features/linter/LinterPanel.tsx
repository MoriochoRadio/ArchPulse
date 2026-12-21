import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Wand2 } from 'lucide-react';
import { getQuickFixDescriptor, lintArchitecture, type LintSeverity } from '../../core';
import { TRANSLATIONS } from '../../i18n/translations';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

interface LinterPanelProps {
  onJumpToProps?: () => void;
}

export const LinterPanel: React.FC<LinterPanelProps> = ({ onJumpToProps }) => {
  const [filter, setFilter] = useState<'all' | LintSeverity>('all');

  const graph = useWorkspaceStore((s) => s.document.graph);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const setSelectedNodes = useWorkspaceStore((s) => s.setSelectedNodes);
  const applyLinterQuickFix = useWorkspaceStore((s) => s.applyLinterQuickFix);
  const snapshot = useSimulationStore((s) => s.snapshot);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const report = useMemo(() => lintArchitecture(graph, snapshot), [graph, snapshot]);

  const filteredIssues = useMemo(
    () => (filter === 'all' ? report.issues : report.issues.filter((i) => i.severity === filter)),
    [report.issues, filter],
  );

  const scoreColor =
    report.score >= 85
      ? isDark
        ? 'text-emerald-400'
        : 'text-emerald-700'
      : report.score >= 60
        ? isDark
          ? 'text-amber-400'
          : 'text-amber-700'
        : isDark
          ? 'text-rose-400'
          : 'text-rose-600';

  const scoreBarColor =
    report.score >= 85
      ? 'bg-emerald-500'
      : report.score >= 60
        ? 'bg-amber-500'
        : 'bg-rose-500';

  const sevIcon = (sev: LintSeverity) => {
    if (sev === 'error') return <AlertCircle className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />;
    if (sev === 'warning') return <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />;
    return <Info className="h-3.5 w-3.5 text-blue-500 shrink-0 mt-0.5" />;
  };

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
      {/* Health Score Card */}
      <div
        className={`rounded-lg border p-3 ${
          isDark ? 'border-white/[0.08] bg-[#0e0f13]' : 'border-neutral-200 bg-neutral-50'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
            {t.linter.healthScore}
          </span>
          <span className={`font-mono-num text-lg font-semibold ${scoreColor}`}>
            {report.score}
            <span className="text-xs font-normal text-neutral-500">/100</span>
          </span>
        </div>
        <div
          className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${
            isDark ? 'bg-white/[0.08]' : 'bg-neutral-200'
          }`}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${scoreBarColor}`}
            style={{ width: `${report.score}%` }}
          />
        </div>
        <div className="font-mono-num mt-2 flex items-center justify-between text-[10.5px]">
          <span className={isDark ? 'text-rose-400' : 'text-rose-600'}>
            {t.linter.errors}: {report.errorCount}
          </span>
          <span className={isDark ? 'text-amber-400' : 'text-amber-700'}>
            {t.linter.warnings}: {report.warningCount}
          </span>
          <span className={isDark ? 'text-neutral-400' : 'text-neutral-600'}>
            {t.linter.infos}: {report.infoCount}
          </span>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="grid grid-cols-4 gap-1">
        {(['all', 'error', 'warning', 'info'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-md border py-1 text-[10px] font-medium transition-colors ${
              filter === key
                ? isDark
                  ? 'border-white/[0.2] bg-white/[0.1] text-white'
                  : 'border-neutral-900 bg-neutral-900 text-white'
                : isDark
                  ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-400 hover:bg-white/[0.05]'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100'
            }`}
          >
            {key === 'all'
              ? t.linter.filterAll
              : key === 'error'
                ? t.linter.errors
                : key === 'warning'
                  ? t.linter.warnings
                  : t.linter.infos}
          </button>
        ))}
      </div>

      {/* Issue List */}
      {filteredIssues.length === 0 ? (
        <div
          className={`rounded-lg border p-5 text-center ${
            isDark
              ? 'border-white/[0.08] bg-[#0e0f13] text-emerald-400'
              : 'border-neutral-200 bg-neutral-50 text-emerald-700'
          }`}
        >
          <CheckCircle2 className="mx-auto h-5 w-5 mb-1.5" />
          <p className="text-xs font-semibold">{t.linter.allClean}</p>
          <p className={`mt-1 text-[11px] ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
            {t.linter.allCleanSub}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredIssues.map((issue) => (
            <div
              key={issue.id}
              className={`rounded-lg border p-3 transition-colors ${
                isDark
                  ? 'border-white/[0.08] bg-[#0e0f13]'
                  : 'border-neutral-200 bg-neutral-50/70'
              }`}
            >
              <div className="flex items-start gap-2">
                {sevIcon(issue.severity)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        isDark
                          ? 'bg-white/[0.06] text-neutral-300'
                          : 'bg-neutral-200/80 text-neutral-800'
                      }`}
                    >
                      {issue.ruleId}
                    </span>
                    <span
                      className={`font-mono-num rounded px-1 py-0.5 text-[9px] font-semibold uppercase ${
                        issue.category === 'dynamic'
                          ? isDark
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-rose-100 text-rose-700'
                          : isDark
                            ? 'bg-white/[0.04] text-neutral-400'
                            : 'bg-neutral-200/60 text-neutral-600'
                      }`}
                    >
                      {issue.category === 'dynamic' ? 'LIVE' : 'STATIC'}
                    </span>
                  </div>
                  <h4 className="mt-1 text-xs font-semibold leading-snug">
                    {locale === 'ko' ? issue.titleKo : issue.titleEn}
                  </h4>
                  <p
                    className={`mt-1 text-[11px] leading-relaxed ${
                      isDark ? 'text-neutral-400' : 'text-neutral-600'
                    }`}
                  >
                    {locale === 'ko' ? issue.messageKo : issue.messageEn}
                  </p>
                  <div
                    className={`mt-2 rounded-md border px-2 py-1.5 text-[10.5px] leading-relaxed ${
                      isDark
                        ? 'border-white/[0.06] bg-white/[0.03] text-neutral-300'
                        : 'border-neutral-200 bg-white text-neutral-700'
                    }`}
                  >
                    {locale === 'ko' ? issue.remediationKo : issue.remediationEn}
                  </div>

                  {(() => {
                    const fixDesc = getQuickFixDescriptor(issue, graph);
                    return (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {fixDesc && (
                          <button
                            type="button"
                            onClick={() => applyLinterQuickFix(issue)}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                              isDark
                                ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                                : 'bg-neutral-900 text-white hover:bg-neutral-800'
                            }`}
                          >
                            <Wand2 className="h-3 w-3" />
                            <span>{locale === 'ko' ? fixDesc.labelKo : fixDesc.labelEn}</span>
                          </button>
                        )}
                        {issue.nodeIds.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedNodes(issue.nodeIds)}
                            className={`rounded-md border px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                              isDark
                                ? 'border-white/[0.12] bg-white/[0.05] text-neutral-200 hover:bg-white/[0.1]'
                                : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100'
                            }`}
                          >
                            {t.linter.highlightNodes}
                          </button>
                        )}
                        {issue.nodeIds.length === 1 && onJumpToProps && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedNodes(issue.nodeIds);
                              onJumpToProps();
                            }}
                            className={`rounded-md border px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                              isDark
                                ? 'border-white/[0.1] bg-transparent text-neutral-400 hover:bg-white/[0.06] hover:text-neutral-200'
                                : 'border-neutral-200 bg-transparent text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                            }`}
                          >
                            {t.linter.inspectFix}
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
