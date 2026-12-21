import { create } from 'zustand';
import {
  cloneGraph,
  createEdge,
  createNodeFromCatalog,
  RaceCoordinator,
  SIM_TICK_MS,
  type ArchDocument,
  type ArchGraph,
  type RaceSnapshot,
} from '../core';
import { TRANSLATIONS } from '../i18n/translations';
import { getPresetById } from '../presets/presets';
import { useSimulationStore, type SimSpeed } from './simulationStore';
import { useWorkspaceStore } from './workspaceStore';

export type WorkspaceViewMode = 'single' | 'race';

export interface RaceStoreState {
  viewMode: WorkspaceViewMode;
  docA: ArchDocument;
  docB: ArchDocument;
  isRunning: boolean;
  speed: SimSpeed;
  snapshot: RaceSnapshot;

  enterRaceMode: (presetId?: string) => void;
  exitRaceMode: () => void;
  loadLlmCacheRaceDemo: () => void;
  cloneMainIntoRace: () => void;
  autoOptimizeVariantB: () => void;
  applyVariantBToMain: () => void;

  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  reset: () => void;
  setSpeed: (speed: SimSpeed) => void;
  toggleGlobalSpike: () => void;
  clearAllChaos: () => void;
}

function buildOptimizedGraph(graph: ArchGraph, locale: 'ko' | 'en'): ArchGraph {
  const next = cloneGraph(graph);
  const nodeMap = new Map(next.nodes.map((n) => [n.id, n]));

  // 1. Eliminate single-instance SPOFs & enable Circuit Breakers + bounded timeouts
  for (const node of next.nodes) {
    if (
      (node.kind === 'api-server' || node.kind === 'rdbms' || node.kind === 'load-balancer') &&
      node.config.instances === 1
    ) {
      node.config.instances = 2;
    }
    if (
      node.kind === 'api-server' ||
      node.kind === 'api-gateway' ||
      node.kind === 'agent-orchestrator'
    ) {
      if (node.config.timeoutMs === 0) {
        node.config.timeoutMs = 5000;
      }
      if (node.config.circuitBreaker) {
        node.config.circuitBreaker.enabled = true;
      }
      if ((node.config.maxRetries ?? 0) >= 3) {
        node.config.maxRetries = 1;
      }
    }
  }

  // 2. Insert Semantic Cache before any directly called LLM Gateway lacking one
  const hasSemCache = next.nodes.some((n) => n.kind === 'semantic-cache');
  if (!hasSemCache) {
    const llmEdge = next.edges.find((e) => nodeMap.get(e.targetId)?.kind === 'llm-gateway');
    if (llmEdge) {
      const src = nodeMap.get(llmEdge.sourceId);
      const llm = nodeMap.get(llmEdge.targetId);
      if (src && llm) {
        const sc = createNodeFromCatalog(
          'semantic-cache',
          {
            x: Math.round((src.position.x + llm.position.x) / 2),
            y: llm.position.y,
          },
          { locale, configOverrides: { cacheHitRate: 0.55, instances: 2 } },
        );
        // Shift LLM slightly right so cards never overlap
        llm.position.x = Math.max(llm.position.x, sc.position.x + 288);
        next.nodes.push(sc);
        const origTarget = llmEdge.targetId;
        llmEdge.targetId = sc.id;
        llmEdge.label = 'Embed Check';
        next.edges.push(
          createEdge(sc.id, origTarget, { label: '45% Miss', networkLatencyMs: 12 }),
        );
      }
    }
  }

  // 3. Insert Redis Cache before any direct api-server -> rdbms without Redis
  const hasRedis = next.nodes.some((n) => n.kind === 'cache-redis');
  if (!hasRedis) {
    const dbEdge = next.edges.find(
      (e) =>
        nodeMap.get(e.sourceId)?.kind === 'api-server' &&
        nodeMap.get(e.targetId)?.kind === 'rdbms',
    );
    if (dbEdge) {
      const src = nodeMap.get(dbEdge.sourceId);
      const db = nodeMap.get(dbEdge.targetId);
      if (src && db) {
        const redis = createNodeFromCatalog(
          'cache-redis',
          {
            x: Math.round((src.position.x + db.position.x) / 2),
            y: db.position.y,
          },
          { locale, configOverrides: { cacheHitRate: 0.8, instances: 2 } },
        );
        db.position.x = Math.max(db.position.x, redis.position.x + 288);
        next.nodes.push(redis);
        const origDb = dbEdge.targetId;
        dbEdge.targetId = redis.id;
        dbEdge.label = 'Cache Lookup';
        next.edges.push(createEdge(redis.id, origDb, { label: '20% Miss', networkLatencyMs: 3 }));
      }
    }
  }

  return next;
}

