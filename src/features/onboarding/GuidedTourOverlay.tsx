import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { TRANSLATIONS } from '../../i18n/translations';
import { TOUR_STEP_COUNT, useOnboardingStore } from '../../store/onboardingStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const GuidedTourOverlay: React.FC = () => {
  const tourActive = useOnboardingStore((s) => s.tourActive);
  const stepIndex = useOnboardingStore((s) => s.tourStepIndex);
  const nextStep = useOnboardingStore((s) => s.nextTourStep);
  const prevStep = useOnboardingStore((s) => s.prevTourStep);
  const finishTour = useOnboardingStore((s) => s.finishTour);
  const markTriedSpike = useOnboardingStore((s) => s.markTriedSpike);

  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const leftPanelOpen = useWorkspaceStore((s) => s.leftPanelOpen);
  const rightPanelOpen = useWorkspaceStore((s) => s.rightPanelOpen);
  const toggleLeftPanel = useWorkspaceStore((s) => s.toggleLeftPanel);
  const toggleRightPanel = useWorkspaceStore((s) => s.toggleRightPanel);

  const playSim = useSimulationStore((s) => s.play);
  const toggleGlobalSpike = useSimulationStore((s) => s.toggleGlobalSpike);
  const isRunning = useSimulationStore((s) => s.isRunning);
  const spikeActive = useSimulationStore((s) => s.snapshot.chaos.spikeActive);

  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);

  const t = TRANSLATIONS[locale];
  const currentStep = t.onboarding.tourSteps[stepIndex];
  const isDark = theme === 'dark';

  // Ensure the targeted sidebar is visible during the tour
  useEffect(() => {
    if (!tourActive || !currentStep) return;
    if (currentStep.target === 'node-palette' && !leftPanelOpen) {
      toggleLeftPanel();
    } else if (currentStep.target === 'right-sidebar' && !rightPanelOpen) {
      toggleRightPanel();
    }
  }, [tourActive, currentStep, leftPanelOpen, rightPanelOpen, toggleLeftPanel, toggleRightPanel]);

  useLayoutEffect(() => {
    if (!tourActive || !currentStep) {
      setTargetRect(null);
      return;
    }

    const measure = () => {
      const el = window.document.querySelector(`[data-tour="${currentStep.target}"]`);
      if (!el) {
        setTargetRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const pad = 5;
      setTargetRect({
        top: Math.max(4, r.top - pad),
        left: Math.max(4, r.left - pad),
        width: r.width + pad * 2,
        height: r.height + pad * 2,
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(window.document.body);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [tourActive, currentStep, leftPanelOpen, rightPanelOpen]);

  useEffect(() => {
    if (!tourActive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishTour();
      if (e.key === 'ArrowRight') nextStep();
      if (e.key === 'ArrowLeft') prevStep();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tourActive, finishTour, nextStep, prevStep]);

  if (!tourActive || !currentStep) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = 340;
  const cardH = 216;

  let cardTop = Math.round(vh / 2 - cardH / 2);
  let cardLeft = Math.round(vw / 2 - cardW / 2);

  if (targetRect) {
    if (currentStep.target === 'node-palette') {
      cardLeft = Math.min(vw - cardW - 16, targetRect.left + targetRect.width + 16);
      cardTop = Math.max(68, Math.min(vh - cardH - 24, targetRect.top + 64));
    } else if (currentStep.target === 'right-sidebar') {
      cardLeft = Math.max(16, targetRect.left - cardW - 16);
      cardTop = Math.max(68, Math.min(vh - cardH - 24, targetRect.top + 64));
    } else {
      cardTop = Math.min(vh - cardH - 20, targetRect.top + targetRect.height + 14);
      cardLeft = Math.max(
        16,
        Math.min(vw - cardW - 16, targetRect.left + targetRect.width / 2 - cardW / 2),
      );
    }
  }

  const handleStepAction = () => {
    if (currentStep.target === 'sim-run') {
      playSim();
    } else if (currentStep.target === 'sim-spike') {
      if (!isRunning) playSim();
      if (!spikeActive) toggleGlobalSpike();
      markTriedSpike();
    }
  };

  const isLastStep = stepIndex === TOUR_STEP_COUNT - 1;
  const stepAlreadyActive =
    (currentStep.target === 'sim-run' && isRunning) ||
    (currentStep.target === 'sim-spike' && spikeActive);

  return (
    <div className="pointer-events-none fixed inset-0 z-[60]">
      {/* Precision dimmer with crisp spotlight ring */}
      {targetRect ? (
        <div
          className={`fixed rounded-lg border-2 ${
            isDark ? 'border-blue-400/90' : 'border-blue-600'
          }`}
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.56)',
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-black/55" />
      )}

      {/* Clean Interactive Popover Card */}
      <div
        role="dialog"
        aria-label={currentStep.title}
        className={`pointer-events-auto fixed z-[60] rounded-xl border p-4 shadow-2xl transition-all duration-200 ${
          isDark
            ? 'border-white/[0.12] bg-[#15171c] text-neutral-100'
            : 'border-neutral-200 bg-white text-neutral-900'
        }`}
        style={{ width: cardW, top: cardTop, left: cardLeft }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`font-mono-num text-[10.5px] font-medium ${
              isDark ? 'text-neutral-400' : 'text-neutral-500'
            }`}
          >
            {stepIndex + 1} / {TOUR_STEP_COUNT}
          </span>
          <button
            type="button"
            onClick={finishTour}
            aria-label={t.onboarding.tourSkip}
            className={`rounded-md p-1 transition-colors ${
              isDark
                ? 'text-neutral-500 hover:bg-white/[0.08] hover:text-neutral-200'
                : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800'
            }`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <h3 className="mt-2 text-[13.5px] font-semibold leading-snug">{currentStep.title}</h3>
        <p
          className={`mt-1.5 text-xs leading-relaxed ${
            isDark ? 'text-neutral-400' : 'text-neutral-600'
          }`}
        >
          {currentStep.body}
        </p>

        {/* Live Try-Now Button inside Step 1 & Step 2 */}
        {currentStep.actionLabel && (
          <button
            type="button"
            disabled={stepAlreadyActive}
            onClick={handleStepAction}
            className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              stepAlreadyActive
                ? isDark
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 cursor-default'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800 cursor-default'
                : currentStep.target === 'sim-spike'
                  ? isDark
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                    : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                  : isDark
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            {stepAlreadyActive && <Check className="h-3.5 w-3.5" />}
            <span>
              {stepAlreadyActive
                ? currentStep.target === 'sim-spike'
                  ? locale === 'ko'
                    ? '스파이크 ×5 활성 중'
                    : 'Spike ×5 Active'
                  : locale === 'ko'
                    ? '시뮬레이션 실행 중'
                    : 'Simulation Running'
                : currentStep.actionLabel}
            </span>
          </button>
        )}

        {/* Navigation Footer */}
        <div
          className={`mt-4 flex items-center justify-between border-t pt-3 ${
            isDark ? 'border-white/[0.08]' : 'border-neutral-200'
          }`}
        >
          <div className="flex items-center gap-1">
            {Array.from({ length: TOUR_STEP_COUNT }, (_, idx) => (
              <span
                key={idx}
                className={`h-1 rounded-full transition-all ${
                  idx === stepIndex
                    ? isDark
                      ? 'w-4 bg-neutral-100'
                      : 'w-4 bg-neutral-900'
                    : idx < stepIndex
                      ? isDark
                        ? 'w-1.5 bg-neutral-500'
                        : 'w-1.5 bg-neutral-400'
                      : isDark
                        ? 'w-1.5 bg-white/[0.12]'
                        : 'w-1.5 bg-neutral-200'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={prevStep}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isDark
                    ? 'border-white/[0.1] bg-white/[0.04] text-neutral-300 hover:bg-white/[0.08]'
                    : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <ArrowLeft className="h-3 w-3" />
                <span>{t.onboarding.tourPrev}</span>
              </button>
            )}
            <button
              type="button"
              onClick={nextStep}
              className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                isDark
                  ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                  : 'bg-neutral-900 text-white hover:bg-neutral-800'
              }`}
            >
              <span>{isLastStep ? t.onboarding.tourDone : t.onboarding.tourNext}</span>
              {isLastStep ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <ArrowRight className="h-3 w-3" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
