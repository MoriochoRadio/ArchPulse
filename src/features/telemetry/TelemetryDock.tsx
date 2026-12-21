import React, { useMemo } from 'react';
import { Activity, AlertTriangle, ChevronDown, ChevronUp, Terminal } from 'lucide-react';
import { estimateMonthlyCost, type SimEventSeverity, type TelemetryPoint } from '../../core';
import { TRANSLATIONS } from '../../i18n/translations';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

function formatCompactMs(ms: number): string {
  if (ms >= 10000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms)}ms`;
}

function formatCompactVal(val: number, unit: string): string {
  if (unit === 'ms' && val >= 10000) return `${(val / 1000).toFixed(1)}s`;
  if (val >= 10000) return `${(val / 1000).toFixed(1)}k`;
  return `${Math.round(val)}`;
}

interface ChartSeries {
  label: string;
  color: string;
  values: number[];
  fillArea?: boolean;
}

interface LiveLineChartProps {
  title: string;
  unit: string;
  series: ChartSeries[];
  isDark: boolean;
}

const LiveLineChart: React.FC<LiveLineChartProps> = ({ title, unit, series, isDark }) => {
  const width = 320;
  const height = 104;
  const padL = 6;
  const padR = 6;
  const padT = 8;
  const padB = 8;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  let maxVal = 1;
  let count = 0;
  for (const s of series) {
    count = Math.max(count, s.values.length);
    for (const v of s.values) {
      if (v > maxVal) maxVal = v;
    }
  }
  const ceilMax = maxVal * 1.15;

  const buildPolyline = (values: number[]): string => {
    if (values.length === 0) return '';
    if (values.length === 1) {
      const y = padT + plotH - (values[0]! / ceilMax) * plotH;
      return `${padL},${y.toFixed(1)} ${padL + plotW},${y.toFixed(1)}`;
    }
    return values
      .map((v, idx) => {
        const x = padL + (idx / Math.max(1, count - 1)) * plotW;
        const y = padT + plotH - (Math.max(0, v) / ceilMax) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div
      className={`flex flex-col rounded-lg border p-2.5 min-w-0 ${
        isDark ? 'border-white/[0.07] bg-[#0e0f13]' : 'border-neutral-200 bg-neutral-50/80'
      }`}
    >
      <div className="mb-1 flex items-center justify-between gap-2 min-w-0">
        <span
          className={`text-[11px] font-medium truncate ${
            isDark ? 'text-neutral-300' : 'text-neutral-700'
          }`}
        >
          {title}
        </span>
        <span
          className={`font-mono-num text-[10px] shrink-0 whitespace-nowrap ${
            isDark ? 'text-neutral-500' : 'text-neutral-600'
          }`}
        >
          max {formatCompactVal(ceilMax, unit)}
          {unit === 'ms' && ceilMax >= 10000 ? '' : unit}
        </span>
      </div>
      <div className="mb-1 flex items-center gap-2 overflow-x-auto">
        {series.map((s) => {
          const latest = s.values.length > 0 ? s.values[s.values.length - 1]! : 0;
          return (
            <span
              key={s.label}
              className="font-mono-num inline-flex shrink-0 whitespace-nowrap items-center gap-1 text-[10px] font-medium"
              style={{ color: s.color }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label} {formatCompactVal(latest, unit)}
            </span>
          );
        })}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-20 w-full overflow-visible"
      >
        {[0.25, 0.5, 0.75].map((ratio) => {
          const y = padT + plotH * ratio;
          return (
            <line
              key={ratio}
              x1={padL}
              y1={y}
              x2={padL + plotW}
              y2={y}
              stroke={isDark ? '#222530' : '#e5e5e5'}
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          );
        })}

        {series.map((s) => {
          const points = buildPolyline(s.values);
          if (!points) return null;
          const areaPath =
            s.fillArea && s.values.length >= 2
              ? `M ${padL},${padT + plotH} L ${points} L ${padL + plotW},${padT + plotH} Z`
              : null;

          return (
            <g key={s.label}>
              {areaPath && (
                <path d={areaPath} fill={s.color} fillOpacity={isDark ? 0.14 : 0.12} />
              )}
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="1.8"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={points}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

function severityBadgeClass(sev: SimEventSeverity, isDark: boolean): string {
  switch (sev) {
    case 'critical':
      return isDark
        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
        : 'bg-rose-100 text-rose-800 border-rose-300';
    case 'warning':
      return isDark
        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
        : 'bg-amber-100 text-amber-900 border-amber-300';
    case 'recovery':
      return isDark
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
        : 'bg-emerald-100 text-emerald-800 border-emerald-300';
    default:
      return isDark
        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
        : 'bg-cyan-100 text-cyan-800 border-cyan-300';
  }
}

export const TelemetryDock: React.FC = () => {
  const snapshot = useSimulationStore((s) => s.snapshot);
  const isRunning = useSimulationStore((s) => s.isRunning);
  const dockExpanded = useSimulationStore((s) => s.dockExpanded);
  const toggleDockExpanded = useSimulationStore((s) => s.toggleDockExpanded);

  const graph = useWorkspaceStore((s) => s.document.graph);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const setSelectedNodes = useWorkspaceStore((s) => s.setSelectedNodes);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';
  const summary = snapshot.summary;
  const isLive = snapshot.tick > 0;
  const successPct = isLive ? Math.max(0, (1 - summary.errorRate) * 100) : 100;
  const costReport = useMemo(() => estimateMonthlyCost(graph, snapshot), [graph, snapshot]);
  const compactEst =
    costReport.totalMonthlyUsd >= 10000
      ? `$${(costReport.totalMonthlyUsd / 1000).toFixed(1)}k`
      : `$${Math.round(costReport.totalMonthlyUsd).toLocaleString()}`;

  const recentHistory: TelemetryPoint[] = snapshot.history.slice(-120);

  return (
    <section
      className={`shrink-0 border-t transition-all ${
        isDark
          ? 'border-white/[0.08] bg-[#131418] text-neutral-100'
          : 'border-neutral-200 bg-white text-neutral-900'
      }`}
    >
      {/* Compact Always-Visible Telemetry Header Strip */}
      <div
        className={`flex h-9 items-center justify-between gap-3 px-4 overflow-hidden ${
          dockExpanded ? (isDark ? 'border-b border-white/[0.07]' : 'border-b border-neutral-200') : ''
        }`}
      >
        <button
          type="button"
          onClick={toggleDockExpanded}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 text-xs font-medium transition-colors ${
            isDark ? 'hover:text-white' : 'hover:text-neutral-950'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              isRunning
                ? 'bg-emerald-500 animate-pulse'
                : isLive
                  ? 'bg-amber-500'
                  : 'bg-neutral-500'
            }`}
          />
          <Activity
            className={`h-3.5 w-3.5 shrink-0 ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}
          />
          <span>{t.telemetry.title}</span>
          {dockExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
          )}
        </button>

        {/* Live KPI Pills */}
        {isLive ? (
          <div className="font-mono-num flex items-center gap-2 overflow-x-auto text-[10.5px] whitespace-nowrap min-w-0">
            <span className="text-neutral-500 shrink-0">
              {t.telemetry.ingressRps}:{' '}
              <strong className={isDark ? 'text-neutral-100' : 'text-neutral-900'}>
                {summary.totalIngressRps.toFixed(1)}/s
              </strong>
            </span>
            <span className="text-neutral-500 shrink-0">
              {t.telemetry.successRate}:{' '}
              <strong
                className={
                  successPct >= 97
                    ? isDark
                      ? 'text-emerald-400'
                      : 'text-emerald-700'
                    : successPct >= 88
                      ? isDark
                        ? 'text-amber-400'
                        : 'text-amber-700'
                      : isDark
                        ? 'text-rose-400'
                        : 'text-rose-600'
                }
              >
                {successPct.toFixed(1)}%
              </strong>
            </span>
            <span className="text-neutral-500 shrink-0">
              P50 <strong className={isDark ? 'text-blue-400' : 'text-blue-700'}>{formatCompactMs(summary.p50Ms)}</strong> · P95{' '}
              <strong className={isDark ? 'text-amber-400' : 'text-amber-700'}>{formatCompactMs(summary.p95Ms)}</strong> · P99{' '}
              <strong className={isDark ? 'text-rose-400' : 'text-rose-600'}>{formatCompactMs(summary.p99Ms)}</strong>
            </span>
            <span className="text-neutral-500 shrink-0">
              {t.telemetry.estMonthly}:{' '}
              <strong className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>{compactEst}</strong>
            </span>
            {summary.activeQueueDepth >= 1 && (
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 font-semibold ${
                  isDark
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                {t.telemetry.activeQueues}:{Math.round(summary.activeQueueDepth)}
              </span>
            )}
            {summary.total429Rps > 0.5 && (
              <span
                className={`shrink-0 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-semibold ${
                  isDark
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-amber-100 text-amber-900 border-amber-400'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                {t.telemetry.rateLimited429}:{summary.total429Rps.toFixed(0)}/s
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-neutral-500 truncate">{t.telemetry.idleHint}</span>
        )}
      </div>

      {/* Expanded 3-Column Live Charts + Event Log */}
      {dockExpanded && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 p-3 h-40">
          <LiveLineChart
            title={t.telemetry.latencyTitle}
            unit="ms"
            isDark={isDark}
            series={[
              { label: 'P99', color: '#f43f5e', values: recentHistory.map((p) => p.p99Ms) },
              { label: 'P95', color: '#f59e0b', values: recentHistory.map((p) => p.p95Ms) },
              {
                label: 'P50',
                color: '#38bdf8',
                values: recentHistory.map((p) => p.p50Ms),
                fillArea: true,
              },
            ]}
          />

          <LiveLineChart
            title={t.telemetry.throughputTitle}
            unit="/s"
            isDark={isDark}
            series={[
              {
                label: 'OK',
                color: '#10b981',
                values: recentHistory.map((p) => p.totalSuccessRps),
                fillArea: true,
              },
              {
                label: 'ERR',
                color: '#f43f5e',
                values: recentHistory.map((p) => p.totalErrorRps),
              },
              {
                label: '429',
                color: '#f59e0b',
                values: recentHistory.map((p) => p.total429Rps),
              },
            ]}
          />

          {/* Event Timeline Log */}
          <div
            className={`flex flex-col rounded-lg border p-2.5 overflow-hidden ${
              isDark ? 'border-white/[0.07] bg-[#0e0f13]' : 'border-neutral-200 bg-neutral-50/80'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                  isDark ? 'text-neutral-300' : 'text-neutral-700'
                }`}
              >
                <Terminal className={`h-3 w-3 ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`} />
                {t.telemetry.eventLogTitle}
              </span>
              <span
                className={`font-mono-num text-[10px] ${
                  isDark ? 'text-neutral-500' : 'text-neutral-600'
                }`}
              >
                {snapshot.events.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 pr-1">
              {snapshot.events.length === 0 ? (
                <div className="flex h-full items-center justify-center text-[11px] text-neutral-500">
                  {t.telemetry.noEvents}
                </div>
              ) : (
                snapshot.events.slice(0, 40).map((ev) => {
                  const fullMsg = locale === 'ko' ? ev.messageKo : ev.messageEn;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      title={fullMsg}
                      onClick={() => {
                        if (ev.nodeId) setSelectedNodes([ev.nodeId]);
                      }}
                      className={`flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[11px] transition-colors ${
                        ev.nodeId
                          ? isDark
                            ? 'hover:bg-white/[0.06] cursor-pointer'
                            : 'hover:bg-neutral-200/70 cursor-pointer'
                          : 'cursor-default'
                      }`}
                    >
                      <span className="font-mono-num text-[10px] text-neutral-500 shrink-0">
                        {ev.simTimeSec.toFixed(1)}s
                      </span>
                      <span
                        className={`font-mono-num rounded border px-1 text-[9px] font-semibold uppercase shrink-0 ${severityBadgeClass(
                          ev.severity,
                          isDark,
                        )}`}
                      >
                        {ev.code.replace('CHAOS_', '')}
                      </span>
                      <span className={`truncate ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`}>
                        {fullMsg}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
