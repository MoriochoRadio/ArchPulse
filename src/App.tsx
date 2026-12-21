import React, { useEffect } from 'react';
import { ArchitectureCanvas } from './features/canvas/ArchitectureCanvas';
import { InspectorPanel } from './features/inspector/InspectorPanel';
import { NodePalette } from './features/palette/NodePalette';
import { TelemetryDock } from './features/telemetry/TelemetryDock';
import { StudioToolbar } from './features/toolbar/StudioToolbar';
import { useSimulationStore } from './store/simulationStore';
import { useWorkspaceStore } from './store/workspaceStore';

export const App: React.FC = () => {
  const theme = useWorkspaceStore((s) => s.theme);
  const toast = useWorkspaceStore((s) => s.toast);
  const clearToast = useWorkspaceStore((s) => s.clearToast);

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
      const ctrl = e.ctrlKey || e.metaKey;

      if (e.code === 'Space' && !ctrl) {
        e.preventDefault();
        sim.togglePlay();
        return;
      }
      if (!ctrl && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        sim.reset();
        return;
      }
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

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden">
      <StudioToolbar />
      <main className="relative flex flex-1 min-h-0 overflow-hidden">
        <NodePalette />
        <div className="flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden">
          <ArchitectureCanvas />
          <TelemetryDock />
        </div>
        <InspectorPanel />

        {toast && (
          <div className="pointer-events-auto fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
            <button
              type="button"
              onClick={clearToast}
              className={`rounded-xl border px-4 py-2 text-xs font-medium shadow-2xl backdrop-blur-md transition-all ${
                toast.type === 'error'
                  ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
                  : toast.type === 'success'
                    ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                    : 'border-cyan-500/40 bg-slate-900/90 text-cyan-200'
              }`}
            >
              {toast.message}
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
