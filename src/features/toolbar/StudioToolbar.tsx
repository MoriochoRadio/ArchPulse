import React, { useState } from 'react';
import {
  Activity,
  ChevronDown,
  FilePlus2,
  Flame,
  GitCompareArrows,
  HelpCircle,
  Languages,
  Moon,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Share2,
  ShieldCheck,
  SkipForward,
  Sun,
  Undo2,
  Wand2,
} from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import { BUILTIN_PRESETS } from '../../presets/presets';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useRaceStore } from '../../store/raceStore';
import { useSimulationStore, type SimSpeed } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { ImportExportModal } from '../export/ImportExportModal';

const SPEEDS: SimSpeed[] = [0.5, 1, 2, 4];

export const StudioToolbar: React.FC = () => {
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [ioModalOpen, setIoModalOpen] = useState(false);

  const document = useWorkspaceStore((s) => s.document);
  const canUndo = useWorkspaceStore((s) => s.history.past.length > 0);
  const canRedo = useWorkspaceStore((s) => s.history.future.length > 0);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const leftPanelOpen = useWorkspaceStore((s) => s.leftPanelOpen);
  const rightPanelOpen = useWorkspaceStore((s) => s.rightPanelOpen);

  const undo = useWorkspaceStore((s) => s.undo);
  const redo = useWorkspaceStore((s) => s.redo);
  const updateDocumentMeta = useWorkspaceStore((s) => s.updateDocumentMeta);
  const loadPreset = useWorkspaceStore((s) => s.loadPreset);
  const newBlankCanvas = useWorkspaceStore((s) => s.newBlankCanvas);
  const toggleLocale = useWorkspaceStore((s) => s.toggleLocale);
  const toggleTheme = useWorkspaceStore((s) => s.toggleTheme);
  const toggleLeftPanel = useWorkspaceStore((s) => s.toggleLeftPanel);
  const toggleRightPanel = useWorkspaceStore((s) => s.toggleRightPanel);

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

  const openHelp = useOnboardingStore((s) => s.openHelp);
  const openWizard = useOnboardingStore((s) => s.openWizard);
  const finishTour = useOnboardingStore((s) => s.finishTour);
  const markTriedSpike = useOnboardingStore((s) => s.markTriedSpike);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const hasActiveChaos =
    chaos.spikeActive ||
    chaos.globalTrafficMultiplier !== 1.0 ||
    Object.values(chaos.nodeChaos).some((c) => c.killed || c.addedLatencyMs > 0);

  const iconBtn = isDark
    ? 'inline-flex shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-neutral-300 hover:bg-white/[0.07] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors'
    : 'inline-flex shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30 disabled:pointer-events-none transition-colors';

  const divider = `h-4 w-px shrink-0 ${isDark ? 'bg-white/[0.08]' : 'bg-neutral-200'}`;

  return (
    <header
      className={`relative z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3 ${
        isDark
          ? 'border-white/[0.08] bg-[#131418] text-neutral-100'
          : 'border-neutral-200 bg-white text-neutral-900'
      }`}
    >
      {/* Left: Brand + Sidebar Toggle + Builder + Preset Picker + Title */}
      <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
        {viewMode === 'single' && (
          <button
            type="button"
            onClick={toggleLeftPanel}
            title={locale === 'ko' ? '좌측 팔레트 접기/펼치기' : 'Toggle Left Catalog'}
            className={`${iconBtn} ${leftPanelOpen ? '' : 'opacity-50'}`}
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>
        )}

        <div className="flex items-center gap-2 shrink-0 pr-0.5">
          <div
            className={`relative flex h-7 w-7 items-center justify-center rounded-md ${
              isDark ? 'bg-neutral-100 text-neutral-950' : 'bg-neutral-900 text-white'
            }`}
          >
            <Activity className="h-4 w-4 stroke-[2.25]" />
            {isRunning && (
              <span
                className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ${
                  isDark ? 'ring-[#131418]' : 'ring-white'
                }`}
              />
            )}
          </div>
          <span className="text-[13px] font-semibold tracking-tight hidden min-[1380px]:inline">
            ArchPulse
          </span>
        </div>

        <div className={divider} />

        {/* 3-Step Auto Builder Wizard */}
        <button
          type="button"
          onClick={openWizard}
          title={locale === 'ko' ? '3단계 아키텍처 자동 조립' : '3-Step Architecture Builder'}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
            isDark
              ? 'border-white/[0.12] bg-white/[0.05] text-neutral-100 hover:bg-white/[0.1]'
              : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
          }`}
        >
          <Wand2 className="h-3.5 w-3.5 opacity-85" />
          <span>{locale === 'ko' ? '자동 조립' : 'Builder'}</span>
        </button>

        {/* Preset Picker */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setPresetMenuOpen((v) => !v)}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              isDark
                ? 'border-white/[0.1] bg-white/[0.03] text-neutral-200 hover:bg-white/[0.07]'
                : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
            }`}
          >
            <span>{t.toolbar.presets}</span>
            <ChevronDown className="h-3 w-3 opacity-60" />
          </button>

          {presetMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setPresetMenuOpen(false)} />
              <div
                className={`absolute left-0 top-full mt-1.5 z-50 w-80 rounded-xl border p-1.5 shadow-2xl ${
                  isDark
                    ? 'border-white/[0.1] bg-[#17191f] text-neutral-100'
                    : 'border-neutral-200 bg-white text-neutral-900'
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
                      isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-neutral-100'
                    }`}
                  >
                    <span
                      className={`font-mono-num mt-0.5 rounded px-1.5 py-0.5 text-[9.5px] font-semibold shrink-0 ${
                        isDark
                          ? 'bg-white/[0.08] text-neutral-300'
                          : 'bg-neutral-200/80 text-neutral-700'
                      }`}
                    >
                      {preset.tag}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{preset.title[locale]}</div>
                      <div
                        className={`text-[11px] line-clamp-2 mt-0.5 ${
                          isDark ? 'text-neutral-400' : 'text-neutral-500'
                        }`}
                      >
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
          <span
            className={`truncate px-2 py-1 text-xs font-medium ${
              isDark ? 'text-neutral-300' : 'text-neutral-700'
            }`}
          >
            {t.race.title}
          </span>
        ) : (
          <input
            type="text"
            value={document.name}
            onChange={(e) => updateDocumentMeta({ name: e.target.value })}
            aria-label={t.inspector.docName}
            className={`hidden min-[1380px]:block w-32 min-[1440px]:w-40 min-w-0 shrink truncate rounded-md border border-transparent px-2 py-1 text-xs font-medium focus:outline-none transition-colors ${
              isDark
                ? 'bg-transparent text-neutral-200 hover:bg-white/[0.05] focus:border-white/20 focus:bg-[#0c0d10]'
                : 'bg-transparent text-neutral-800 hover:bg-neutral-100 focus:border-neutral-300 focus:bg-white'
            }`}
          />
        )}
      </div>

      {/* Center: Mode Switcher + Restrained Simulation Transport */}
      <div className="flex shrink-0 items-center gap-2">
        <div
          data-tour="mode-and-io"
          className={`flex items-center rounded-lg border p-0.5 ${
            isDark ? 'border-white/[0.09] bg-[#0e0f13]' : 'border-neutral-200 bg-neutral-100'
          }`}
        >
          <button
            type="button"
            onClick={exitRaceMode}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'single'
                ? isDark
                  ? 'bg-white/[0.11] text-white'
                  : 'bg-white text-neutral-900 shadow-2xs'
                : isDark
                  ? 'text-neutral-400 hover:text-neutral-200'
                  : 'text-neutral-500 hover:text-neutral-800'
            }`}
          >
            {t.toolbar.singleMode}
          </button>
          <button
            type="button"
            onClick={() => enterRaceMode()}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'race'
                ? isDark
                  ? 'bg-white/[0.11] text-white'
                  : 'bg-white text-neutral-900 shadow-2xs'
                : isDark
                  ? 'text-neutral-400 hover:text-neutral-200'
                  : 'text-neutral-500 hover:text-neutral-800'
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5 opacity-80" />
            <span>{t.toolbar.raceMode}</span>
          </button>
        </div>

        {viewMode === 'single' && (
          <div
            className={`flex items-center gap-1 rounded-lg border px-1.5 py-0.5 ${
              isDark ? 'border-white/[0.09] bg-[#0e0f13]' : 'border-neutral-200 bg-neutral-50'
            }`}
          >
            <button
              type="button"
              data-tour="sim-run"
              onClick={togglePlay}
              title={isRunning ? t.toolbar.pause : t.toolbar.play}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                isRunning
                  ? isDark
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30'
                    : 'bg-amber-100 text-amber-900 border border-amber-400 hover:bg-amber-200'
                  : isDark
                    ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                    : 'bg-neutral-900 text-white hover:bg-neutral-800'
              }`}
            >
              {isRunning ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              <span>
                {isRunning
                  ? locale === 'ko'
                    ? '일시정지'
                    : 'Pause'
                  : locale === 'ko'
                    ? '실행'
                    : 'Run'}
              </span>
            </button>

            <button type="button" onClick={stepOnce} title={t.toolbar.step} className={iconBtn}>
              <SkipForward className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => resetSim()} title={t.toolbar.resetSim} className={iconBtn}>
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className={divider} />

            <select
              aria-label="Simulation speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value) as SimSpeed)}
              className={`font-mono-num rounded px-1.5 py-1 text-[11px] font-medium focus:outline-none cursor-pointer ${
                isDark
                  ? 'bg-transparent text-neutral-300 hover:bg-white/[0.06]'
                  : 'bg-transparent text-neutral-700 hover:bg-neutral-200/70'
              }`}
            >
              {SPEEDS.map((sp) => (
                <option key={sp} value={sp} className={isDark ? 'bg-[#17191f]' : 'bg-white'}>
                  {sp}x
                </option>
              ))}
            </select>

            <span
              className={`font-mono-num px-1.5 text-[11px] min-w-[48px] text-center ${
                isDark ? 'text-neutral-500' : 'text-neutral-500'
              }`}
            >
              {simTimeSec.toFixed(1)}s
            </span>

            <div className={divider} />

            <button
              type="button"
              data-tour="sim-spike"
              onClick={() => {
                toggleGlobalSpike();
                markTriedSpike();
              }}
              className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                chaos.spikeActive
                  ? 'bg-rose-600 text-white'
                  : isDark
                    ? 'text-neutral-300 hover:bg-rose-500/15 hover:text-rose-300'
                    : 'text-neutral-700 hover:bg-rose-100 hover:text-rose-700'
              }`}
            >
              <Flame className={`h-3.5 w-3.5 ${chaos.spikeActive ? 'text-white' : 'text-rose-500'}`} />
              <span>{chaos.spikeActive ? t.toolbar.spikeOn : t.toolbar.spikeOff}</span>
            </button>

            {hasActiveChaos && (
              <button
                type="button"
                onClick={clearAllChaos}
                title={t.toolbar.clearChaos}
                className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-1 text-xs ${
                  isDark
                    ? 'text-emerald-400 hover:bg-emerald-500/15'
                    : 'text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right: Edit / Share / Help / Locale / Theme / Right Panel Toggle */}
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" onClick={undo} disabled={!canUndo} title={t.toolbar.undo} className={iconBtn}>
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={redo} disabled={!canRedo} title={t.toolbar.redo} className={iconBtn}>
          <Redo2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={newBlankCanvas} title={t.toolbar.newCanvas} className={iconBtn}>
          <FilePlus2 className="h-3.5 w-3.5" />
        </button>

        <div className={divider} />

        <button
          type="button"
          onClick={() => {
            finishTour();
            setIoModalOpen(true);
          }}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
            isDark
              ? 'border-white/[0.12] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.09]'
              : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
          }`}
        >
          <Share2 className="h-3.5 w-3.5 opacity-80" />
          <span>{t.toolbar.ioModalButton}</span>
        </button>

        <button
          type="button"
          onClick={openHelp}
          title={t.toolbar.helpButton}
          className={iconBtn}
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={toggleLocale}
          title={t.toolbar.toggleLocale}
          className={`${iconBtn} font-mono-num text-[11px]`}
        >
          <Languages className="h-3.5 w-3.5 opacity-75" />
          <span>{locale.toUpperCase()}</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          title={t.toolbar.toggleTheme}
          className={iconBtn}
        >
          {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>

        {viewMode === 'single' && (
          <button
            type="button"
            onClick={toggleRightPanel}
            title={locale === 'ko' ? '우측 패널 접기/펼치기' : 'Toggle Right Panel'}
            className={`${iconBtn} ${rightPanelOpen ? '' : 'opacity-50'}`}
          >
            <PanelRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <ImportExportModal open={ioModalOpen} onClose={() => setIoModalOpen(false)} />
    </header>
  );
};