const abPreset = getPresetById('ab-llm-cache')!;
const initialDocA = abPreset.build('ko');
const initialDocB = abPreset.buildRaceVariantB!('ko');

const coordinator = new RaceCoordinator(initialDocA.graph, initialDocB.graph, initialDocA.seed);

let raceRafId: number | null = null;
let raceLastTime = 0;
let raceAccMs = 0;
let raceLastUiMs = 0;

export function getLiveRaceSnapshot(): RaceSnapshot {
  return coordinator.getSnapshot();
}

function stopRaceLoop(): void {
  if (raceRafId !== null) {
    window.cancelAnimationFrame(raceRafId);
    raceRafId = null;
  }
}

function startRaceLoop(): void {
  if (raceRafId !== null) return;
  raceLastTime = performance.now();
  raceAccMs = 0;
  raceLastUiMs = raceLastTime;

  const frame = (now: number) => {
    const st = useRaceStore.getState();
    if (!st.isRunning || st.viewMode !== 'race') {
      raceRafId = null;
      return;
    }

    const delta = Math.min(100, Math.max(0, now - raceLastTime));
    raceLastTime = now;
    raceAccMs += delta * st.speed;

    let steps = 0;
    let latest: RaceSnapshot | null = null;
    while (raceAccMs >= SIM_TICK_MS && steps < 4) {
      latest = coordinator.stepTick();
      raceAccMs -= SIM_TICK_MS;
      steps += 1;
    }

    if (latest && now - raceLastUiMs >= 100) {
      raceLastUiMs = now;
      useRaceStore.setState({ snapshot: latest });
    }

    raceRafId = window.requestAnimationFrame(frame);
  };

  raceRafId = window.requestAnimationFrame(frame);
}

