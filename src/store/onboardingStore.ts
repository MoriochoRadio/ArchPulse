import { create } from 'zustand';

const ONBOARDING_STORAGE_KEY = 'archpulse:v1:onboarding';

export const TOUR_STEP_COUNT = 5;

interface PersistedOnboarding {
  welcomeDismissed: boolean;
  tourCompleted: boolean;
  hintsDismissed: boolean;
}

function loadPersisted(): PersistedOnboarding {
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) {
      return { welcomeDismissed: false, tourCompleted: false, hintsDismissed: false };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedOnboarding>;
    return {
      welcomeDismissed: Boolean(parsed.welcomeDismissed),
      tourCompleted: Boolean(parsed.tourCompleted),
      hintsDismissed: Boolean(parsed.hintsDismissed),
    };
  } catch {
    return { welcomeDismissed: false, tourCompleted: false, hintsDismissed: false };
  }
}

function savePersisted(data: PersistedOnboarding): void {
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore private-mode storage restrictions
  }
}

function isSharedHashArrival(): boolean {
  try {
    return window.location.hash.startsWith('#arch=');
  } catch {
    return false;
  }
}

export interface OnboardingState {
  welcomeOpen: boolean;
  wizardOpen: boolean;
  tourActive: boolean;
  tourStepIndex: number;
  helpOpen: boolean;
  hintsDismissed: boolean;
  tourCompleted: boolean;
  hasTriedSpike: boolean;

  openWelcome: () => void;
  dismissWelcome: () => void;
  openWizard: () => void;
  closeWizard: () => void;
  startTour: () => void;
  nextTourStep: () => void;
  prevTourStep: () => void;
  finishTour: () => void;
  openHelp: () => void;
  closeHelp: () => void;
  dismissHints: () => void;
  restoreHints: () => void;
  markTriedSpike: () => void;
}

const persisted = loadPersisted();
const shouldAutoOpenWelcome = !persisted.welcomeDismissed && !isSharedHashArrival();

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  welcomeOpen: shouldAutoOpenWelcome,
  wizardOpen: false,
  tourActive: false,
  tourStepIndex: 0,
  helpOpen: false,
  hintsDismissed: persisted.hintsDismissed,
  tourCompleted: persisted.tourCompleted,
  hasTriedSpike: false,

  openWelcome: () => set({ welcomeOpen: true, wizardOpen: false, helpOpen: false, tourActive: false }),

  dismissWelcome: () => {
    const { tourCompleted, hintsDismissed } = get();
    savePersisted({ welcomeDismissed: true, tourCompleted, hintsDismissed });
    set({ welcomeOpen: false });
  },

  openWizard: () => {
    const { tourCompleted, hintsDismissed } = get();
    savePersisted({ welcomeDismissed: true, tourCompleted, hintsDismissed });
    set({ wizardOpen: true, welcomeOpen: false, helpOpen: false, tourActive: false });
  },

  closeWizard: () => set({ wizardOpen: false }),

  startTour: () => {
    const { tourCompleted, hintsDismissed } = get();
    savePersisted({ welcomeDismissed: true, tourCompleted, hintsDismissed });
    set({ welcomeOpen: false, wizardOpen: false, helpOpen: false, tourActive: true, tourStepIndex: 0 });
  },

  nextTourStep: () => {
    const { tourStepIndex, finishTour } = get();
    if (tourStepIndex + 1 >= TOUR_STEP_COUNT) {
      finishTour();
    } else {
      set({ tourStepIndex: tourStepIndex + 1 });
    }
  },

  prevTourStep: () => {
    set((s) => ({ tourStepIndex: Math.max(0, s.tourStepIndex - 1) }));
  },

  finishTour: () => {
    const { hintsDismissed } = get();
    savePersisted({ welcomeDismissed: true, tourCompleted: true, hintsDismissed });
    set({ tourActive: false, tourStepIndex: 0, tourCompleted: true });
  },

  openHelp: () => set({ helpOpen: true, welcomeOpen: false }),
  closeHelp: () => set({ helpOpen: false }),

  dismissHints: () => {
    const { tourCompleted } = get();
    savePersisted({ welcomeDismissed: true, tourCompleted, hintsDismissed: true });
    set({ hintsDismissed: true });
  },

  restoreHints: () => {
    const { tourCompleted } = get();
    savePersisted({ welcomeDismissed: true, tourCompleted, hintsDismissed: false });
    set({ hintsDismissed: false });
  },

  markTriedSpike: () => set({ hasTriedSpike: true }),
}));
