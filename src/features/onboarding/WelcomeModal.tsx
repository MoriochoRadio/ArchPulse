import React from 'react';
import {
  Activity,
  ArrowRight,
  Compass,
  GitCompareArrows,
  Play,
  ShieldCheck,
  Wand2,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useRaceStore } from '../../store/raceStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

export const WelcomeModal: React.FC = () => {
  const open = useOnboardingStore((s) => s.welcomeOpen);
  const dismissWelcome = useOnboardingStore((s) => s.dismissWelcome);
  const openWizard = useOnboardingStore((s) => s.openWizard);
  const startTour = useOnboardingStore((s) => s.startTour);

  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const nodeCount = useWorkspaceStore((s) => s.document.graph.nodes.length);
  const resetToStarter = useWorkspaceStore((s) => s.resetToStarter);
  const exitRaceMode = useRaceStore((s) => s.exitRaceMode);
  const enterRaceMode = useRaceStore((s) => s.enterRaceMode);
  const playRace = useRaceStore((s) => s.play);
  const playSim = useSimulationStore((s) => s.play);

  if (!open) return null;

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const handleWatchLiveDemo = () => {
    dismissWelcome();
    exitRaceMode();
    if (nodeCount === 0) {
      resetToStarter();
    }
    window.setTimeout(() => {
      playSim();
    }, 80);
  };

  const handleTryAbRace = () => {
    dismissWelcome();
    enterRaceMode('ab-llm-cache');
    window.setTimeout(() => {
      playRace();
    }, 120);
  };

  const handleStartTour = () => {
    exitRaceMode();
    if (nodeCount === 0) {
      resetToStarter();
    }
    startTour();
  };

  const secondaryCardClass = isDark
    ? 'group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#0e0f13] p-4 text-left hover:border-white/[0.18] hover:bg-white/[0.04] transition-colors'
    : 'group flex flex-col justify-between rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 text-left hover:border-neutral-300 hover:bg-neutral-100/70 transition-colors';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.onboarding.welcomeTitle}
        className={`relative w-full max-w-xl overflow-hidden rounded-2xl border shadow-2xl ${
          isDark
            ? 'border-white/[0.1] bg-[#15171c] text-neutral-100'
            : 'border-neutral-200 bg-white text-neutral-900'
        }`}
      >
        {/* Clean Header */}
        <div
          className={`relative border-b px-6 pt-6 pb-5 ${
            isDark ? 'border-white/[0.08]' : 'border-neutral-200'
          }`}
        >
          <button
            type="button"
            onClick={dismissWelcome}
            aria-label="Close welcome dialog"
            className={`absolute right-4 top-4 rounded-md p-1.5 transition-colors ${
              isDark
                ? 'text-neutral-500 hover:bg-white/[0.08] hover:text-neutral-200'
                : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800'
            }`}
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg shrink-0 ${
                isDark ? 'bg-neutral-100 text-neutral-950' : 'bg-neutral-900 text-white'
              }`}
            >
              <Activity className="h-5 w-5 stroke-[2.25]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold tracking-tight">
                  {t.onboarding.welcomeTitle}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                    isDark
                      ? 'border-white/[0.1] bg-white/[0.04] text-neutral-300'
                      : 'border-neutral-200 bg-neutral-100 text-neutral-700'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3 text-emerald-500" />
                  {t.onboarding.welcomeBadge}
                </span>
              </div>
              <p
                className={`mt-1 text-xs leading-relaxed ${
                  isDark ? 'text-neutral-400' : 'text-neutral-600'
                }`}
              >
                {t.onboarding.welcomeSubtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Structured Hierarchy: 1 Primary Live Demo + 2 Secondary Paths */}
        <div className="p-6 space-y-3">
          {/* Primary Action 1: 3-Step Auto Builder */}
          <button
            type="button"
            onClick={openWizard}
            className={`group flex w-full items-center justify-between gap-4 rounded-xl border p-4 text-left transition-colors ${
              isDark
                ? 'border-white/[0.14] bg-white/[0.04] hover:border-white/[0.24] hover:bg-white/[0.07]'
                : 'border-neutral-300 bg-neutral-50 hover:border-neutral-400 hover:bg-neutral-100/80'
            }`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                <span
                  className={`text-[10.5px] font-medium ${
                    isDark ? 'text-neutral-400' : 'text-neutral-600'
                  }`}
                >
                  {locale === 'ko' ? '직접 안 그려도 OK · 10초 완성' : 'No Manual Drawing · 10s'}
                </span>
              </div>
              <h2 className="mt-1 text-sm font-semibold">
                {locale === 'ko'
                  ? '3단계로 내 서비스 아키텍처 자동 조립'
                  : 'Auto-Build My Architecture in 3 Steps'}
              </h2>
              <p
                className={`mt-0.5 text-xs leading-relaxed ${
                  isDark ? 'text-neutral-400' : 'text-neutral-600'
                }`}
              >
                {locale === 'ko'
                  ? '서비스 종류·규모·목표만 고르면 실행 가능한 아키텍처를 1초 만에 자동으로 만들어 드립니다.'
                  : 'Pick service type, scale, and goals to assemble an executable blueprint automatically.'}
              </p>
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                isDark
                  ? 'bg-neutral-100 text-neutral-950 group-hover:bg-white'
                  : 'bg-neutral-900 text-white group-hover:bg-neutral-800'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{locale === 'ko' ? '자동 조립' : 'Build Now'}</span>
            </span>
          </button>

          {/* 3 Secondary Paths: Live Demo · Tour · A/B Race */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button type="button" onClick={handleWatchLiveDemo} className={secondaryCardClass}>
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] font-medium ${
                      isDark ? 'text-neutral-400' : 'text-neutral-600'
                    }`}
                  >
                    {t.onboarding.cardDemoBadge}
                  </span>
                  <Play className="h-3.5 w-3.5 text-emerald-500" />
                </div>
                <h2 className="mt-2 text-xs font-semibold leading-snug">
                  {t.onboarding.cardDemoTitle}
                </h2>
                <p
                  className={`mt-1 text-[11px] leading-relaxed ${
                    isDark ? 'text-neutral-400' : 'text-neutral-600'
                  }`}
                >
                  {t.onboarding.cardDemoDesc}
                </p>
              </div>
              <div
                className={`mt-3 inline-flex items-center gap-1 text-[11.5px] font-medium ${
                  isDark ? 'text-neutral-200' : 'text-neutral-800'
                }`}
              >
                <span>{locale === 'ko' ? '바로 실행' : 'Launch'}</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>

            <button type="button" onClick={handleStartTour} className={secondaryCardClass}>
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] font-medium ${
                      isDark ? 'text-neutral-400' : 'text-neutral-600'
                    }`}
                  >
                    {t.onboarding.cardTourBadge}
                  </span>
                  <Compass
                    className={`h-3.5 w-3.5 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}
                  />
                </div>
                <h2 className="mt-2 text-xs font-semibold leading-snug">
                  {t.onboarding.cardTourTitle}
                </h2>
                <p
                  className={`mt-1 text-[11px] leading-relaxed ${
                    isDark ? 'text-neutral-400' : 'text-neutral-600'
                  }`}
                >
                  {t.onboarding.cardTourDesc}
                </p>
              </div>
              <div
                className={`mt-3 inline-flex items-center gap-1 text-[11.5px] font-medium ${
                  isDark ? 'text-neutral-200' : 'text-neutral-800'
                }`}
              >
                <span>{locale === 'ko' ? '튜토리얼' : 'Start Tour'}</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>

            <button type="button" onClick={handleTryAbRace} className={secondaryCardClass}>
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] font-medium ${
                      isDark ? 'text-neutral-400' : 'text-neutral-600'
                    }`}
                  >
                    {t.onboarding.cardRaceBadge}
                  </span>
                  <GitCompareArrows
                    className={`h-3.5 w-3.5 ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}
                  />
                </div>
                <h2 className="mt-2 text-xs font-semibold leading-snug">
                  {t.onboarding.cardRaceTitle}
                </h2>
                <p
                  className={`mt-1 text-[11px] leading-relaxed ${
                    isDark ? 'text-neutral-400' : 'text-neutral-600'
                  }`}
                >
                  {t.onboarding.cardRaceDesc}
                </p>
              </div>
              <div
                className={`mt-3 inline-flex items-center gap-1 text-[11.5px] font-medium ${
                  isDark ? 'text-neutral-200' : 'text-neutral-800'
                }`}
              >
                <span>{locale === 'ko' ? 'A/B 대결' : 'Start Race'}</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>
          </div>

          {/* Footer Skip & Reopen Note */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t ${
              isDark ? 'border-white/[0.08]' : 'border-neutral-200'
            }`}
          >
            <span className={`text-[11px] ${isDark ? 'text-neutral-500' : 'text-neutral-500'}`}>
              {t.onboarding.reopenHint}
            </span>
            <button
              type="button"
              onClick={dismissWelcome}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isDark
                  ? 'text-neutral-400 hover:bg-white/[0.07] hover:text-neutral-100'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
            >
              {t.onboarding.skipAndExplore}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
