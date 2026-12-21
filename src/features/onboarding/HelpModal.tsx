import React from 'react';
import { BookOpen, Compass, Lightbulb, Play, Wand2, X } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useRaceStore } from '../../store/raceStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

export const HelpModal: React.FC = () => {
  const open = useOnboardingStore((s) => s.helpOpen);
  const closeHelp = useOnboardingStore((s) => s.closeHelp);
  const startTour = useOnboardingStore((s) => s.startTour);
  const openWelcome = useOnboardingStore((s) => s.openWelcome);
  const openWizard = useOnboardingStore((s) => s.openWizard);
  const hintsDismissed = useOnboardingStore((s) => s.hintsDismissed);
  const restoreHints = useOnboardingStore((s) => s.restoreHints);

  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const exitRaceMode = useRaceStore((s) => s.exitRaceMode);

  if (!open) return null;

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.onboarding.helpTitle}
        className={`flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          isDark
            ? 'border-white/[0.1] bg-[#15171c] text-neutral-100'
            : 'border-neutral-200 bg-white text-neutral-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${
            isDark ? 'border-white/[0.08] bg-[#111216]' : 'border-neutral-200 bg-neutral-50'
          }`}
        >
          <div className="flex items-center gap-2">
            <BookOpen className={`h-4 w-4 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`} />
            <h2 className="text-sm font-semibold">{t.onboarding.helpTitle}</h2>
          </div>
          <button
            type="button"
            onClick={closeHelp}
            aria-label="Close guide"
            className={`rounded-md p-1.5 transition-colors ${
              isDark
                ? 'text-neutral-500 hover:bg-white/[0.08] hover:text-neutral-100'
                : 'text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Quick Launch Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openWizard}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                isDark
                  ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                  : 'bg-neutral-900 text-white hover:bg-neutral-800'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>{locale === 'ko' ? '3단계 아키텍처 자동 조립' : '3-Step Auto Builder'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                exitRaceMode();
                startTour();
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                isDark
                  ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                  : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>{t.onboarding.helpStartTour}</span>
            </button>
            <button
              type="button"
              onClick={openWelcome}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                isDark
                  ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                  : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
              }`}
            >
              <Play className="h-3.5 w-3.5" />
              <span>{t.onboarding.helpOpenWelcome}</span>
            </button>
            {hintsDismissed && (
              <button
                type="button"
                onClick={() => {
                  restoreHints();
                  closeHelp();
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                  isDark
                    ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                    : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                <span>{t.onboarding.helpRestoreHints}</span>
              </button>
            )}
          </div>

          {/* 30-Second How-To Grid */}
          <div className="space-y-2.5">
            <h3
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                isDark ? 'text-neutral-500' : 'text-neutral-500'
              }`}
            >
              {t.onboarding.helpHowToUseTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {t.onboarding.helpHowToSteps.map((item) => (
                <div
                  key={item.title}
                  className={`rounded-xl border p-3.5 ${
                    isDark
                      ? 'border-white/[0.08] bg-[#0e0f13]'
                      : 'border-neutral-200 bg-neutral-50'
                  }`}
                >
                  <div
                    className={`text-xs font-semibold ${
                      isDark ? 'text-neutral-100' : 'text-neutral-900'
                    }`}
                  >
                    {item.title}
                  </div>
                  <p
                    className={`mt-1 text-[11.5px] leading-relaxed ${
                      isDark ? 'text-neutral-400' : 'text-neutral-600'
                    }`}
                  >
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Shortcuts Grid */}
          <div className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              {t.inspector.shortcutsTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {t.shortcuts.map((sc) => (
                <div
                  key={sc.keys}
                  className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                    isDark
                      ? 'border-white/[0.07] bg-[#0e0f13] text-neutral-300'
                      : 'border-neutral-200 bg-white text-neutral-700'
                  }`}
                >
                  <span>{sc.desc}</span>
                  <kbd
                    className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      isDark
                        ? 'border border-white/[0.1] bg-white/[0.06] text-neutral-200'
                        : 'border border-neutral-300 bg-neutral-100 text-neutral-800'
                    }`}
                  >
                    {sc.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
