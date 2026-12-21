import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import { lintArchitecture, type LintSeverity } from '../../core';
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
      ? 'text-emerald-400'
      : report.score >= 60
        ? 'text-amber-400'
        : 'text-rose-400';
  const scoreBarColor =
    report.score >= 85
      ? 'bg-emerald-500'
      : report.score >= 60
        ? 'bg-amber-500'
        : 'bg-rose-500';

  const sevIcon = (sev: LintSeverity) => {
    if (sev === 'error') return <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />;
    if (sev === 'warning') return <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
    return <Info className="h-3.5 w-3.5 text-sky-400 shrink-0" />;
  };

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
      {/* Health Score Card */}
      <div
        className={`rounded-xl border p-3 ${
          isDark ? 'border-slate-800 bg-slate-900/80' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t.linter.healthScore}
          </span>
          <span className={`font-mono-num text-xl font-bold ${scoreColor}`}>
            {report.score}
            <span className="text-xs font-normal text-slate-500">/100</span>
          </span>
        </div>
        <div
          className={`mt-2 h-2 w-full overflow-hidden rounded-full ${
            isDark ? 'bg-slate-800' : 'bg-slate-200'
          }`}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${scoreBarColor}`}
            style={{ width: `${report.score}%` }}
          />
        </div>
        <div className="font-mono-num mt-2.5 flex items-center justify-between text-[11px]">
          <span className="text-rose-400">
            {t.linter.errors}: {report.errorCount}
          </span>
          <span className="text-amber-400">
            {t.linter.warnings}: {report.warningCount}
          </span>
          <span className="text-sky-400">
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
            className={`rounded-lg border py-1 text-[10px] font-semibold uppercase transition-colors ${
              filter === key
                ? isDark
                  ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-300'
                  : 'border-cyan-500 bg-cyan-100 text-cyan-800'
                : isDark
                  ? 'border-slate-800 bg-slate-900 text-slate-400 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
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
          className={`rounded-xl border p-5 text-center ${
            isDark
              ? 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          <CheckCircle2 className="mx-auto h-6 w-6 mb-1.5" />
          <p className="text-xs font-semibold">{t.linter.allClean}</p>
          <p className="mt-1 text-[11px] opacity-80">{t.linter.allCleanSub}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredIssues.map((issue) => (
            <div
              key={issue.id}
              className={`rounded-xl border p-3 transition-colors ${
                issue.severity === 'error'
                  ? isDark
                    ? 'border-rose-500/30 bg-rose-950/20'
                    : 'border-rose-200 bg-rose-50/70'
                  : issue.severity === 'warning'
                    ? isDark
                      ? 'border-amber-500/30 bg-amber-950/15'
                      : 'border-amber-200 bg-amber-50/70'
                    : isDark
                      ? 'border-sky-500/25 bg-slate-900/70'
                      : 'border-sky-200 bg-sky-50/50'
              }`}
            >
              <div className="flex items-start gap-2">
                {sevIcon(issue.severity)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        isDark ? 'bg-slate-800/80 text-slate-200' : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {issue.ruleId}
                    </span>
                    <span
                      className={`font-mono-num rounded px-1 py-0.5 text-[9px] font-semibold uppercase ${
                        issue.category === 'dynamic'
                          ? isDark
                            ? 'bg-violet-500/20 text-violet-300'
                            : 'bg-violet-100 text-violet-800'
                          : isDark
                            ? 'bg-slate-700/60 text-slate-300'
                            : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      {issue.category === 'dynamic' ? 'LIVE' : 'STATIC'}
                    </span>
                  </div>
                  <h4 className="mt-1 text-xs font-semibold leading-snug">
                    {locale === 'ko' ? issue.titleKo : issue.titleEn}
                  </h4>
                  <p className={`mt-1 text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {locale === 'ko' ? issue.messageKo : issue.messageEn}
                  </p>
                  <div
                    className={`mt-2 flex items-start gap-1.5 rounded-lg px-2 py-1.5 text-[10.5px] ${
                      isDark
                        ? 'bg-slate-950/60 text-cyan-300'
                        : 'border border-cyan-200 bg-white text-cyan-900'
                    }`}
                  >
                    <Sparkles className="h-3 w-3 mt-0.5 shrink-0" />
                    <span>{locale === 'ko' ? issue.remediationKo : issue.remediationEn}</span>
                  </div>

                  {issue.nodeIds.length > 0 && (
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedNodes(issue.nodeIds)}
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                          isDark
                            ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300 hover:bg-cyan-500/25'
                            : 'bg-cyan-100 border-cyan-400 text-cyan-900 hover:bg-cyan-200'
                        }`}
                      >
                        {t.linter.highlightNodes}
                      </button>
                      {issue.nodeIds.length === 1 && onJumpToProps && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedNodes(issue.nodeIds);
                            onJumpToProps();
                          }}
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                            isDark
                              ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                              : 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200'
                          }`}
                        >
                          {t.linter.inspectFix}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
