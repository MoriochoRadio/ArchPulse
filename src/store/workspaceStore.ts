import { create } from 'zustand';
import {
  applyGraphCommand,
  applyLintQuickFix,
  cloneSubgraphForPaste,
  computeQuickAddSubgraph,
  createEdge,
  createEmptyDocument,
  createHistoryState,
  createNodeFromCatalog,
  createStarterDocument,
  executeCommandWithHistory,
  importDockerComposeToDocument,
  importMermaidToDocument,
  parseDocumentJson,
  pushHistoryEntry,
  redoHistory,
  undoHistory,
  type ArchDocument,
  type ArchGraph,
  type CommandHistoryState,
  type GraphCommand,
  type LintIssue,
  type NodeKind,
  type Point,
} from '../core';
import {
  clampZoom,
  computeFitToViewCamera,
  snapPointToGrid,
  zoomAtScreenPoint,
  type CameraState,
} from '../canvas/viewport';
import { TRANSLATIONS, type Locale } from '../i18n/translations';
import { getPresetById } from '../presets/presets';
import {
  loadInitialDocument,
  loadPreferences,
  savePreferences,
  saveStoredDocument,
} from './persistence';

export interface ToastMessage {
  id: number;
  type: 'info' | 'success' | 'error';
  message: string;
}

export interface WorkspaceState {
  document: ArchDocument;
  history: CommandHistoryState;
  selectedNodeIds: string[];
  selectedEdgeId: string | null;
  clipboardNodeIds: string[];
  camera: CameraState;
  snapToGrid: boolean;
  locale: Locale;
  theme: 'dark' | 'light';
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  toast: ToastMessage | null;
  viewportSize: { width: number; height: number };

  // Graph commands
  dispatchCommand: (command: GraphCommand) => boolean;
  previewMoveNodes: (moves: Array<{ id: string; to: Point }>) => void;
  commitDragTransaction: (beforeGraph: ArchGraph, label?: string) => void;
  undo: () => void;
  redo: () => void;

  // High-level editing
  addNodeAt: (kind: NodeKind, worldPos: Point) => void;
  addNodeAtViewportCenter: (kind: NodeKind) => void;
  quickAddConnectedNode: (sourceNodeId: string, targetKind: NodeKind) => string | null;
  applyLinterQuickFix: (issue: LintIssue) => boolean;
  connectNodes: (sourceId: string, targetId: string) => boolean;
  deleteSelection: () => void;
  copySelection: () => void;
  pasteSelection: () => void;
  duplicateSelection: () => void;
  alignSelectedNodes: (axis: 'horizontal' | 'vertical') => void;

  // Selection
  setSelectedNodes: (nodeIds: string[]) => void;
  toggleSelectNode: (nodeId: string) => void;
  setSelectedEdge: (edgeId: string | null) => void;
  selectAll: () => void;
  clearSelection: () => void;

  // Document lifecycle
  updateDocumentMeta: (patch: { name?: string; description?: string; seed?: number }) => void;
  importJsonString: (raw: string) => boolean;
  importMermaidText: (raw: string) => { ok: true } | { ok: false; error: string };
  importDockerComposeText: (raw: string) => { ok: true } | { ok: false; error: string };
  loadPreset: (presetId: string) => void;
  loadGeneratedDocument: (doc: ArchDocument) => void;
  resetToStarter: () => void;
  newBlankCanvas: () => void;

  // Viewport & UI settings
  setViewportSize: (width: number, height: number) => void;
  setCamera: (camera: CameraState) => void;
  panBy: (dx: number, dy: number) => void;
  zoomAtPoint: (screenPoint: Point, nextZoom: number) => void;
  zoomByFactor: (factor: number) => void;
  resetZoom: () => void;
  fitToView: () => void;
  toggleSnapToGrid: () => void;
  toggleLocale: () => void;
  toggleTheme: () => void;
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  showToast: (type: ToastMessage['type'], message: string) => void;
  clearToast: () => void;
}

const initialPrefs = loadPreferences();
const initialBoot = loadInitialDocument(initialPrefs.locale);
const initialDocument = initialBoot.doc;

let saveTimer: number | null = null;
function scheduleSave(doc: ArchDocument): void {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
  }
  saveTimer = window.setTimeout(() => {
    saveStoredDocument(doc);
    saveTimer = null;
  }, 250);
}

function clearUrlShareHash(): void {
  try {
    if (window.location.hash.startsWith('#arch=')) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  } catch {
    // Ignore history API restrictions
  }
}

