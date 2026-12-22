import React, { useEffect } from 'react';
import { ArchitectureWizardModal } from './features/builder/ArchitectureWizardModal';
import { ArchitectureCanvas } from './features/canvas/ArchitectureCanvas';
import { RightStudioSidebar } from './features/inspector/RightStudioSidebar';
import { GuidedTourOverlay } from './features/onboarding/GuidedTourOverlay';
import { HelpModal } from './features/onboarding/HelpModal';
import { WelcomeModal } from './features/onboarding/WelcomeModal';
import { NodePalette } from './features/palette/NodePalette';
import { RaceWorkspace } from './features/race/RaceWorkspace';
import { TelemetryDock } from './features/telemetry/TelemetryDock';
import { StudioToolbar } from './features/toolbar/StudioToolbar';
import { useOnboardingStore } from './store/onboardingStore';
import { useRaceStore } from './store/raceStore';
import { useSimulationStore } from './store/simulationStore';
import { useWorkspaceStore } from './store/workspaceStore';

export const App: React.FC = () => {
  const theme = useWorkspaceStore((s) => s.theme);
  const toast = useWorkspaceStore((s) => s.toast);
  const clearToast = useWorkspaceStore((s) => s.clearToast);
  const viewMode = useRaceStore((s) => s.viewMode);
  const dockExpanded = useSimulationStore((s) => s.dockExpanded);

  // Sync dark/light class onto <html>
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Global Studio keyboard shortcuts (FR-104, FR-107, FR-301)
  useEffect(() => {
    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;

      const store = useWorkspaceStore.getState();
      const sim = useSimulationStore.getState();
      const race = useRaceStore.getState();
      const onboarding = useOnboardingStore.getState();
      const ctrl = e.ctrlKey || e.metaKey;

      if (e.key === 'Escape') {
        if (onboarding.wizardOpen) {
          onboarding.closeWizard();
          return;
        }
        if (onboarding.helpOpen) {
          onboarding.closeHelp();
          return;
        }
        if (onboarding.welcomeOpen) {
          onboarding.dismissWelcome();
          return;
        }
      }

      if (!ctrl && e.key === '?') {
        e.preventDefault();
        onboarding.openHelp();
        return;
      }

      // Pause global shortcuts while any modal dialog is open (Welcome, Wizard, Help, Export, Tour)
      if (
        onboarding.welcomeOpen ||
        onboarding.wizardOpen ||
        onboarding.helpOpen ||
        window.document.querySelector('[role="dialog"]') !== null
      ) {
        return;
      }

      if (e.code === 'Space' && !ctrl) {
        e.preventDefault();
        if (race.viewMode === 'race') {
          race.togglePlay();
        } else {
          sim.togglePlay();
        }
        return;
      }
      if (!ctrl && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        if (race.viewMode === 'race') {
          race.reset();
        } else {
          sim.reset();
        }
        return;
      }

      if (race.viewMode === 'race') return;

      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          store.redo();
        } else {
          store.undo();
        }
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        store.redo();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        store.copySelection();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        store.pasteSelection();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        store.duplicateSelection();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        store.selectAll();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        store.deleteSelection();
        return;
      }
      if (!ctrl && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        store.fitToView();
        return;
      }
      if (!ctrl && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        store.toggleSnapToGrid();
        return;
      }
      if (e.key === 'Escape') {
        store.clearSelection();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isDark = theme === 'dark';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden">
      <StudioToolbar />
      <main className="relative flex flex-1 min-h-0 overflow-hidden">
        {viewMode === 'race' ? (
          <RaceWorkspace />
        ) : (
          <>
            <NodePalette />
            <div className="flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden">
              <ArchitectureCanvas />
              <TelemetryDock />
            </div>
            <RightStudioSidebar />
          </>
        )}

        {toast && (
          <div
            className={`pointer-events-auto fixed left-1/2 z-40 -translate-x-1/2 transition-all ${
              viewMode === 'single' && dockExpanded ? 'bottom-[212px]' : 'bottom-14'
            }`}
          >
            <button
              type="button"
              onClick={clearToast}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-2xl backdrop-blur-md transition-all ${
                isDark
                  ? 'border-white/[0.12] bg-[#15171c]/95 text-neutral-100'
                  : 'border-neutral-200 bg-white/95 text-neutral-900'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  toast.type === 'error'
                    ? 'bg-rose-500'
                    : toast.type === 'success'
                      ? 'bg-emerald-500'
                      : 'bg-blue-500'
                }`}
              />
              <span>{toast.message}</span>
            </button>
          </div>
        )}
      </main>

      {/* First-Time Onboarding, 3-Step Auto Builder, Guided Tour & Quick Guide */}
      <WelcomeModal />
      <ArchitectureWizardModal />
      <GuidedTourOverlay />
      <HelpModal />
    </div>
  );
};
