import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { renderArchitectureCanvas } from '../../canvas/GraphRenderer';
import { PacketParticleSystem } from '../../canvas/PacketRenderer';
import {
  computeFitToViewCamera,
  zoomAtScreenPoint,
  type CameraState,
} from '../../canvas/viewport';
import type { ArchDocument, CostReport, LintReport, SimulationSnapshot } from '../../core';
import { getLiveRaceSnapshot, useRaceStore } from '../../store/raceStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

interface RaceCanvasPaneProps {
  variant: 'A' | 'B';
  doc: ArchDocument;
  snapshot: SimulationSnapshot;
  cost: CostReport;
  lint: LintReport;
  accentColor: string;
  headerTitle: string;
  badgeText: string;
}

function formatUsdCompact(n: number): string {
  if (n >= 100000) return `$${(n / 1000).toFixed(0)}k`;
  if (n >= 10000) return `$${(n / 1000).toFixed(1)}k`;
  return `$${Math.round(n).toLocaleString()}`;
}

export const RaceCanvasPane: React.FC<RaceCanvasPaneProps> = ({
  variant,
  doc,
  snapshot,
  cost,
  lint,
  accentColor,
  headerTitle,
  badgeText,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<PacketParticleSystem>(new PacketParticleSystem());
  const panRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const [size, setSize] = useState({ width: 600, height: 380 });
  const [camera, setCamera] = useState<CameraState>({ x: 24, y: 24, zoom: 0.55 });
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const sizeRef = useRef(size);
  sizeRef.current = size;

  const docRef = useRef(doc);
  docRef.current = doc;

  const isRunning = useRaceStore((s) => s.isRunning);
  const speed = useRaceStore((s) => s.speed);
  const raceTick = useRaceStore((s) => s.snapshot.tick);
  const theme = useWorkspaceStore((s) => s.theme);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const fitView = (w: number, h: number) => {
    if (w <= 0 || h <= 0) return;
    setCamera(computeFitToViewCamera(docRef.current.graph.nodes, w, h, 36));
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.floor(entry.contentRect.width);
      const h = Math.floor(entry.contentRect.height);
      if (w > 0 && h > 0) {
        setSize({ width: w, height: h });
        fitView(w, h);
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Re-fit when graph changes
  useEffect(() => {
    fitView(sizeRef.current.width, sizeRef.current.height);
  }, [doc.id, doc.graph.nodes.length]);

  useEffect(() => {
    if (raceTick === 0) {
      particlesRef.current.reset();
    }
  }, [raceTick]);

  const drawFrame = useCallback(
    (animSec: number, dtSec: number) => {
      const canvas = canvasRef.current;
      const { width, height } = sizeRef.current;
      if (!canvas || width <= 0 || height <= 0) return;

      const dpr = window.devicePixelRatio || 1;
      const tw = Math.floor(width * dpr);
      const th = Math.floor(height * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const liveRace = getLiveRaceSnapshot();
      const liveSnap = variant === 'A' ? liveRace.snapshotA : liveRace.snapshotB;
      const st = useRaceStore.getState();

      particlesRef.current.update(
        dtSec,
        docRef.current.graph,
        liveSnap,
        st.isRunning,
        st.speed,
      );

      renderArchitectureCanvas(ctx, {
        graph: docRef.current.graph,
        camera: cameraRef.current,
        width,
        height,
        theme: themeRef.current,
        selectedNodeIds: new Set(),
        selectedEdgeId: null,
        hoveredNodeId: null,
        hoveredEdgeId: null,
        hoveredPort: null,
        draftConnection: null,
        marqueeWorldRect: null,
        simSnapshot: liveSnap,
        particles: particlesRef.current,
        animTimeSec: animSec,
      });
    },
    [variant],
  );

  useEffect(() => {
    if (!isRunning) {
      drawFrame(performance.now() / 1000, 0);
      return;
    }
    let rafId = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
      prev = now;
      drawFrame(now / 1000, dt);
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isRunning, speed, drawFrame]);

  useEffect(() => {
    if (!isRunning) {
      drawFrame(performance.now() / 1000, 0);
    }
  }, [isRunning, raceTick, camera, size, theme, doc, drawFrame]);

  const isDark = theme === 'dark';
  const okPct = snapshot.tick > 0 ? Math.max(0, (1 - snapshot.summary.errorRate) * 100) : 100;

  return (
    <div className="flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden">
      {/* Variant Subheader */}
      <div
        className={`flex h-9 shrink-0 items-center justify-between gap-2 border-b px-3 ${
          isDark
            ? 'border-white/[0.08] bg-[#111216] text-neutral-100'
            : 'border-neutral-200 bg-neutral-50 text-neutral-900'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="font-mono-num rounded px-1.5 py-0.5 text-[10px] font-bold shrink-0"
            style={{
              backgroundColor: `${accentColor}20`,
              color: accentColor,
              border: `1px solid ${accentColor}48`,
            }}
          >
            {badgeText}
          </span>
          <span className="truncate text-xs font-medium">{headerTitle}</span>
        </div>

        <div className="font-mono-num flex items-center gap-2.5 text-[11px] shrink-0 whitespace-nowrap">
          <span
            className={`font-semibold ${
              okPct >= 95
                ? isDark
                  ? 'text-emerald-400'
                  : 'text-emerald-700'
                : okPct >= 80
                  ? isDark
                    ? 'text-amber-400'
                    : 'text-amber-700'
                  : isDark
                    ? 'text-rose-400'
                    : 'text-rose-600'
            }`}
          >
            OK {okPct.toFixed(1)}%
          </span>
          <span className="text-neutral-500">
            P99{' '}
            <strong className={isDark ? 'text-neutral-100' : 'text-neutral-900'}>
              {Math.round(snapshot.summary.p99Ms)}ms
            </strong>
          </span>
          <span className={`font-semibold ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
            {formatUsdCompact(cost.totalMonthlyUsd)}/mo
          </span>
          <span className={isDark ? 'text-neutral-300' : 'text-neutral-700'}>
            Lint {lint.score}
          </span>
          <button
            type="button"
            onClick={() => fitView(size.width, size.height)}
            title="Fit View"
            className={`rounded p-1 transition-colors ${
              isDark
                ? 'text-neutral-400 hover:bg-white/[0.08] hover:text-neutral-100'
                : 'text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900'
            }`}
          >
            <Maximize2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* 60fps Canvas */}
      <div ref={containerRef} className="relative flex-1 min-h-0 overflow-hidden select-none">
        <canvas
          ref={canvasRef}
          className="block w-full h-full cursor-grab active:cursor-grabbing"
          onWheel={(e) => {
            e.preventDefault();
            const rect = canvasRef.current!.getBoundingClientRect();
            const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
            const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
            setCamera((prev) => zoomAtScreenPoint(prev, pt, prev.zoom * factor));
          }}
          onMouseDown={(e) => {
            panRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          }}
          onMouseMove={(e) => {
            if (!panRef.current.active) return;
            const dx = e.clientX - panRef.current.lastX;
            const dy = e.clientY - panRef.current.lastY;
            panRef.current.lastX = e.clientX;
            panRef.current.lastY = e.clientY;
            setCamera((prev) => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
          }}
          onMouseUp={() => {
            panRef.current.active = false;
          }}
          onMouseLeave={() => {
            panRef.current.active = false;
          }}
        />
      </div>
    </div>
  );
};
