import React, { useMemo, useState } from 'react';
import { DollarSign, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { estimateMonthlyCost, lintArchitecture } from '../../core';
import { TRANSLATIONS } from '../../i18n/translations';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { CostPanel } from '../cost/CostPanel';
import { LinterPanel } from '../linter/LinterPanel';
import { InspectorPanel } from './InspectorPanel';

export type RightPanelTab = 'props' | 'lint' | 'cost';

export const RightStudioSidebar: React.FC = () => {
  const [activeTab, setActiveTab] = useState<RightPanelTab>('props');

  const graph = useWorkspaceStore((s) => s.document.graph);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const snapshot = useSimulationStore((s) => s.snapshot);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const lintReport = useMemo(() => lintArchitecture(graph, snapshot), [graph, snapshot]);
  const costReport = useMemo(() => estimateMonthlyCost(graph, snapshot), [graph, snapshot]);

  const issueBadgeCount = lintReport.errorCount + lintReport.warningCount;
  const compactCost =
    costReport.totalMonthlyUsd >= 10000
      ? `$${(costReport.totalMonthlyUsd / 1000).toFixed(0)}k`
      : `$${Math.round(costReport.totalMonthlyUsd).toLocaleString()}`;

  const tabClass = (tab: RightPanelTab) =>
    `flex flex-1 items-center justify-center gap-1.5 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
      activeTab === tab
        ? 'border-cyan-400 text-cyan-400'
        : isDark
          ? 'border-transparent text-slate-400 hover:text-slate-200'
          : 'border-transparent text-slate-500 hover:text-slate-800'
    }`;

  return (
    <aside
      className={`flex h-full w-80 shrink-0 flex-col border-l ${
        isDark
          ? 'border-slate-800/90 bg-[#0e1524] text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* 3-Tab Header: [Props] [Lint] [Cost] */}
      <div
        className={`flex shrink-0 border-b px-1 ${
          isDark ? 'border-slate-800/90 bg-[#0c1220]' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <button type="button" onClick={() => setActiveTab('props')} className={tabClass('props')}>
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>{t.cost.propsTabLabel}</span>
        </button>

        <button type="button" onClick={() => setActiveTab('lint')} className={tabClass('lint')}>
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>{t.linter.tabLabel}</span>
          {issueBadgeCount > 0 && (
            <span
              className={`font-mono-num rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                lintReport.errorCount > 0
                  ? isDark
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-rose-100 text-rose-700'
                  : isDark
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-amber-100 text-amber-800'
              }`}
            >
              {issueBadgeCount}
            </span>
          )}
        </button>

        <button type="button" onClick={() => setActiveTab('cost')} className={tabClass('cost')}>
          <DollarSign className="h-3.5 w-3.5" />
          <span>{t.cost.tabLabel}</span>
          <span className={`font-mono-num text-[10px] font-semibold ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
            {compactCost}
          </span>
        </button>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'props' && <InspectorPanel embedded />}
      {activeTab === 'lint' && <LinterPanel onJumpToProps={() => setActiveTab('props')} />}
      {activeTab === 'cost' && <CostPanel />}
    </aside>
  );
};
