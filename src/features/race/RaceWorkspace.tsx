import React from 'react';
import {
  CheckCircle2,
  Copy,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Wand2,
} from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import { useRaceStore } from '../../store/raceStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { RaceCanvasPane } from './RaceCanvasPane';

function formatMoney(n: number): string {
  if (Math.abs(n) >= 100000) return `$${(n / 1000).toFixed(1)}k`;
  if (Math.abs(n) >= 10000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${Math.round(n).toLocaleString()}`;
}

interface OverlayChartProps {
  title: string;
  unit: string;
  seriesA: number[];
  seriesB: number[];
  isDark: boolean;
}

const OverlayCompareChart: React.FC<OverlayChartProps> = ({
  title,
  unit,
  seriesA,
  seriesB,
  isDark,
}) => {
  const width = 440;
  const height = 84;
  const padL = 6;
  const padR = 6;
  const padT = 8;
  const padB = 8;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const count = Math.max(seriesA.length, seriesB.length);
  let maxVal = 1;
  for (const v of seriesA) if (v > maxVal) maxVal = v;
  for (const v of seriesB) if (v > maxVal) maxVal = v;
  const ceil = maxVal * 1.15;

  const toPoints = (vals: number[]) =>
    vals
      .map((v, idx) => {
        const x = padL + (idx / Math.max(1, count - 1)) * plotW;
        const y = padT + plotH - (Math.max(0, v) / ceil) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const latestA = seriesA.length > 0 ? seriesA[seriesA.length - 1]! : 0;
  const latestB = seriesB.length > 0 ? seriesB[seriesB.length - 1]! : 0;

  return (
    <div
      className={`rounded-xl border p-2.5 ${
        isDark ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-slate-50'
      }`}
    >
      <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
        <span className={`font-semibold truncate ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
          {title}
        </span>
        <div className="font-mono-num flex items-center gap-3 shrink-0">
          <span className={isDark ? 'text-rose-400' : 'text-rose-600 font-semibold'}>
            ━━ A: {Math.round(latestA)}
            {unit}
          </span>
          <span className={isDark ? 'text-emerald-400' : 'text-emerald-700 font-semibold'}>
            ╍╍ B: {Math.round(latestB)}
            {unit}
          </span>
        </div>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-20 w-full">
        {[0.25, 0.5, 0.75].map((r) => (
          <line
            key={r}
            x1={padL}
            y1={padT + plotH * r}
            x2={padL + plotW}
            y2={padT + plotH * r}
            stroke={isDark ? '#1e293b' : '#e2e8f0'}
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        ))}
        {seriesA.length > 1 && (
          <polyline
            fill="none"
            stroke="#fb7185"
            strokeWidth="2"
            points={toPoints(seriesA)}
          />
        )}
        {seriesB.length > 1 && (
          <polyline
            fill="none"
            stroke="#34d399"
            strokeWidth="2"
            strokeDasharray="6 3"
            points={toPoints(seriesB)}
          />
        )}
      </svg>
    </div>
  );
};

