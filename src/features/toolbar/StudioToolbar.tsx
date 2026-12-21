import React, { useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  Download,
  FilePlus2,
  Flame,
  GitCompareArrows,
  Languages,
  Moon,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import { BUILTIN_PRESETS } from '../../presets/presets';
import { triggerJsonDownload } from '../../store/persistence';
import { useRaceStore } from '../../store/raceStore';
import { useSimulationStore, type SimSpeed } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

const SPEEDS: SimSpeed[] = [0.5, 1, 2, 4];

export const StudioToolbar: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);

  const document = useWorkspaceStore((s) => s.document);
  const canUndo = useWorkspaceStore((s) => s.history.past.length > 0);
  const canRedo = useWorkspaceStore((s) => s.history.future.length > 0);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);

  const undo = useWorkspaceStore((s) => s.undo);
  const redo = useWorkspaceStore((s) => s.redo);
  const updateDocumentMeta = useWorkspaceStore((s) => s.updateDocumentMeta);
  const importJsonString = useWorkspaceStore((s) => s.importJsonString);
  const loadPreset = useWorkspaceStore((s) => s.loadPreset);
  const newBlankCanvas = useWorkspaceStore((s) => s.newBlankCanvas);
  const toggleLocale = useWorkspaceStore((s) => s.toggleLocale);
  const toggleTheme = useWorkspaceStore((s) => s.toggleTheme);
  const showToast = useWorkspaceStore((s) => s.showToast);

  const isRunning = useSimulationStore((s) => s.isRunning);
  const speed = useSimulationStore((s) => s.speed);
  const simTimeSec = useSimulationStore((s) => s.snapshot.simTimeSec);
  const chaos = useSimulationStore((s) => s.snapshot.chaos);
  const togglePlay = useSimulationStore((s) => s.togglePlay);
  const stepOnce = useSimulationStore((s) => s.stepOnce);
  const resetSim = useSimulationStore((s) => s.reset);
  const setSpeed = useSimulationStore((s) => s.setSpeed);
  const toggleGlobalSpike = useSimulationStore((s) => s.toggleGlobalSpike);
  const clearAllChaos = useSimulationStore((s) => s.clearAllChaos);

  const viewMode = useRaceStore((s) => s.viewMode);
  const enterRaceMode = useRaceStore((s) => s.enterRaceMode);
  const exitRaceMode = useRaceStore((s) => s.exitRaceMode);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const hasActiveChaos =
    chaos.spikeActive ||
    chaos.globalTrafficMultiplier !== 1.0 ||
    Object.values(chaos.nodeChaos).some((c) => c.killed || c.addedLatencyMs > 0);

  const handleExport = () => {
    triggerJsonDownload(document);
    showToast('success', t.toasts.exported);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((raw) => importJsonString(raw));
    e.target.value = '';
  };

  const btnBase = isDark
    ? 'inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-35 disabled:pointer-events-none transition-colors'
    : 'inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none transition-colors';

  const divider = `h-5 w-px shrink-0 ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`;

  return (
    <header
      className={`relative z-30 flex h-13 shrink-0 items-center justify-between gap-2 border-b px-3 ${
        isDark
          ? 'border-slate-800/90 bg-[#0d1320] text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      {/* Left: Brand + Preset Dropdown + Title */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-violet-600 shadow-md shadow-cyan-500/20">
            <Activity className="h-4.5 w-4.5 text-white" />
            <span
              className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0d1320] ${
                isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
              }`}
            />
          </div>
          <span className="text-sm font-bold tracking-tight hidden xl:inline">ArchPulse</span>
        </div>

        {/* Preset Picker */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setPresetMenuOpen((v) => !v)}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isDark
                ? 'border-slate-700/80 bg-slate-900/90 text-slate-200 hover:border-cyan-500/50'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-cyan-400'
            }`}
          >
            <span>{t.toolbar.presets}</span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {presetMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setPresetMenuOpen(false)}
              />
              <div
                className={`absolute left-0 top-full mt-1.5 z-50 w-80 rounded-xl border p-1.5 shadow-2xl ${
                  isDark
                    ? 'border-slate-700/80 bg-[#111827] text-slate-100'
                    : 'border-slate-200 bg-white text-slate-900'
                }`}
              >
                {BUILTIN_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      if (preset.buildRaceVariantB) {
                        enterRaceMode(preset.id);
                      } else {
                        if (viewMode === 'race') exitRaceMode();
                        loadPreset(preset.id);
                      }
                      setPresetMenuOpen(false);
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-mono-num mt-0.5 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-400 border border-cyan-500/30 shrink-0">
                      {preset.tag}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{preset.title[locale]}</div>
                      <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                        {preset.summary[locale]}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {viewMode === 'race' ? (
          <span className="truncate px-2 py-1 text-xs font-semibold text-violet-300">
            {t.race.title}
          </span>
        ) : (
          <input
            type="text"
            value={document.name}
            onChange={(e) => updateDocumentMeta({ name: e.target.value })}
            aria-label={t.inspector.docName}
            className={`w-36 xl:w-48 min-w-0 shrink truncate rounded-md border border-transparent px-2 py-1 text-xs font-medium focus:outline-none transition-colors ${
              isDark
                ? 'bg-transparent text-slate-200 hover:bg-slate-800/70 focus:border-cyan-500/60 focus:bg-slate-900'
                : 'bg-transparent text-slate-800 hover:bg-slate-100 focus:border-cyan-500 focus:bg-white'
            }`}
          />
        )}
      </div>

      {/* Center: Mode Switcher + Live Simulation Transport (Single mode) */}
      <div className="flex items-center gap-2">
        {/* Single | A/B Race Mode Toggle */}
        <div
          className={`flex items-center rounded-xl border p-0.5 ${
            isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-100'
          }`}
        >
          <button
            type="button"
            onClick={exitRaceMode}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'single'
                ? isDark
                  ? 'bg-slate-800 text-cyan-300 shadow-xs'
                  : 'bg-white text-cyan-700 shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.toolbar.singleMode}
          </button>
          <button
            type="button"
            onClick={() => enterRaceMode()}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'race'
                ? 'bg-violet-500 text-white shadow-sm'
                : 'text-slate-400 hover:text-violet-300'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            <span>{t.toolbar.raceMode}</span>
          </button>
        </div>

        {viewMode === 'single' && (
          <div
            className={`flex items-center gap-1 rounded-xl border px-1.5 py-1 ${
              isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <button
              type="button"
              onClick={togglePlay}
              title={isRunning ? t.toolbar.pause : t.toolbar.play}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                isRunning
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-sm shadow-amber-500/20'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-sm shadow-emerald-500/25'
              }`}
            >
              {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isRunning ? (locale === 'ko' ? '일시정지' : 'Pause') : (locale === 'ko' ? '실행' : 'Run')}</span>
            </button>

            <button
              type="button"
              onClick={stepOnce}
              title={t.toolbar.step}
              className={btnBase}
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => resetSim()}
              title={t.toolbar.resetSim}
              className={btnBase}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className={divider} />

            {/* Speed Selector */}
            <select
              aria-label="Simulation speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value) as SimSpeed)}
              className={`font-mono-num rounded-md px-1.5 py-1 text-xs font-semibold focus:outline-none cursor-pointer ${
                isDark ? 'bg-slate-800 text-cyan-300' : 'bg-white text-cyan-700 border border-slate-200'
              }`}
            >
              {SPEEDS.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}x
                </option>
              ))}
            </select>

            <span className="font-mono-num px-1.5 text-[11px] text-slate-400 min-w-[52px] text-center">
              T={simTimeSec.toFixed(1)}s
            </span>

            <div className={divider} />

            {/* Global Traffic Spike x5 */}
            <button
              type="button"
              onClick={toggleGlobalSpike}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                chaos.spikeActive
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30 animate-pulse'
                  : isDark
                    ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30'
                    : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>{chaos.spikeActive ? t.toolbar.spikeOn : t.toolbar.spikeOff}</span>
            </button>

            {hasActiveChaos && (
              <button
                type="button"
                onClick={clearAllChaos}
                title={t.toolbar.clearChaos}
                className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right: Edit / File / Locale / Theme */}
      <div className="flex items-center gap-1">
        <button type="button" onClick={undo} disabled={!canUndo} title={t.toolbar.undo} className={btnBase}>
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={redo} disabled={!canRedo} title={t.toolbar.redo} className={btnBase}>
          <Redo2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={newBlankCanvas} title={t.toolbar.newCanvas} className={btnBase}>
          <FilePlus2 className="h-3.5 w-3.5 text-slate-400" />
        </button>

        <div className={divider} />

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.archpulse.json,application/json"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title={t.toolbar.importJson}
          className={btnBase}
        >
          <Upload className="h-3.5 w-3.5 text-cyan-400" />
        </button>
        <button
          type="button"
          onClick={handleExport}
          title={t.toolbar.exportJson}
          className={btnBase}
        >
          <Download className="h-3.5 w-3.5 text-cyan-400" />
        </button>

        <div className={divider} />

        <button
          type="button"
          onClick={toggleLocale}
          title={t.toolbar.toggleLocale}
          className={`${btnBase} font-mono-num`}
        >
          <Languages className="h-3.5 w-3.5 text-violet-400" />
          <span>{locale.toUpperCase()}</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          title={t.toolbar.toggleTheme}
          className={btnBase}
        >
          {isDark ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-slate-600" />
          )}
        </button>
      </div>
    </header>
  );
};
