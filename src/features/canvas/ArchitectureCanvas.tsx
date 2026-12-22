import React, { useEffect, useRef, useState } from 'react';
import {
  GitCompareArrows,
  Grid3X3,
  LayoutTemplate,
  Maximize2,
  Minus,
  Plus,
  Wand2,
  X,
} from 'lucide-react';
import {
  renderArchitectureCanvas,
  type DraftConnectionState,
} from '../../canvas/GraphRenderer';
import {
  minimapPointToWorld,
  renderMinimap,
  type MinimapProjection,
} from '../../canvas/MinimapRenderer';
import { PacketParticleSystem } from '../../canvas/PacketRenderer';
import {
  getNodePorts,
  getNodesInWorldRect,
  hitTestEdge,
  hitTestNode,
  hitTestPort,
  normalizeRect,
  screenToWorld,
  snapPointToGrid,
  worldToScreen,
  type PortHit,
  type Rect,
} from '../../canvas/viewport';
import {
  CATEGORY_COLORS,
  cloneGraph,
  getCatalogEntry,
  getRecommendedNextKinds,
  NODE_HEIGHT,
  NODE_WIDTH,
  type ArchGraph,
  type NodeKind,
  type Point,
} from '../../core';
import { TRANSLATIONS } from '../../i18n/translations';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useRaceStore } from '../../store/raceStore';
import { getLiveSimulationSnapshot, useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

type InteractionMode =
  | { kind: 'idle' }
  | { kind: 'panning'; lastScreen: Point }
  | {
      kind: 'dragging-nodes';
      startWorld: Point;
      beforeGraph: ArchGraph;
      initialPositions: Map<string, Point>;
      hasMoved: boolean;
    }
  | { kind: 'connecting'; sourceNodeId: string }
  | { kind: 'marquee'; startWorld: Point; currentWorld: Point };

const MINIMAP_W = 196;
const MINIMAP_H = 116;

export const ArchitectureCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const minimapProjRef = useRef<MinimapProjection | null>(null);
  const minimapDraggingRef = useRef(false);
  const interactionRef = useRef<InteractionMode>({ kind: 'idle' });
  const particlesRef = useRef<PacketParticleSystem>(new PacketParticleSystem());
  const didInitialFitRef = useRef(false);

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [hoveredPort, setHoveredPort] = useState<PortHit | null>(null);
  const [draftConnection, setDraftConnection] = useState<DraftConnectionState | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Rect | null>(null);
  const [isPanningVisual, setIsPanningVisual] = useState(false);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const document = useWorkspaceStore((s) => s.document);
  const camera = useWorkspaceStore((s) => s.camera);
  const theme = useWorkspaceStore((s) => s.theme);
  const locale = useWorkspaceStore((s) => s.locale);
  const snapToGrid = useWorkspaceStore((s) => s.snapToGrid);
  const selectedNodeIds = useWorkspaceStore((s) => s.selectedNodeIds);
  const selectedEdgeId = useWorkspaceStore((s) => s.selectedEdgeId);
  const viewportSize = useWorkspaceStore((s) => s.viewportSize);

  const isRunning = useSimulationStore((s) => s.isRunning);
  const simSpeed = useSimulationStore((s) => s.speed);
  const simTick = useSimulationStore((s) => s.snapshot.tick);
  const spikeActive = useSimulationStore((s) => s.snapshot.chaos.spikeActive);
  const playSim = useSimulationStore((s) => s.play);
  const toggleGlobalSpike = useSimulationStore((s) => s.toggleGlobalSpike);

  const welcomeOpen = useOnboardingStore((s) => s.welcomeOpen);
  const tourActive = useOnboardingStore((s) => s.tourActive);
  const hintsDismissed = useOnboardingStore((s) => s.hintsDismissed);
  const hasTriedSpike = useOnboardingStore((s) => s.hasTriedSpike);
  const dismissHints = useOnboardingStore((s) => s.dismissHints);
  const markTriedSpike = useOnboardingStore((s) => s.markTriedSpike);
  const openWizard = useOnboardingStore((s) => s.openWizard);

  const enterRaceMode = useRaceStore((s) => s.enterRaceMode);
  const playRace = useRaceStore((s) => s.play);

  const setViewportSize = useWorkspaceStore((s) => s.setViewportSize);
  const setCamera = useWorkspaceStore((s) => s.setCamera);
  const panBy = useWorkspaceStore((s) => s.panBy);
  const zoomAtPoint = useWorkspaceStore((s) => s.zoomAtPoint);
  const zoomByFactor = useWorkspaceStore((s) => s.zoomByFactor);
  const resetZoom = useWorkspaceStore((s) => s.resetZoom);
  const fitToView = useWorkspaceStore((s) => s.fitToView);
  const toggleSnapToGrid = useWorkspaceStore((s) => s.toggleSnapToGrid);
  const setSelectedNodes = useWorkspaceStore((s) => s.setSelectedNodes);
  const toggleSelectNode = useWorkspaceStore((s) => s.toggleSelectNode);
  const setSelectedEdge = useWorkspaceStore((s) => s.setSelectedEdge);
  const clearSelection = useWorkspaceStore((s) => s.clearSelection);
  const previewMoveNodes = useWorkspaceStore((s) => s.previewMoveNodes);
  const commitDragTransaction = useWorkspaceStore((s) => s.commitDragTransaction);
  const connectNodes = useWorkspaceStore((s) => s.connectNodes);
  const addNodeAt = useWorkspaceStore((s) => s.addNodeAt);
  const quickAddConnectedNode = useWorkspaceStore((s) => s.quickAddConnectedNode);
  const importJsonString = useWorkspaceStore((s) => s.importJsonString);
  const resetToStarter = useWorkspaceStore((s) => s.resetToStarter);

  const t = TRANSLATIONS[locale];

  // Keep volatile visual state in refs for the 60fps RAF loop
  const visualStateRef = useRef({
    hoveredNodeId,
    hoveredEdgeId,
    hoveredPort,
    draftConnection,
    marqueeRect,
  });
  visualStateRef.current = {
    hoveredNodeId,
    hoveredEdgeId,
    hoveredPort,
    draftConnection,
    marqueeRect,
  };

  // Clear particles when simulation resets to tick 0
  useEffect(() => {
    if (simTick === 0) {
      particlesRef.current.reset();
    }
  }, [simTick]);

  // Close Quick-Add popover when selection changes
  useEffect(() => {
    setQuickAddOpen(false);
  }, [selectedNodeIds]);

  // Track container dimensions & initial fit-to-view
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) {
        setViewportSize(Math.floor(width), Math.floor(height));
        if (!didInitialFitRef.current) {
          didInitialFitRef.current = true;
          window.requestAnimationFrame(() => {
            useWorkspaceStore.getState().fitToView();
          });
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [setViewportSize]);

  // Shared single-frame render function
  const drawFrame = (animTimeSec: number, frameDtSec: number) => {
    const canvas = canvasRef.current;
    const ws = useWorkspaceStore.getState();
    const simStore = useSimulationStore.getState();
    const { width, height } = ws.viewportSize;
    if (!canvas || width <= 0 || height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const liveSnap = getLiveSimulationSnapshot();
    particlesRef.current.update(
      frameDtSec,
      ws.document.graph,
      liveSnap,
      simStore.isRunning,
      simStore.speed,
    );

    const selectedSet = new Set(ws.selectedNodeIds);
    const vs = visualStateRef.current;

    renderArchitectureCanvas(ctx, {
      graph: ws.document.graph,
      camera: ws.camera,
      width,
      height,
      theme: ws.theme,
      selectedNodeIds: selectedSet,
      selectedEdgeId: ws.selectedEdgeId,
      hoveredNodeId: vs.hoveredNodeId,
      hoveredEdgeId: vs.hoveredEdgeId,
      hoveredPort: vs.hoveredPort,
      draftConnection: vs.draftConnection,
      marqueeWorldRect: vs.marqueeRect,
      simSnapshot: liveSnap,
      particles: particlesRef.current,
      animTimeSec,
    });

    const mmCanvas = minimapRef.current;
    if (mmCanvas) {
      const mmW = Math.floor(MINIMAP_W * dpr);
      const mmH = Math.floor(MINIMAP_H * dpr);
      if (mmCanvas.width !== mmW || mmCanvas.height !== mmH) {
        mmCanvas.width = mmW;
        mmCanvas.height = mmH;
      }
      const mmCtx = mmCanvas.getContext('2d');
      if (mmCtx) {
        mmCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        minimapProjRef.current = renderMinimap(
          mmCtx,
          ws.document.graph,
          ws.camera,
          width,
          height,
          MINIMAP_W,
          MINIMAP_H,
          ws.theme,
          selectedSet,
        );
      }
    }
  };

  // Dedicated 60fps animation loop while simulation is running
  useEffect(() => {
    if (!isRunning) {
      drawFrame(performance.now() / 1000, 0);
      return;
    }

    let frameId = 0;
    let prev = performance.now();

    const loop = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0, (now - prev) / 1000));
      prev = now;
      drawFrame(now / 1000, dtSec);
      frameId = window.requestAnimationFrame(loop);
    };

    frameId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frameId);
  }, [isRunning, simSpeed]);

  // Also re-render immediately on editor/selection/step state changes when paused
  useEffect(() => {
    if (!isRunning) {
      drawFrame(performance.now() / 1000, 0);
    }
  }, [
    isRunning,
    simTick,
    document.graph,
    camera,
    viewportSize,
    theme,
    selectedNodeIds,
    selectedEdgeId,
    hoveredNodeId,
    hoveredEdgeId,
    hoveredPort,
    draftConnection,
    marqueeRect,
  ]);

  const getLocalPoint = (e: React.MouseEvent | React.WheelEvent | React.DragEvent): Point => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setQuickAddOpen(false);
    const pt = getLocalPoint(e);
    const zoomFactor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomAtPoint(pt, camera.zoom * zoomFactor);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setQuickAddOpen(false);
    const screenPt = getLocalPoint(e);
    const worldPt = screenToWorld(screenPt, camera);

    // Middle mouse or Alt + left click => pan
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      interactionRef.current = { kind: 'panning', lastScreen: screenPt };
      setIsPanningVisual(true);
      return;
    }

    if (e.button !== 0) return;

    // 1. Output port -> start edge connection
    const portHit = hitTestPort(worldPt, document.graph.nodes, 13 / camera.zoom);
    if (portHit && portHit.port === 'out') {
      interactionRef.current = { kind: 'connecting', sourceNodeId: portHit.nodeId };
      setDraftConnection({
        sourceNodeId: portHit.nodeId,
        cursorWorld: worldPt,
        snapTargetNodeId: null,
      });
      return;
    }

    // 2. Node hit -> select / drag
    const nodeHit = hitTestNode(worldPt, document.graph.nodes);
    if (nodeHit) {
      let activeSelection = selectedNodeIds;
      if (e.shiftKey) {
        toggleSelectNode(nodeHit.id);
        activeSelection = useWorkspaceStore.getState().selectedNodeIds;
      } else if (!selectedNodeIds.includes(nodeHit.id)) {
        setSelectedNodes([nodeHit.id]);
        activeSelection = [nodeHit.id];
      }

      const initialPositions = new Map<string, Point>();
      for (const n of document.graph.nodes) {
        if (activeSelection.includes(n.id)) {
          initialPositions.set(n.id, { ...n.position });
        }
      }

      interactionRef.current = {
        kind: 'dragging-nodes',
        startWorld: worldPt,
        beforeGraph: cloneGraph(document.graph),
        initialPositions,
        hasMoved: false,
      };
      return;
    }

    // 3. Edge hit
    const edgeHit = hitTestEdge(worldPt, document.graph, 10 / camera.zoom);
    if (edgeHit) {
      setSelectedEdge(edgeHit.id);
      return;
    }

    // 4. Empty space -> Marquee selection
    if (!e.shiftKey) {
      clearSelection();
    }
    interactionRef.current = { kind: 'marquee', startWorld: worldPt, currentWorld: worldPt };
    setMarqueeRect({ x: worldPt.x, y: worldPt.y, width: 0, height: 0 });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const screenPt = getLocalPoint(e);
    const worldPt = screenToWorld(screenPt, camera);
    const mode = interactionRef.current;

    if (mode.kind === 'panning') {
      panBy(screenPt.x - mode.lastScreen.x, screenPt.y - mode.lastScreen.y);
      mode.lastScreen = screenPt;
      return;
    }

    if (mode.kind === 'dragging-nodes') {
      const dx = worldPt.x - mode.startWorld.x;
      const dy = worldPt.y - mode.startWorld.y;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        mode.hasMoved = true;
      }
      const moves: Array<{ id: string; to: Point }> = [];
      mode.initialPositions.forEach((origin, id) => {
        moves.push({
          id,
          to: snapPointToGrid({ x: origin.x + dx, y: origin.y + dy }, snapToGrid),
        });
      });
      previewMoveNodes(moves);
      return;
    }

    if (mode.kind === 'connecting') {
      const portHit = hitTestPort(worldPt, document.graph.nodes, 20 / camera.zoom);
      let snapTarget: string | null = null;
      if (portHit && portHit.nodeId !== mode.sourceNodeId) {
        const targetNode = document.graph.nodes.find((n) => n.id === portHit.nodeId);
        if (targetNode && targetNode.kind !== 'traffic-source') {
          snapTarget = portHit.nodeId;
        }
      } else {
        const nodeHit = hitTestNode(worldPt, document.graph.nodes);
        if (nodeHit && nodeHit.id !== mode.sourceNodeId && nodeHit.kind !== 'traffic-source') {
          snapTarget = nodeHit.id;
        }
      }
      setDraftConnection({
        sourceNodeId: mode.sourceNodeId,
        cursorWorld: worldPt,
        snapTargetNodeId: snapTarget,
      });
      return;
    }

    if (mode.kind === 'marquee') {
      mode.currentWorld = worldPt;
      const rect = normalizeRect(mode.startWorld, worldPt);
      setMarqueeRect(rect);
      setSelectedNodes(getNodesInWorldRect(rect, document.graph.nodes));
      return;
    }

    const portHit = hitTestPort(worldPt, document.graph.nodes, 13 / camera.zoom);
    setHoveredPort(portHit);
    if (portHit) {
      setHoveredNodeId(portHit.nodeId);
      setHoveredEdgeId(null);
      return;
    }
    const nodeHit = hitTestNode(worldPt, document.graph.nodes);
    setHoveredNodeId(nodeHit ? nodeHit.id : null);
    if (nodeHit) {
      setHoveredEdgeId(null);
      return;
    }
    const edgeHit = hitTestEdge(worldPt, document.graph, 10 / camera.zoom);
    setHoveredEdgeId(edgeHit ? edgeHit.id : null);
  };

  const finishInteraction = () => {
    const mode = interactionRef.current;
    if (mode.kind === 'dragging-nodes' && mode.hasMoved) {
      commitDragTransaction(mode.beforeGraph, 'move-nodes');
    } else if (mode.kind === 'connecting' && draftConnection?.snapTargetNodeId) {
      connectNodes(mode.sourceNodeId, draftConnection.snapTargetNodeId);
    }

    interactionRef.current = { kind: 'idle' };
    setDraftConnection(null);
    setMarqueeRect(null);
    setIsPanningVisual(false);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      e.dataTransfer.dropEffect = 'copy';
      setIsFileDragOver(true);
    } else {
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const handleDragLeave = () => setIsFileDragOver(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsFileDragOver(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      file.text().then((text) => importJsonString(text));
      return;
    }

    const nodeKind = e.dataTransfer.getData('application/x-archpulse-node') as NodeKind;
    if (!nodeKind || !canvasRef.current) return;
    const screenPt = getLocalPoint(e);
    const worldPt = screenToWorld(screenPt, camera);
    addNodeAt(nodeKind, {
      x: worldPt.x - NODE_WIDTH / 2,
      y: worldPt.y - NODE_HEIGHT / 2,
    });
  };

  const panCameraToMinimapEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const proj = minimapProjRef.current;
    const el = minimapRef.current;
    if (!proj || !el) return;
    const rect = el.getBoundingClientRect();
    const worldTarget = minimapPointToWorld(
      { x: e.clientX - rect.left, y: e.clientY - rect.top },
      proj,
    );
    setCamera({
      ...camera,
      x: viewportSize.width / 2 - worldTarget.x * camera.zoom,
      y: viewportSize.height / 2 - worldTarget.y * camera.zoom,
    });
  };

  const cursorClass = isPanningVisual
    ? 'cursor-grabbing'
    : hoveredPort?.port === 'out' || draftConnection
      ? 'cursor-crosshair'
      : hoveredNodeId || hoveredEdgeId
        ? 'cursor-pointer'
        : 'cursor-default';

  const isDark = theme === 'dark';

  // Single selected node for Node-Side '+' Quick-Add & Auto-Wire
  const singleSelectedNode =
    selectedNodeIds.length === 1 && !isPanningVisual && !draftConnection && !marqueeRect
      ? document.graph.nodes.find((n) => n.id === selectedNodeIds[0]) ?? null
      : null;

  const quickAddAnchor = singleSelectedNode
    ? worldToScreen(getNodePorts(singleSelectedNode).output, camera)
    : null;

  const showQuickAddButton =
    quickAddAnchor !== null &&
    quickAddAnchor.x > 12 &&
    quickAddAnchor.x < viewportSize.width - 36 &&
    quickAddAnchor.y > 16 &&
    quickAddAnchor.y < viewportSize.height - 32;

  const quickAddRecommendedKinds = singleSelectedNode
    ? getRecommendedNextKinds(singleSelectedNode.kind)
    : [];

  // Contextual floating hint pill (subtle, reactive, dismissible)
  const showHintPill =
    !welcomeOpen && !tourActive && !hintsDismissed && document.graph.nodes.length > 0;

  let hintText = t.onboarding.hintIdle;
  let hintActionLabel: string | null = t.onboarding.hintIdleAction;
  let hintActionHandler: (() => void) | null = () => playSim();

  if (selectedNodeIds.length === 1) {
    hintText = t.onboarding.hintNodeSelected;
    hintActionLabel = null;
    hintActionHandler = null;
  } else if ((hasTriedSpike || spikeActive) && (isRunning || simTick > 0)) {
    hintText = t.onboarding.hintAfterSpike;
    hintActionLabel = t.onboarding.hintAfterSpikeAction;
    hintActionHandler = () => {
      enterRaceMode('ab-llm-cache');
      window.setTimeout(() => playRace(), 100);
    };
  } else if (isRunning || simTick > 0) {
    hintText = t.onboarding.hintRunningHealthy;
    hintActionLabel = t.onboarding.hintRunningHealthyAction;
    hintActionHandler = () => {
      if (!isRunning) playSim();
      if (!spikeActive) toggleGlobalSpike();
      markTriedSpike();
    };
  }

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-full overflow-hidden select-none"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${cursorClass}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={finishInteraction}
        onMouseLeave={finishInteraction}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Contextual Floating Action Hint Pill */}
      {showHintPill && (
        <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 max-w-[92%]">
          <div
            className={`pointer-events-auto flex items-center gap-2.5 rounded-full border px-3 py-1.5 shadow-lg backdrop-blur-md ${
              isDark
                ? 'border-white/[0.1] bg-[#131418]/92 text-neutral-300'
                : 'border-neutral-200 bg-white/95 text-neutral-700'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0" />
            <span className="text-[11.5px] font-medium whitespace-nowrap">{hintText}</span>
            {hintActionLabel && hintActionHandler && (
              <button
                type="button"
                onClick={hintActionHandler}
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                  isDark
                    ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                    : 'bg-neutral-900 text-white hover:bg-neutral-800'
                }`}
              >
                {hintActionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={dismissHints}
              aria-label="Dismiss hints"
              className={`rounded-full p-0.5 transition-colors ${
                isDark
                  ? 'text-neutral-500 hover:bg-white/[0.08] hover:text-neutral-200'
                  : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800'
              }`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )}

      {/* Node-Side '+' Quick-Add & Auto-Wire Button + Popover */}
      {singleSelectedNode && showQuickAddButton && quickAddAnchor && (
        <>
          <button
            type="button"
            aria-label={locale === 'ko' ? '다음 노드 바로 연결' : 'Quick-add next node'}
            title={locale === 'ko' ? '클릭해 다음 노드 자동 연결 (+)' : 'Click to quick-add & wire next node (+)'}
            onClick={(e) => {
              e.stopPropagation();
              setQuickAddOpen((v) => !v);
            }}
            style={{
              left: Math.round(quickAddAnchor.x + 10),
              top: Math.round(quickAddAnchor.y - 12),
            }}
            className={`absolute z-20 flex h-6 w-6 items-center justify-center rounded-full border shadow-md transition-transform hover:scale-110 ${
              quickAddOpen
                ? isDark
                  ? 'border-white bg-neutral-100 text-neutral-950'
                  : 'border-neutral-900 bg-neutral-900 text-white'
                : isDark
                  ? 'border-white/25 bg-[#1a1c24] text-neutral-100 hover:bg-neutral-100 hover:text-neutral-950'
                  : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-900 hover:text-white'
            }`}
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.25]" />
          </button>

          {quickAddOpen && (
            <div
              role="menu"
              aria-label={locale === 'ko' ? '다음 단계 추천 연결' : 'Quick-add next node'}
              style={{
                left: Math.min(
                  Math.max(12, Math.round(quickAddAnchor.x + 42)),
                  Math.max(12, viewportSize.width - 244),
                ),
                top: Math.min(
                  Math.max(12, Math.round(quickAddAnchor.y - 44)),
                  Math.max(12, viewportSize.height - 260),
                ),
              }}
              className={`absolute z-30 w-56 rounded-xl border p-1.5 shadow-2xl ${
                isDark
                  ? 'border-white/[0.12] bg-[#15171c] text-neutral-100'
                  : 'border-neutral-200 bg-white text-neutral-900'
              }`}
            >
              <div
                className={`px-2 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                  isDark ? 'text-neutral-500' : 'text-neutral-500'
                }`}
              >
                {locale === 'ko' ? '다음 노드 바로 연결' : 'Quick-Add & Wire'}
              </div>
              <div className="mt-0.5 space-y-0.5">
                {quickAddRecommendedKinds.map((kind) => {
                  const entry = getCatalogEntry(kind);
                  const dotColor = CATEGORY_COLORS[entry.category];
                  return (
                    <button
                      key={kind}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        quickAddConnectedNode(singleSelectedNode.id, kind);
                        setQuickAddOpen(false);
                      }}
                      className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
                        isDark ? 'hover:bg-white/[0.07]' : 'hover:bg-neutral-100'
                      }`}
                    >
                      <span
                        className="mt-1.5 h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-medium">
                            {entry.defaultLabel[locale]}
                          </span>
                          <span
                            className={`font-mono-num text-[9px] shrink-0 ${
                              isDark ? 'text-neutral-500' : 'text-neutral-600'
                            }`}
                          >
                            {entry.shortTag}
                          </span>
                        </div>
                        <p
                          className={`truncate text-[10px] ${
                            isDark ? 'text-neutral-500' : 'text-neutral-600'
                          }`}
                        >
                          {entry.description[locale]}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Empty canvas onboarding overlay with Quick-Start Buttons */}
      {document.graph.nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <div
            className={`pointer-events-auto rounded-2xl border px-7 py-6 text-center shadow-xl backdrop-blur-md max-w-lg ${
              isDark
                ? 'border-white/[0.1] bg-[#131418]/92 text-neutral-100'
                : 'border-neutral-200 bg-white/95 text-neutral-900'
            }`}
          >
            <p className="text-sm font-semibold">{t.canvas.emptyTitle}</p>
            <p className={`mt-1 text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
              {t.canvas.emptySubtitle}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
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
                <span>{locale === 'ko' ? '3단계 자동 조립 마법사' : '3-Step Auto Builder'}</span>
              </button>
              <button
                type="button"
                onClick={resetToStarter}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  isDark
                    ? 'border-white/[0.12] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                    : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
                }`}
              >
                <LayoutTemplate className="h-3.5 w-3.5" />
                <span>{t.onboarding.emptyLoadStarter}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  enterRaceMode('ab-llm-cache');
                  window.setTimeout(() => playRace(), 100);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  isDark
                    ? 'border-white/[0.12] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                    : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
                }`}
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
                <span>{t.onboarding.emptyLoadRace}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drag-and-drop JSON overlay */}
      {isFileDragOver && (
        <div className="pointer-events-none absolute inset-4 z-20 flex items-center justify-center rounded-xl border-2 border-dashed border-blue-500/70 bg-blue-500/10 backdrop-blur-[2px]">
          <span
            className={`rounded-lg border px-4 py-2 text-xs font-medium shadow-lg ${
              isDark
                ? 'border-white/[0.12] bg-[#15171c] text-neutral-100'
                : 'border-neutral-200 bg-white text-neutral-900'
            }`}
          >
            {t.canvas.dropJsonHint}
          </span>
        </div>
      )}

      {/* Bottom-left Zoom & Canvas HUD */}
      <div
        className={`absolute bottom-3 left-3 z-10 flex items-center gap-1 rounded-lg border px-2 py-1 shadow-lg backdrop-blur-md ${
          isDark
            ? 'border-white/[0.08] bg-[#131418]/92 text-neutral-300'
            : 'border-neutral-200 bg-white/95 text-neutral-700'
        }`}
      >
        <button
          type="button"
          onClick={() => zoomByFactor(1 / 1.18)}
          title={t.canvas.zoomOut}
          className={`rounded-md p-1 transition-colors ${
            isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-neutral-100'
          }`}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={resetZoom}
          title={t.canvas.resetZoom}
          className={`font-mono-num min-w-[42px] rounded-md px-1 py-0.5 text-center text-[11px] font-medium transition-colors ${
            isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-neutral-100'
          }`}
        >
          {Math.round(camera.zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => zoomByFactor(1.18)}
          title={t.canvas.zoomIn}
          className={`rounded-md p-1 transition-colors ${
            isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-neutral-100'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <div className={`mx-1 h-3.5 w-px ${isDark ? 'bg-white/[0.08]' : 'bg-neutral-200'}`} />
        <button
          type="button"
          onClick={fitToView}
          title={t.canvas.fitToView}
          className={`rounded-md p-1 transition-colors ${
            isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-neutral-100'
          }`}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={toggleSnapToGrid}
          title={t.canvas.gridSnap}
          className={`rounded-md p-1 transition-colors ${
            snapToGrid
              ? isDark
                ? 'bg-white/[0.1] text-white'
                : 'bg-neutral-200 text-neutral-900'
              : isDark
                ? 'text-neutral-500 hover:bg-white/[0.08]'
                : 'text-neutral-400 hover:bg-neutral-100'
          }`}
        >
          <Grid3X3 className="h-3.5 w-3.5" />
        </button>
        <div className={`mx-1 h-3.5 w-px ${isDark ? 'bg-white/[0.08]' : 'bg-neutral-200'}`} />
        <span className="font-mono-num px-1 text-[10.5px] text-neutral-500">
          {document.graph.nodes.length} {t.canvas.nodesCount} · {document.graph.edges.length}{' '}
          {t.canvas.edgesCount}
        </span>
      </div>

      {/* Bottom-right Interactive Minimap */}
      <div
        className={`absolute bottom-3 right-3 z-10 overflow-hidden rounded-lg border shadow-xl ${
          isDark ? 'border-white/[0.08] bg-[#111216]/95' : 'border-neutral-200 bg-white/95'
        }`}
        style={{ width: MINIMAP_W, height: MINIMAP_H }}
      >
        <canvas
          ref={minimapRef}
          className="block w-full h-full cursor-crosshair"
          onMouseDown={(e) => {
            minimapDraggingRef.current = true;
            panCameraToMinimapEvent(e);
          }}
          onMouseMove={(e) => {
            if (minimapDraggingRef.current) panCameraToMinimapEvent(e);
          }}
          onMouseUp={() => {
            minimapDraggingRef.current = false;
          }}
          onMouseLeave={() => {
            minimapDraggingRef.current = false;
          }}
        />
      </div>
    </div>
  );
};