export const useRaceStore = create<RaceStoreState>((set, get) => ({
  viewMode: 'single',
  docA: initialDocA,
  docB: initialDocB,
  isRunning: false,
  speed: 1,
  snapshot: coordinator.getSnapshot(),

  enterRaceMode: (presetId) => {
    // Pause single simulation before switching into split-screen race
    useSimulationStore.getState().pause();
    stopRaceLoop();

    const ws = useWorkspaceStore.getState();
    const locale = ws.locale;

    if (presetId === 'ab-llm-cache') {
      const p = getPresetById('ab-llm-cache')!;
      const docA = p.build(locale);
      const docB = p.buildRaceVariantB!(locale);
      coordinator.updateGraphs(docA.graph, docB.graph);
      const snap = coordinator.reset(docA.seed);
      set({ viewMode: 'race', docA, docB, isRunning: false, snapshot: snap });
      return;
    }

    // Default: if entering race from current board, clone current as A and auto-optimized copy as B
    const mainDoc = ws.document;
    const docA: ArchDocument = {
      ...mainDoc,
      name: `${mainDoc.name} (A)`,
      graph: cloneGraph(mainDoc.graph),
    };
    const docB: ArchDocument = {
      ...mainDoc,
      id: `${mainDoc.id}-variant-b`,
      name: `${mainDoc.name} (B)`,
      graph: buildOptimizedGraph(mainDoc.graph, locale),
    };
    coordinator.updateGraphs(docA.graph, docB.graph);
    const snap = coordinator.reset(mainDoc.seed);
    set({ viewMode: 'race', docA, docB, isRunning: false, snapshot: snap });
  },

  exitRaceMode: () => {
    stopRaceLoop();
    set({ viewMode: 'single', isRunning: false });
  },

  loadLlmCacheRaceDemo: () => {
    stopRaceLoop();
    const locale = useWorkspaceStore.getState().locale;
    const p = getPresetById('ab-llm-cache')!;
    const docA = p.build(locale);
    const docB = p.buildRaceVariantB!(locale);
    coordinator.updateGraphs(docA.graph, docB.graph);
    const snap = coordinator.reset(docA.seed);
    set({ docA, docB, isRunning: false, snapshot: snap });
  },

  cloneMainIntoRace: () => {
    stopRaceLoop();
    const ws = useWorkspaceStore.getState();
    const mainDoc = ws.document;
    const docA: ArchDocument = {
      ...mainDoc,
      name: `${mainDoc.name} (A)`,
      graph: cloneGraph(mainDoc.graph),
    };
    const docB: ArchDocument = {
      ...mainDoc,
      id: `${mainDoc.id}-variant-b`,
      name: `${mainDoc.name} (B)`,
      graph: cloneGraph(mainDoc.graph),
    };
    coordinator.updateGraphs(docA.graph, docB.graph);
    const snap = coordinator.reset(mainDoc.seed);
    set({ docA, docB, isRunning: false, snapshot: snap });
  },

  autoOptimizeVariantB: () => {
    stopRaceLoop();
    const ws = useWorkspaceStore.getState();
    const { docA, docB } = get();
    const optimizedGraph = buildOptimizedGraph(docB.graph, ws.locale);
    const nextB: ArchDocument = {
      ...docB,
      graph: optimizedGraph,
    };
    coordinator.updateGraphs(docA.graph, nextB.graph);
    const snap = coordinator.reset(docA.seed);
    set({ docB: nextB, isRunning: false, snapshot: snap });
    ws.showToast('success', TRANSLATIONS[ws.locale].race.optimizedToast);
  },

  applyVariantBToMain: () => {
    stopRaceLoop();
    const { docB } = get();
    const ws = useWorkspaceStore.getState();
    ws.updateDocumentMeta({
      name: docB.name,
      description: docB.description ?? '',
      seed: docB.seed,
    });
    ws.dispatchCommand({ type: 'replace-graph', graph: cloneGraph(docB.graph) });
    ws.clearSelection();
    useSimulationStore.getState().reset(docB.seed);
    ws.fitToView();
    set({ viewMode: 'single', isRunning: false });
    ws.showToast('success', TRANSLATIONS[ws.locale].race.appliedToast);
  },

  play: () => {
    if (get().isRunning) return;
    if (coordinator.getSnapshot().tick === 0) {
      const snap = coordinator.stepTick();
      set({ isRunning: true, snapshot: snap });
    } else {
      set({ isRunning: true });
    }
    startRaceLoop();
  },

  pause: () => {
    stopRaceLoop();
    set({ isRunning: false, snapshot: coordinator.getSnapshot() });
  },

  togglePlay: () => {
    if (get().isRunning) {
      get().pause();
    } else {
      get().play();
    }
  },

  reset: () => {
    stopRaceLoop();
    const snap = coordinator.reset(get().docA.seed);
    set({ isRunning: false, snapshot: snap });
  },

  setSpeed: (speed) => set({ speed }),

  toggleGlobalSpike: () => {
    coordinator.toggleGlobalSpike();
    set({ snapshot: coordinator.getSnapshot() });
  },

  clearAllChaos: () => {
    coordinator.clearAllChaos();
    set({ snapshot: coordinator.getSnapshot() });
  },
}));