export const RaceWorkspace: React.FC = () => {
  const docA = useRaceStore((s) => s.docA);
  const docB = useRaceStore((s) => s.docB);
  const isRunning = useRaceStore((s) => s.isRunning);
  const snapshot = useRaceStore((s) => s.snapshot);

  const togglePlay = useRaceStore((s) => s.togglePlay);
  const reset = useRaceStore((s) => s.reset);
  const toggleGlobalSpike = useRaceStore((s) => s.toggleGlobalSpike);
  const loadLlmCacheRaceDemo = useRaceStore((s) => s.loadLlmCacheRaceDemo);
  const cloneMainIntoRace = useRaceStore((s) => s.cloneMainIntoRace);
  const autoOptimizeVariantB = useRaceStore((s) => s.autoOptimizeVariantB);
  const applyVariantBToMain = useRaceStore((s) => s.applyVariantBToMain);

  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';
  const sb = snapshot.scoreboard;
  const spikeActive = snapshot.snapshotA.chaos.spikeActive;

  const histA = snapshot.snapshotA.history.slice(-120);
  const histB = snapshot.snapshotB.history.slice(-120);

  const deltaBadge = (val: number, lowerIsBetter: boolean, suffix: string) => {
    const improved = lowerIsBetter ? val < -0.5 : val > 0.5;
    const worse = lowerIsBetter ? val > 0.5 : val < -0.5;
    const sign = val > 0 ? '+' : '';
    return (
      <span
        className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-bold ${
          improved
            ? isDark
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
            : worse
              ? isDark
                ? 'bg-rose-500/20 text-rose-300'
                : 'bg-rose-100 text-rose-800 border border-rose-300'
              : isDark
                ? 'bg-slate-700/60 text-slate-300'
                : 'bg-slate-200 text-slate-700'
        }`}
      >
        {sign}
        {val.toFixed(1)}
        {suffix}
      </span>
    );
  };

  return (
    <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
      {/* Top A/B Race Control + Scoreboard Banner */}
      <div
        className={`shrink-0 border-b px-4 py-2.5 space-y-2.5 ${
          isDark
            ? 'border-slate-800 bg-gradient-to-r from-[#0e1526] via-[#11192e] to-[#0e1526] text-slate-100'
            : 'border-slate-200 bg-slate-50 text-slate-900'
        }`}
      >
        {/* Row 1: Race Controls + Winner Badge */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${
                isDark
                  ? 'bg-violet-500/20 border-violet-500/40 text-violet-300'
                  : 'bg-violet-100 border-violet-300 text-violet-800'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              {sb.winner === 'B'
                ? t.race.winnerB
                : sb.winner === 'A'
                  ? t.race.winnerA
                  : t.race.winnerTie}
            </span>
            <span className={`font-mono-num text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Seed: {snapshot.seed} · T={snapshot.simTimeSec.toFixed(1)}s
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={togglePlay}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                isRunning
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              }`}
            >
              {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isRunning ? t.race.pauseRace : t.race.startRace}</span>
            </button>

            <button
              type="button"
              onClick={reset}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                isDark
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.race.resetRace}</span>
            </button>

            <button
              type="button"
              onClick={toggleGlobalSpike}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                spikeActive
                  ? 'border-rose-500 bg-rose-500 text-white animate-pulse'
                  : isDark
                    ? 'border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                    : 'border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>{spikeActive ? t.toolbar.spikeOn : t.toolbar.spikeOff}</span>
            </button>

            <button
              type="button"
              onClick={loadLlmCacheRaceDemo}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                isDark
                  ? 'border-violet-500/40 bg-violet-500/15 text-violet-300 hover:bg-violet-500/25'
                  : 'border-violet-300 bg-violet-100 text-violet-800 hover:bg-violet-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t.race.loadLlmPreset}</span>
            </button>

            <button
              type="button"
              onClick={cloneMainIntoRace}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                isDark
                  ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{t.race.cloneFromMain}</span>
            </button>

            <button
              type="button"
              onClick={autoOptimizeVariantB}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                isDark
                  ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25'
                  : 'border-cyan-400 bg-cyan-100 text-cyan-900 hover:bg-cyan-200'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{t.race.quickOptimizeB}</span>
            </button>

            <button
              type="button"
              onClick={applyVariantBToMain}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t.race.applyBToMain}</span>
            </button>
          </div>
        </div>

        {/* Row 2: 5 Scoreboard Comparison Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <div
            className={`rounded-lg border px-3 py-2 ${
              isDark ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-white'
            }`}
          >
            <div className={`flex items-center justify-between text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>{t.race.p99Compare}</span>
              {deltaBadge(sb.p99DeltaPct, true, '%')}
            </div>
            <div className="font-mono-num mt-1 text-xs font-semibold">
              <span className={isDark ? 'text-rose-400' : 'text-rose-600'}>{Math.round(sb.p99A)}ms</span>
              <span className="mx-1.5 text-slate-400">→</span>
              <span className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>{Math.round(sb.p99B)}ms</span>
            </div>
          </div>

          <div
            className={`rounded-lg border px-3 py-2 ${
              isDark ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-white'
            }`}
          >
            <div className={`flex items-center justify-between text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>{t.race.errorCompare}</span>
              {deltaBadge(sb.errorRateDeltaPp, true, 'pp')}
            </div>
            <div className="font-mono-num mt-1 text-xs font-semibold">
              <span className={isDark ? 'text-rose-400' : 'text-rose-600'}>{(sb.errorRateA * 100).toFixed(1)}%</span>
              <span className="mx-1.5 text-slate-400">→</span>
              <span className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>{(sb.errorRateB * 100).toFixed(1)}%</span>
            </div>
          </div>

          <div
            className={`rounded-lg border px-3 py-2 ${
              isDark ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-white'
            }`}
          >
            <div className={`flex items-center justify-between text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>{t.race.throughputCompare}</span>
              {deltaBadge(sb.throughputDeltaPct, false, '%')}
            </div>
            <div className="font-mono-num mt-1 text-xs font-semibold">
              <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{sb.successRpsA.toFixed(1)}/s</span>
              <span className="mx-1.5 text-slate-400">→</span>
              <span className={isDark ? 'text-cyan-400' : 'text-cyan-700'}>{sb.successRpsB.toFixed(1)}/s</span>
            </div>
          </div>

          <div
            className={`rounded-lg border px-3 py-2 ${
              isDark ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-white'
            }`}
          >
            <div className={`flex items-center justify-between text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>{t.race.costCompare}</span>
              {deltaBadge(sb.costDeltaPct, true, '%')}
            </div>
            <div className="font-mono-num mt-1 text-xs font-semibold">
              <span className={isDark ? 'text-rose-400' : 'text-rose-600'}>{formatMoney(sb.monthlyCostA)}</span>
              <span className="mx-1.5 text-slate-400">→</span>
              <span className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>{formatMoney(sb.monthlyCostB)}</span>
            </div>
          </div>

          <div
            className={`rounded-lg border px-3 py-2 ${
              isDark ? 'border-slate-800 bg-slate-950/70' : 'border-slate-200 bg-white'
            }`}
          >
            <div className={`flex items-center justify-between text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>{t.race.healthCompare}</span>
              {deltaBadge(sb.healthScoreB - sb.healthScoreA, false, '')}
            </div>
            <div className="font-mono-num mt-1 text-xs font-semibold">
              <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{sb.healthScoreA}/100</span>
              <span className="mx-1.5 text-slate-400">→</span>
              <span className={isDark ? 'text-cyan-400' : 'text-cyan-700'}>{sb.healthScoreB}/100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Center: Split-Screen Dual 60fps Canvases */}
      <div className="grid flex-1 grid-cols-1 md:grid-cols-2 min-h-0 divide-y md:divide-y-0 md:divide-x divide-slate-800">
        <RaceCanvasPane
          variant="A"
          doc={docA}
          snapshot={snapshot.snapshotA}
          cost={snapshot.costA}
          lint={snapshot.lintA}
          accentColor="#fb7185"
          headerTitle={docA.name}
          badgeText="A"
        />
        <RaceCanvasPane
          variant="B"
          doc={docB}
          snapshot={snapshot.snapshotB}
          cost={snapshot.costB}
          lint={snapshot.lintB}
          accentColor="#34d399"
          headerTitle={docB.name}
          badgeText="B"
        />
      </div>

      {/* Bottom: Synchronized Overlay Comparison Charts */}
      <div
        className={`shrink-0 grid grid-cols-1 md:grid-cols-2 gap-3 border-t p-3 ${
          isDark ? 'border-slate-800 bg-[#0c1220]' : 'border-slate-200 bg-white'
        }`}
      >
        <OverlayCompareChart
          title={t.race.overlayChartTitle}
          unit="ms"
          seriesA={histA.map((p) => p.p99Ms)}
          seriesB={histB.map((p) => p.p99Ms)}
          isDark={isDark}
        />
        <OverlayCompareChart
          title={
            locale === 'ko'
              ? '실시간 오류율 오버레이 (실선 A vs 점선 B)'
              : 'Live Error Rate Overlay (Solid A vs Dashed B)'
          }
          unit="%"
          seriesA={histA.map((p) => p.errorRate * 100)}
          seriesB={histB.map((p) => p.errorRate * 100)}
          isDark={isDark}
        />
      </div>
    </div>
  );
};
