import { create } from 'zustand';
import {
  SIM_TICK_MS,
  SimulationEngine,
  type SimulationSnapshot,
} from '../core';
import { useWorkspaceStore } from './workspaceStore';

export type SimSpeed = 0.5 | 1 | 2 | 4;

export interface SimulationStoreState {
  isRunning: boolean;
  speed: SimSpeed;
  dockExpanded: boolean;
  snapshot: SimulationSnapshot;

  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  stepOnce: () => void;
  reset: (seedOverride?: number) => void;
  setSpeed: (speed: SimSpeed) => void;
  toggleDockExpanded: () => void;

  // Chaos actions (FR-306)
  toggleKillNode: (nodeId: string) => void;
  setNodeLatencyInjection: (nodeId: string, ms: number) => void;
  flushCacheNode: (nodeId: string) => void;
  setGlobalTrafficMultiplier: (mult: number) => void;
  toggleGlobalSpike: () => void;
  clearAllChaos: () => void;
}

const initialDoc = useWorkspaceStore.getState().document;
const primaryEngine = new SimulationEngine(initialDoc.graph, initialDoc.seed);

let rafId: number | null = null;
let lastFrameTime = 0;
let accumulatorMs = 0;
let lastUiPublishMs = 0;
let activeDocId = initialDoc.id;
let activeSeed = initialDoc.seed;

/** Direct high-frequency accessor for the 60fps Canvas RAF renderer (zero React overhead) */
export function getLiveSimulationSnapshot(): SimulationSnapshot {
  return primaryEngine.getSnapshot();
}

function stopLoop(): void {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function startLoop(): void {
  if (rafId !== null) return;
  lastFrameTime = performance.now();
  accumulatorMs = 0;
  lastUiPublishMs = lastFrameTime;

  const frame = (now: number) => {
    const state = useSimulationStore.getState();
    if (!state.isRunning) {
      rafId = null;
      return;
    }

    const rawDelta = Math.min(100, Math.max(0, now - lastFrameTime));
    lastFrameTime = now;
    accumulatorMs += rawDelta * state.speed;

    let steps = 0;
    let latestSnap: SimulationSnapshot | null = null;
    while (accumulatorMs >= SIM_TICK_MS && steps < 4) {
      latestSnap = primaryEngine.stepTick();
      accumulatorMs -= SIM_TICK_MS;
      steps += 1;
    }

    // Throttle React telemetry store updates to ~10Hz (every 100ms) per docs/02 §4.1
    if (latestSnap && now - lastUiPublishMs >= 100) {
      lastUiPublishMs = now;
      useSimulationStore.setState({ snapshot: latestSnap });
    }

    rafId = window.requestAnimationFrame(frame);
  };

  rafId = window.requestAnimationFrame(frame);
}

// Keep engine synchronized with live workspace edits & document swaps
useWorkspaceStore.subscribe((wsState) => {
  const doc = wsState.document;
  if (doc.id !== activeDocId || doc.seed !== activeSeed) {
    activeDocId = doc.id;
    activeSeed = doc.seed;
    stopLoop();
    primaryEngine.updateGraph(doc.graph);
    const fresh = primaryEngine.reset(doc.seed);
    useSimulationStore.setState({ isRunning: false, snapshot: fresh });
  } else {
    // Hot-update graph while running so scaling instances / adding cache reacts live!
    primaryEngine.updateGraph(doc.graph);
  }
});

export const useSimulationStore = create<SimulationStoreState>((set, get) => ({
  isRunning: false,
  speed: 1,
  dockExpanded: false,
  snapshot: primaryEngine.getSnapshot(),

  play: () => {
    if (get().isRunning) return;
    // Auto-expand Telemetry Dock on simulation launch so idle canvas stays spacious!
    if (primaryEngine.getSnapshot().tick === 0) {
      const snap = primaryEngine.stepTick();
      set({ isRunning: true, dockExpanded: true, snapshot: snap });
    } else {
      set({ isRunning: true, dockExpanded: true });
    }
    startLoop();
  },

  pause: () => {
    stopLoop();
    set({ isRunning: false, snapshot: primaryEngine.getSnapshot() });
  },

  togglePlay: () => {
    if (get().isRunning) {
      get().pause();
    } else {
      get().play();
    }
  },

  stepOnce: () => {
    stopLoop();
    const snap = primaryEngine.stepTick();
    set({ isRunning: false, snapshot: snap });
  },

  reset: (seedOverride) => {
    stopLoop();
    const seed = seedOverride ?? useWorkspaceStore.getState().document.seed;
    activeSeed = seed;
    const snap = primaryEngine.reset(seed);
    set({ isRunning: false, snapshot: snap });
  },

  setSpeed: (speed) => set({ speed }),

  toggleDockExpanded: () => set((s) => ({ dockExpanded: !s.dockExpanded })),

  toggleKillNode: (nodeId) => {
    primaryEngine.toggleKillNode(nodeId);
    const snap = get().isRunning ? primaryEngine.getSnapshot() : primaryEngine.stepTick();
    set({ snapshot: { ...snap, chaos: primaryEngine.getChaosConfig(), events: primaryEngine.getSnapshot().events } });
  },

  setNodeLatencyInjection: (nodeId, ms) => {
    primaryEngine.setNodeLatencyInjection(nodeId, ms);
    const snap = primaryEngine.getSnapshot();
    set({ snapshot: { ...snap, chaos: primaryEngine.getChaosConfig() } });
  },

  flushCacheNode: (nodeId) => {
    primaryEngine.flushCacheNode(nodeId);
    const snap = primaryEngine.getSnapshot();
    set({ snapshot: { ...snap, chaos: primaryEngine.getChaosConfig() } });
  },

  setGlobalTrafficMultiplier: (mult) => {
    primaryEngine.setGlobalTrafficMultiplier(mult);
    const snap = primaryEngine.getSnapshot();
    set({ snapshot: { ...snap, chaos: primaryEngine.getChaosConfig() } });
  },

  toggleGlobalSpike: () => {
    primaryEngine.toggleGlobalSpike();
    const snap = primaryEngine.getSnapshot();
    set({ snapshot: { ...snap, chaos: primaryEngine.getChaosConfig() } });
  },

  clearAllChaos: () => {
    primaryEngine.clearAllChaos();
    const snap = primaryEngine.getSnapshot();
    set({ snapshot: { ...snap, chaos: primaryEngine.getChaosConfig() } });
  },
}));