let toastSeq = 1;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  document: initialDocument,
  history: createHistoryState(),
  selectedNodeIds: [],
  selectedEdgeId: null,
  clipboardNodeIds: [],
  camera: { x: 40, y: 40, zoom: 0.9 },
  snapToGrid: initialPrefs.snapToGrid,
  locale: initialPrefs.locale,
  theme: initialPrefs.theme,
  leftPanelOpen: true,
  rightPanelOpen: true,
  toast: initialBoot.loadedFromUrlHash
    ? {
        id: 0,
        type: 'success',
        message: TRANSLATIONS[initialPrefs.locale].toasts.loadedFromUrl,
      }
    : null,
  viewportSize: { width: 960, height: 640 },

  dispatchCommand: (command) => {
    const { document, history } = get();
    const res = executeCommandWithHistory(document.graph, history, command);
    if (!res.changed) return false;
    const nextDoc: ArchDocument = {
      ...document,
      updatedAt: new Date().toISOString(),
      graph: res.graph,
    };
    scheduleSave(nextDoc);
    set({ document: nextDoc, history: res.history });
    return true;
  },

  previewMoveNodes: (moves) => {
    const { document } = get();
    const res = applyGraphCommand(document.graph, { type: 'move-nodes', moves });
    if (!res.changed) return;
    set({
      document: {
        ...document,
        graph: res.graph,
      },
    });
  },

  commitDragTransaction: (beforeGraph, label = 'move-nodes') => {
    const { document, history } = get();
    const nextHistory = pushHistoryEntry(history, beforeGraph, document.graph, label);
    const nextDoc: ArchDocument = {
      ...document,
      updatedAt: new Date().toISOString(),
    };
    scheduleSave(nextDoc);
    set({ document: nextDoc, history: nextHistory });
  },

  undo: () => {
    const { document, history } = get();
    const res = undoHistory(document.graph, history);
    if (!res.changed) return;
    const validNodeIds = new Set(res.graph.nodes.map((n) => n.id));
    const validEdgeIds = new Set(res.graph.edges.map((e) => e.id));
    const nextDoc: ArchDocument = {
      ...document,
      updatedAt: new Date().toISOString(),
      graph: res.graph,
    };
    scheduleSave(nextDoc);
    set((state) => ({
      document: nextDoc,
      history: res.history,
      selectedNodeIds: state.selectedNodeIds.filter((id) => validNodeIds.has(id)),
      selectedEdgeId:
        state.selectedEdgeId && validEdgeIds.has(state.selectedEdgeId)
          ? state.selectedEdgeId
          : null,
    }));
  },

  redo: () => {
    const { document, history } = get();
    const res = redoHistory(document.graph, history);
    if (!res.changed) return;
    const nextDoc: ArchDocument = {
      ...document,
      updatedAt: new Date().toISOString(),
      graph: res.graph,
    };
    scheduleSave(nextDoc);
    set({ document: nextDoc, history: res.history });
  },

  addNodeAt: (kind, worldPos) => {
    const { snapToGrid, locale, dispatchCommand } = get();
    const snapped = snapPointToGrid(worldPos, snapToGrid);
    const node = createNodeFromCatalog(kind, snapped, { locale });
    if (dispatchCommand({ type: 'add-node', node })) {
      set({ selectedNodeIds: [node.id], selectedEdgeId: null });
    }
  },

  addNodeAtViewportCenter: (kind) => {
    const { camera, viewportSize, document, addNodeAt } = get();
    const base = {
      x: (viewportSize.width / 2 - camera.x) / camera.zoom - 108,
      y: (viewportSize.height / 2 - camera.y) / camera.zoom - 48,
    };

    const overlaps = (pos: Point): boolean =>
      document.graph.nodes.some(
        (n) => Math.abs(n.position.x - pos.x) < 232 && Math.abs(n.position.y - pos.y) < 112,
      );

    let candidate = base;
    if (overlaps(candidate)) {
      const stepX = 240;
      const stepY = 120;
      outer: for (let ring = 1; ring <= 6; ring++) {
        for (let dy = -ring; dy <= ring; dy++) {
          for (let dx = -ring; dx <= ring; dx++) {
            if (Math.abs(dx) !== ring && Math.abs(dy) !== ring) continue;
            const probe = { x: base.x + dx * stepX, y: base.y + dy * stepY };
            if (!overlaps(probe)) {
              candidate = probe;
              break outer;
            }
          }
        }
      }
    }

    addNodeAt(kind, candidate);
  },

  quickAddConnectedNode: (sourceNodeId, targetKind) => {
    const { document, locale, dispatchCommand, camera, viewportSize } = get();
    const sub = computeQuickAddSubgraph(document.graph, sourceNodeId, targetKind, locale);
    if (!sub) return null;
    const ok = dispatchCommand({
      type: 'add-subgraph',
      nodes: [sub.node],
      edges: [sub.edge],
    });
    if (!ok) return null;

    // Auto-pan softly if the newly created node (plus its right '+' button) falls outside the viewport
    const margin = 84;
    const nodeRightScreen = (sub.node.position.x + 252) * camera.zoom + camera.x;
    const nodeLeftScreen = sub.node.position.x * camera.zoom + camera.x;
    const nodeTopScreen = sub.node.position.y * camera.zoom + camera.y;
    const nodeBottomScreen = (sub.node.position.y + 96) * camera.zoom + camera.y;

    let nextX = camera.x;
    let nextY = camera.y;
    if (nodeRightScreen > viewportSize.width - margin) {
      nextX -= nodeRightScreen - (viewportSize.width - margin);
    } else if (nodeLeftScreen < margin) {
      nextX += margin - nodeLeftScreen;
    }
    if (nodeBottomScreen > viewportSize.height - margin) {
      nextY -= nodeBottomScreen - (viewportSize.height - margin);
    } else if (nodeTopScreen < margin) {
      nextY += margin - nodeTopScreen;
    }

    set({
      selectedNodeIds: [sub.node.id],
      selectedEdgeId: null,
      camera: { ...camera, x: Math.round(nextX), y: Math.round(nextY) },
    });
    return sub.node.id;
  },

  applyLinterQuickFix: (issue) => {
    const { document, locale, dispatchCommand, fitToView, showToast } = get();
    const beforeCount = document.graph.nodes.length;
    const result = applyLintQuickFix(document.graph, issue, locale);
    if (!result) return false;
    const ok = dispatchCommand({ type: 'replace-graph', graph: result.graph });
    if (!ok) return false;
    set({ selectedNodeIds: result.focusNodeIds, selectedEdgeId: null });
    if (result.graph.nodes.length !== beforeCount) {
      window.requestAnimationFrame(() => fitToView());
    }
    showToast('success', locale === 'ko' ? result.summaryKo : result.summaryEn);
    return true;
  },

  connectNodes: (sourceId, targetId) => {
    const { document, dispatchCommand } = get();
    const sourceNode = document.graph.nodes.find((n) => n.id === sourceId);
    const edge = createEdge(sourceId, targetId, {
      mode: sourceNode?.kind === 'message-queue' ? 'async' : 'sync',
    });
    const ok = dispatchCommand({ type: 'add-edge', edge });
    if (ok) {
      set({ selectedEdgeId: edge.id, selectedNodeIds: [] });
    }
    return ok;
  },

  deleteSelection: () => {
    const { selectedNodeIds, selectedEdgeId, dispatchCommand } = get();
    if (selectedNodeIds.length > 0) {
      dispatchCommand({ type: 'remove-nodes', nodeIds: selectedNodeIds });
      set({ selectedNodeIds: [], selectedEdgeId: null });
    } else if (selectedEdgeId) {
      dispatchCommand({ type: 'remove-edges', edgeIds: [selectedEdgeId] });
      set({ selectedEdgeId: null });
    }
  },

  copySelection: () => {
    const { selectedNodeIds } = get();
    if (selectedNodeIds.length === 0) return;
    set({ clipboardNodeIds: [...selectedNodeIds] });
  },

  pasteSelection: () => {
    const { clipboardNodeIds, document, dispatchCommand } = get();
    if (clipboardNodeIds.length === 0) return;
    const subgraph = cloneSubgraphForPaste(document.graph, clipboardNodeIds, { x: 48, y: 48 });
    if (subgraph.nodes.length === 0) return;
    if (dispatchCommand({ type: 'add-subgraph', nodes: subgraph.nodes, edges: subgraph.edges })) {
      const nextIds = subgraph.nodes.map((n) => n.id);
      set({ selectedNodeIds: nextIds, selectedEdgeId: null, clipboardNodeIds: nextIds });
    }
  },

  duplicateSelection: () => {
    const { selectedNodeIds, document, dispatchCommand, locale, showToast } = get();
    if (selectedNodeIds.length === 0) return;
    const subgraph = cloneSubgraphForPaste(document.graph, selectedNodeIds, { x: 48, y: 48 });
    if (subgraph.nodes.length === 0) return;
    if (dispatchCommand({ type: 'add-subgraph', nodes: subgraph.nodes, edges: subgraph.edges })) {
      set({ selectedNodeIds: subgraph.nodes.map((n) => n.id), selectedEdgeId: null });
      showToast('info', TRANSLATIONS[locale].toasts.duplicated);
    }
  },

  alignSelectedNodes: (axis) => {
    const { selectedNodeIds, document, dispatchCommand } = get();
    if (selectedNodeIds.length < 2) return;
    const selectedSet = new Set(selectedNodeIds);
    const nodes = document.graph.nodes.filter((n) => selectedSet.has(n.id));
    if (nodes.length < 2) return;

    const avgY = Math.round(nodes.reduce((sum, n) => sum + n.position.y, 0) / nodes.length);
    const avgX = Math.round(nodes.reduce((sum, n) => sum + n.position.x, 0) / nodes.length);

    const moves = nodes.map((n) => ({
      id: n.id,
      to: axis === 'horizontal' ? { x: n.position.x, y: avgY } : { x: avgX, y: n.position.y },
    }));
    dispatchCommand({ type: 'move-nodes', moves });
  },

  setSelectedNodes: (nodeIds) => set({ selectedNodeIds: nodeIds, selectedEdgeId: null }),

  toggleSelectNode: (nodeId) =>
    set((state) => {
      const exists = state.selectedNodeIds.includes(nodeId);
      const next = exists
        ? state.selectedNodeIds.filter((id) => id !== nodeId)
        : [...state.selectedNodeIds, nodeId];
      return { selectedNodeIds: next, selectedEdgeId: null };
    }),

  setSelectedEdge: (edgeId) =>
    set({ selectedEdgeId: edgeId, selectedNodeIds: edgeId ? [] : get().selectedNodeIds }),

  selectAll: () =>
    set((state) => ({
      selectedNodeIds: state.document.graph.nodes.map((n) => n.id),
      selectedEdgeId: null,
    })),

  clearSelection: () => set({ selectedNodeIds: [], selectedEdgeId: null }),

  updateDocumentMeta: (patch) => {
    const { document } = get();
    const nextDoc: ArchDocument = {
      ...document,
      name: patch.name !== undefined ? patch.name : document.name,
      description: patch.description !== undefined ? patch.description : document.description,
      seed: patch.seed !== undefined && Number.isFinite(patch.seed) ? Math.trunc(patch.seed) : document.seed,
      updatedAt: new Date().toISOString(),
    };
    scheduleSave(nextDoc);
    set({ document: nextDoc });
  },

  importJsonString: (raw) => {
    const { locale, showToast } = get();
    const result = parseDocumentJson(raw);
    if (!result.ok) {
      const detail = result.errors[0]?.message ?? 'Invalid schema';
      showToast('error', `${TRANSLATIONS[locale].toasts.importError}: ${detail}`);
      return false;
    }
    const imported = result.value;
    clearUrlShareHash();
    saveStoredDocument(imported);
    set({
      document: imported,
      history: createHistoryState(),
      selectedNodeIds: [],
      selectedEdgeId: null,
    });
    get().fitToView();
    showToast('success', TRANSLATIONS[locale].toasts.imported);
    return true;
  },

  importMermaidText: (raw) => {
    const { locale, showToast } = get();
    const res = importMermaidToDocument(raw, { locale });
    if (!res.ok) {
      const error = res.errors[0]?.message ?? 'Invalid Mermaid syntax';
      return { ok: false, error };
    }
    clearUrlShareHash();
    saveStoredDocument(res.value);
    set({
      document: res.value,
      history: createHistoryState(),
      selectedNodeIds: [],
      selectedEdgeId: null,
    });
    get().fitToView();
    showToast('success', TRANSLATIONS[locale].toasts.importedMermaid);
    return { ok: true };
  },

  importDockerComposeText: (raw) => {
    const { locale, showToast } = get();
    const res = importDockerComposeToDocument(raw, { locale });
    if (!res.ok) {
      const error = res.errors[0]?.message ?? 'Invalid docker-compose YAML';
      return { ok: false, error };
    }
    clearUrlShareHash();
    saveStoredDocument(res.value);
    set({
      document: res.value,
      history: createHistoryState(),
      selectedNodeIds: [],
      selectedEdgeId: null,
    });
    get().fitToView();
    showToast('success', TRANSLATIONS[locale].toasts.importedCompose);
    return { ok: true };
  },

  loadPreset: (presetId) => {
    const preset = getPresetById(presetId);
    if (!preset) return;
    const { locale, showToast } = get();
    const doc = preset.build(locale);
    clearUrlShareHash();
    saveStoredDocument(doc);
    set({
      document: doc,
      history: createHistoryState(),
      selectedNodeIds: [],
      selectedEdgeId: null,
    });
    get().fitToView();
    showToast('info', `${TRANSLATIONS[locale].toasts.presetLoaded}: ${doc.name}`);
  },

  loadGeneratedDocument: (doc) => {
    const { locale, showToast } = get();
    clearUrlShareHash();
    saveStoredDocument(doc);
    set({
      document: doc,
      history: createHistoryState(),
      selectedNodeIds: [],
      selectedEdgeId: null,
    });
    get().fitToView();
    showToast(
      'success',
      locale === 'ko'
        ? `아키텍처 자동 조립 완료: ${doc.name}`
        : `Assembled architecture: ${doc.name}`,
    );
  },

  resetToStarter: () => {
    const { locale, showToast } = get();
    const starter = createStarterDocument(locale);
    clearUrlShareHash();
    saveStoredDocument(starter);
    set({
      document: starter,
      history: createHistoryState(),
      selectedNodeIds: [],
      selectedEdgeId: null,
    });
    get().fitToView();
    showToast('info', TRANSLATIONS[locale].toasts.resetDone);
  },

  newBlankCanvas: () => {
    const { locale, showToast } = get();
    const blank = createEmptyDocument(locale);
    clearUrlShareHash();
    saveStoredDocument(blank);
    set({
      document: blank,
      history: createHistoryState(),
      selectedNodeIds: [],
      selectedEdgeId: null,
      camera: { x: 0, y: 0, zoom: 1 },
    });
    showToast('info', TRANSLATIONS[locale].toasts.blankCreated);
  },

  setViewportSize: (width, height) => set({ viewportSize: { width, height } }),

  setCamera: (camera) => set({ camera: { ...camera, zoom: clampZoom(camera.zoom) } }),

  panBy: (dx, dy) =>
    set((state) => ({
      camera: { ...state.camera, x: state.camera.x + dx, y: state.camera.y + dy },
    })),

  zoomAtPoint: (screenPoint, nextZoom) =>
    set((state) => ({
      camera: zoomAtScreenPoint(state.camera, screenPoint, nextZoom),
    })),

  zoomByFactor: (factor) =>
    set((state) => {
      const center = { x: state.viewportSize.width / 2, y: state.viewportSize.height / 2 };
      return {
        camera: zoomAtScreenPoint(state.camera, center, state.camera.zoom * factor),
      };
    }),

  resetZoom: () =>
    set((state) => {
      const center = { x: state.viewportSize.width / 2, y: state.viewportSize.height / 2 };
      return { camera: zoomAtScreenPoint(state.camera, center, 1) };
    }),

  fitToView: () => {
    const { document, viewportSize } = get();
    const camera = computeFitToViewCamera(
      document.graph.nodes,
      viewportSize.width,
      viewportSize.height,
    );
    set({ camera });
  },

  toggleSnapToGrid: () =>
    set((state) => {
      const snapToGrid = !state.snapToGrid;
      savePreferences({ locale: state.locale, theme: state.theme, snapToGrid });
      return { snapToGrid };
    }),

  toggleLocale: () =>
    set((state) => {
      const locale: Locale = state.locale === 'ko' ? 'en' : 'ko';
      savePreferences({ locale, theme: state.theme, snapToGrid: state.snapToGrid });
      return { locale };
    }),

  toggleTheme: () =>
    set((state) => {
      const theme = state.theme === 'dark' ? 'light' : 'dark';
      savePreferences({ locale: state.locale, theme, snapToGrid: state.snapToGrid });
      return { theme };
    }),

  toggleLeftPanel: () => set((state) => ({ leftPanelOpen: !state.leftPanelOpen })),
  toggleRightPanel: () => set((state) => ({ rightPanelOpen: !state.rightPanelOpen })),

  showToast: (type, message) => {
    const id = toastSeq++;
    set({ toast: { id, type, message } });
    window.setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3400);
  },

  clearToast: () => set({ toast: null }),
}));
