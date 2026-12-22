import React, { useState } from 'react';
import {
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  ChevronDown,
  ChevronRight,
  Copy,
  Droplets,
  Flame,
  HeartPulse,
  Layers,
  Minus,
  Plus,
  ShieldAlert,
  Skull,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  getCatalogEntry,
  type ArchEdge,
  type ArchNode,
  type EdgeMode,
  type NodeConfig,
  type TrafficPattern,
} from '../../core';
import { TRANSLATIONS } from '../../i18n/translations';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

interface NumberFieldProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  isDark: boolean;
  onChange: (val: number) => void;
}

const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  min = 0,
  max,
  step = 1,
  isDark,
  onChange,
}) => (
  <label className="block space-y-1">
    <span className={`block text-[11px] font-medium ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
      {label}
    </span>
    <input
      type="number"
      value={Number.isFinite(value) ? value : 0}
      min={min}
      max={max}
      step={step}
      onChange={(e) => {
        const parsed = parseFloat(e.target.value);
        if (!Number.isNaN(parsed)) {
          const clamped =
            max !== undefined ? Math.min(max, Math.max(min, parsed)) : Math.max(min, parsed);
          onChange(clamped);
        }
      }}
      className={`font-mono-num w-full rounded-md border px-2.5 py-1.5 text-xs focus:outline-none transition-colors ${
        isDark
          ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-100 focus:border-blue-500/60'
          : 'border-neutral-200 bg-neutral-50 text-neutral-900 focus:border-blue-500'
      }`}
    />
  </label>
);

interface InspectorPanelProps {
  embedded?: boolean;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({ embedded = false }) => {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const document = useWorkspaceStore((s) => s.document);
  const selectedNodeIds = useWorkspaceStore((s) => s.selectedNodeIds);
  const selectedEdgeId = useWorkspaceStore((s) => s.selectedEdgeId);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);

  const dispatchCommand = useWorkspaceStore((s) => s.dispatchCommand);
  const updateDocumentMeta = useWorkspaceStore((s) => s.updateDocumentMeta);
  const deleteSelection = useWorkspaceStore((s) => s.deleteSelection);
  const duplicateSelection = useWorkspaceStore((s) => s.duplicateSelection);
  const alignSelectedNodes = useWorkspaceStore((s) => s.alignSelectedNodes);

  const simSnapshot = useSimulationStore((s) => s.snapshot);
  const toggleKillNode = useSimulationStore((s) => s.toggleKillNode);
  const setNodeLatencyInjection = useSimulationStore((s) => s.setNodeLatencyInjection);
  const flushCacheNode = useSimulationStore((s) => s.flushCacheNode);
  const setGlobalTrafficMultiplier = useSimulationStore((s) => s.setGlobalTrafficMultiplier);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const selectedNode: ArchNode | undefined =
    selectedNodeIds.length === 1
      ? document.graph.nodes.find((n) => n.id === selectedNodeIds[0])
      : undefined;

  const selectedEdge: ArchEdge | undefined = selectedEdgeId
    ? document.graph.edges.find((e) => e.id === selectedEdgeId)
    : undefined;

  const updateNodeConfig = (node: ArchNode, patch: Partial<NodeConfig>) => {
    dispatchCommand({ type: 'update-node', id: node.id, patch: { config: patch } });
  };

  const panelClass = embedded
    ? 'flex flex-1 min-h-0 flex-col'
    : `flex h-full w-72 shrink-0 flex-col border-l ${
        isDark
          ? 'border-white/[0.08] bg-[#131418] text-neutral-100'
          : 'border-neutral-200 bg-white text-neutral-900'
      }`;

  const inputClass = `w-full rounded-md border px-2.5 py-1.5 text-xs focus:outline-none transition-colors ${
    isDark
      ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-100 focus:border-blue-500/60'
      : 'border-neutral-200 bg-neutral-50 text-neutral-900 focus:border-blue-500'
  }`;

  const sectionBorder = isDark ? 'border-white/[0.08]' : 'border-neutral-200';
  const mutedLabel = isDark ? 'text-neutral-400' : 'text-neutral-600';

  // Case 1: Single Node Inspector
  if (selectedNode) {
    const entry = getCatalogEntry(selectedNode.kind);
    const cfg = selectedNode.config;
    const isCacheNode = cfg.cacheHitRate !== undefined;
    const isResilienceNode =
      selectedNode.kind === 'api-gateway' ||
      selectedNode.kind === 'api-server' ||
      selectedNode.kind === 'agent-orchestrator' ||
      selectedNode.kind === 'worker-service';

    return (
      <aside className={panelClass}>
        <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${sectionBorder}`}>
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.accentColor }}
            />
            <span className="truncate text-xs font-semibold">{entry.defaultLabel[locale]}</span>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={duplicateSelection}
              title={t.inspector.duplicateSelected}
              className={`rounded-md p-1.5 transition-colors ${
                isDark
                  ? 'text-neutral-400 hover:bg-white/[0.08] hover:text-neutral-100'
                  : 'text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={deleteSelection}
              title={t.inspector.deleteSelected}
              className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/15 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {/* Identity */}
          <div className="space-y-2">
            <label className="block space-y-1">
              <span className={`block text-[11px] font-medium ${mutedLabel}`}>
                {t.inspector.label}
              </span>
              <input
                type="text"
                value={selectedNode.label}
                onChange={(e) =>
                  dispatchCommand({
                    type: 'update-node',
                    id: selectedNode.id,
                    patch: { label: e.target.value },
                  })
                }
                className={inputClass}
              />
            </label>
            <p className={`text-[11px] leading-relaxed ${isDark ? 'text-neutral-500' : 'text-neutral-500'}`}>
              {entry.description[locale]}
            </p>
          </div>

          {/* Live Node Telemetry Card (visible when simulation has stepped) */}
          {simSnapshot.tick > 0 &&
            simSnapshot.nodeStats[selectedNode.id] &&
            (() => {
              const st = simSnapshot.nodeStats[selectedNode.id]!;
              const tileCls = isDark
                ? 'flex justify-between rounded-md bg-white/[0.03] px-2 py-1 text-neutral-100'
                : 'flex justify-between rounded-md border border-neutral-200 bg-white px-2 py-1 text-neutral-900';
              const labelCls = isDark ? 'text-neutral-500' : 'text-neutral-500';
              return (
                <div
                  className={`rounded-lg border p-2.5 space-y-2 ${
                    isDark
                      ? 'border-white/[0.08] bg-[#0e0f13]'
                      : 'border-neutral-200 bg-neutral-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                      {t.inspector.liveMetricsSection}
                    </span>
                    <span
                      className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        st.killed
                          ? isDark
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-rose-100 text-rose-700'
                          : st.circuitBreakerState !== 'CLOSED'
                            ? isDark
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-amber-100 text-amber-800'
                            : isDark
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {st.killed ? 'OFFLINE' : `CB: ${st.circuitBreakerState}`}
                    </span>
                  </div>
                  <div className="font-mono-num grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className={tileCls}>
                      <span className={labelCls}>RPS</span>
                      <span className="font-semibold">{st.incomingRps.toFixed(1)}</span>
                    </div>
                    <div className={tileCls}>
                      <span className={labelCls}>Load</span>
                      <span
                        className={`font-semibold ${
                          st.utilization >= 0.9
                            ? isDark
                              ? 'text-rose-400'
                              : 'text-rose-600'
                            : st.utilization >= 0.7
                              ? isDark
                                ? 'text-amber-400'
                                : 'text-amber-700'
                              : isDark
                                ? 'text-emerald-400'
                                : 'text-emerald-700'
                        }`}
                      >
                        {Math.round(st.utilization * 100)}%
                      </span>
                    </div>
                    <div className={tileCls}>
                      <span className={labelCls}>Lat</span>
                      <span className="font-semibold">{Math.round(st.effectiveLatencyMs)}ms</span>
                    </div>
                    <div className={tileCls}>
                      <span className={labelCls}>Err</span>
                      <span
                        className={`font-semibold ${
                          st.errorRate >= 0.05
                            ? isDark
                              ? 'text-rose-400'
                              : 'text-rose-600'
                            : isDark
                              ? 'text-neutral-100'
                              : 'text-neutral-900'
                        }`}
                      >
                        {(st.errorRate * 100).toFixed(1)}%
                      </span>
                    </div>
                    {st.maxQueueSize > 0 && (
                      <div className={tileCls}>
                        <span className={labelCls}>Queue</span>
                        <span className="font-semibold">
                          {Math.round(st.queueDepth)}/{st.maxQueueSize}
                        </span>
                      </div>
                    )}
                    {st.estimatedTokensPerSec > 0 && (
                      <div className={tileCls}>
                        <span className={isDark ? 'text-violet-300' : 'text-violet-700'}>
                          Tok/s
                        </span>
                        <span
                          className={`font-semibold ${
                            isDark ? 'text-violet-300' : 'text-violet-700'
                          }`}
                        >
                          {st.estimatedTokensPerSec.toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

          {/* Quick Scale: Tactile Instances Stepper (non-traffic nodes) */}
          {selectedNode.kind !== 'traffic-source' && (
            <div className={`space-y-2 border-t pt-3.5 ${sectionBorder}`}>
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-medium ${mutedLabel}`}>
                  {t.inspector.instances}
                </span>
                <span className="font-mono-num text-[10.5px] text-neutral-500">
                  {Math.round(cfg.instances * cfg.capacityPerInstanceRps).toLocaleString()} RPS max
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease instances"
                  disabled={cfg.instances <= 1}
                  onClick={() =>
                    updateNodeConfig(selectedNode, {
                      instances: Math.max(1, cfg.instances - 1),
                    })
                  }
                  className={`flex h-8 w-8 items-center justify-center rounded-md border disabled:opacity-35 transition-colors ${
                    isDark
                      ? 'border-white/[0.1] bg-[#0e0f13] text-neutral-200 hover:bg-white/[0.06]'
                      : 'border-neutral-300 bg-neutral-50 text-neutral-800 hover:bg-neutral-100'
                  }`}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <div
                  className={`font-mono-num flex h-8 flex-1 items-center justify-center rounded-md border text-xs font-semibold ${
                    isDark
                      ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-100'
                      : 'border-neutral-200 bg-white text-neutral-900'
                  }`}
                >
                  ×{cfg.instances}
                </div>
                <button
                  type="button"
                  aria-label="Increase instances"
                  disabled={cfg.instances >= 64}
                  onClick={() =>
                    updateNodeConfig(selectedNode, {
                      instances: Math.min(64, cfg.instances + 1),
                    })
                  }
                  className={`flex h-8 w-8 items-center justify-center rounded-md border disabled:opacity-35 transition-colors ${
                    isDark
                      ? 'border-white/[0.1] bg-[#0e0f13] text-neutral-200 hover:bg-white/[0.06]'
                      : 'border-neutral-300 bg-neutral-50 text-neutral-800 hover:bg-neutral-100'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Chaos Engineering Panel (FR-306) */}
          {(() => {
            const nc = simSnapshot.chaos.nodeChaos[selectedNode.id];
            const isKilled = nc?.killed ?? false;
            const addedLat = nc?.addedLatencyMs ?? 0;

            return (
              <div className={`space-y-2.5 border-t pt-3.5 ${sectionBorder}`}>
                <h3
                  className={`flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider ${
                    isDark ? 'text-neutral-400' : 'text-neutral-500'
                  }`}
                >
                  <Flame className="h-3 w-3 text-rose-500" />
                  {t.inspector.chaosSection}
                </h3>

                <button
                  type="button"
                  onClick={() => toggleKillNode(selectedNode.id)}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isKilled
                      ? isDark
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : isDark
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                        : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                  }`}
                >
                  {isKilled ? (
                    <HeartPulse className="h-3.5 w-3.5" />
                  ) : (
                    <Skull className="h-3.5 w-3.5" />
                  )}
                  <span>{isKilled ? t.inspector.reviveNode : t.inspector.killNode}</span>
                </button>

                {selectedNode.kind !== 'traffic-source' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={mutedLabel}>{t.inspector.injectLatency}</span>
                      <span
                        className={`font-mono-num font-semibold ${
                          addedLat > 0
                            ? isDark
                              ? 'text-amber-400'
                              : 'text-amber-700'
                            : 'text-neutral-500'
                        }`}
                      >
                        +{addedLat}ms
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[0, 250, 800, 2000].map((ms) => (
                        <button
                          key={ms}
                          type="button"
                          onClick={() => setNodeLatencyInjection(selectedNode.id, ms)}
                          className={`font-mono-num rounded-md border py-1 text-[10px] font-medium transition-colors ${
                            addedLat === ms
                              ? isDark
                                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                                : 'border-amber-400 bg-amber-50 text-amber-900'
                              : isDark
                                ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-400 hover:bg-white/[0.05]'
                                : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                          }`}
                        >
                          {ms === 0 ? '0ms' : `+${ms}`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {isCacheNode && (
                  <button
                    type="button"
                    onClick={() => flushCacheNode(selectedNode.id)}
                    className={`flex w-full items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      isDark
                        ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                        : 'border-neutral-300 bg-neutral-50 text-neutral-800 hover:bg-neutral-100'
                    }`}
                  >
                    <Droplets className="h-3.5 w-3.5 text-blue-500" />
                    <span>{t.inspector.flushCache}</span>
                  </button>
                )}
              </div>
            );
          })()}

          {/* Traffic Source primary config */}
          {selectedNode.kind === 'traffic-source' && (
            <div className={`space-y-3 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                {t.inspector.trafficSection}
              </h3>
              <NumberField
                label={t.inspector.trafficRps}
                value={cfg.trafficRps ?? 120}
                min={1}
                max={100000}
                step={10}
                isDark={isDark}
                onChange={(val) => updateNodeConfig(selectedNode, { trafficRps: val })}
              />
              <label className="block space-y-1">
                <span className={`block text-[11px] font-medium ${mutedLabel}`}>
                  {t.inspector.trafficPattern}
                </span>
                <select
                  value={cfg.trafficPattern ?? 'constant'}
                  onChange={(e) =>
                    updateNodeConfig(selectedNode, {
                      trafficPattern: e.target.value as TrafficPattern,
                    })
                  }
                  className={inputClass}
                >
                  <option value="constant">Constant</option>
                  <option value="ramp">Ramp (Gradual Scale)</option>
                  <option value="spike">Spike (Burst x4.5)</option>
                  <option value="wave">Wave (Diurnal)</option>
                </select>
              </label>
            </div>
          )}

          {/* Cache settings */}
          {isCacheNode && (
            <div className={`space-y-2.5 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                {t.inspector.cacheSection}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label={t.inspector.cacheHitRatePct}
                  value={Math.round((cfg.cacheHitRate ?? 0.5) * 100)}
                  min={0}
                  max={99}
                  isDark={isDark}
                  onChange={(val) => updateNodeConfig(selectedNode, { cacheHitRate: val / 100 })}
                />
                <NumberField
                  label={t.inspector.cacheWarmupSec}
                  value={cfg.cacheWarmupSec ?? 15}
                  min={1}
                  max={300}
                  isDark={isDark}
                  onChange={(val) => updateNodeConfig(selectedNode, { cacheWarmupSec: val })}
                />
              </div>
            </div>
          )}

          {/* LLM Gateway settings */}
          {selectedNode.kind === 'llm-gateway' && cfg.llm && (
            <div className={`space-y-2.5 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                <Sparkles className="h-3 w-3 text-violet-500" />
                {t.inspector.llmSection}
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label={t.inspector.ttftMs}
                  value={cfg.llm.ttftMs}
                  min={10}
                  max={10000}
                  step={10}
                  isDark={isDark}
                  onChange={(val) =>
                    updateNodeConfig(selectedNode, { llm: { ...cfg.llm!, ttftMs: val } })
                  }
                />
                <NumberField
                  label={t.inspector.tpotMs}
                  value={cfg.llm.tpotMs}
                  min={1}
                  max={500}
                  isDark={isDark}
                  onChange={(val) =>
                    updateNodeConfig(selectedNode, { llm: { ...cfg.llm!, tpotMs: val } })
                  }
                />
                <NumberField
                  label={t.inspector.avgInputTokens}
                  value={cfg.llm.avgInputTokens}
                  min={10}
                  max={1000000}
                  step={100}
                  isDark={isDark}
                  onChange={(val) =>
                    updateNodeConfig(selectedNode, { llm: { ...cfg.llm!, avgInputTokens: val } })
                  }
                />
                <NumberField
                  label={t.inspector.avgOutputTokens}
                  value={cfg.llm.avgOutputTokens}
                  min={10}
                  max={100000}
                  step={50}
                  isDark={isDark}
                  onChange={(val) =>
                    updateNodeConfig(selectedNode, { llm: { ...cfg.llm!, avgOutputTokens: val } })
                  }
                />
                <NumberField
                  label={t.inspector.rpmLimit}
                  value={cfg.llm.rpmLimit}
                  min={1}
                  max={1000000}
                  step={100}
                  isDark={isDark}
                  onChange={(val) =>
                    updateNodeConfig(selectedNode, { llm: { ...cfg.llm!, rpmLimit: val } })
                  }
                />
                <NumberField
                  label={t.inspector.tpmLimit}
                  value={cfg.llm.tpmLimit}
                  min={1000}
                  max={500000000}
                  step={100000}
                  isDark={isDark}
                  onChange={(val) =>
                    updateNodeConfig(selectedNode, { llm: { ...cfg.llm!, tpmLimit: val } })
                  }
                />
                <NumberField
                  label={t.inspector.inputCostPer1M}
                  value={cfg.llm.inputCostPer1M}
                  min={0}
                  max={200}
                  step={0.05}
                  isDark={isDark}
                  onChange={(val) =>
                    updateNodeConfig(selectedNode, { llm: { ...cfg.llm!, inputCostPer1M: val } })
                  }
                />
                <NumberField
                  label={t.inspector.outputCostPer1M}
                  value={cfg.llm.outputCostPer1M}
                  min={0}
                  max={500}
                  step={0.1}
                  isDark={isDark}
                  onChange={(val) =>
                    updateNodeConfig(selectedNode, { llm: { ...cfg.llm!, outputCostPer1M: val } })
                  }
                />
              </div>
            </div>
          )}

          {/* Agent Orchestrator */}
          {selectedNode.kind === 'agent-orchestrator' && (
            <div className={`space-y-2.5 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                <Sparkles className="h-3 w-3 text-violet-500" />
                {t.inspector.agentSection}
              </h3>
              <NumberField
                label={t.inspector.agentStepMultiplier}
                value={cfg.agentStepMultiplier ?? 3}
                min={1}
                max={12}
                step={0.5}
                isDark={isDark}
                onChange={(val) => updateNodeConfig(selectedNode, { agentStepMultiplier: val })}
              />
            </div>
          )}

          {/* Resilience / Circuit Breaker */}
          {isResilienceNode && (
            <div className={`space-y-2.5 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                <ShieldAlert className="h-3 w-3 text-amber-500" />
                {t.inspector.resilienceSection}
              </h3>
              <NumberField
                label={t.inspector.maxRetries}
                value={cfg.maxRetries ?? 0}
                min={0}
                max={5}
                isDark={isDark}
                onChange={(val) => updateNodeConfig(selectedNode, { maxRetries: Math.round(val) })}
              />
              {cfg.circuitBreaker && (
                <>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cfg.circuitBreaker.enabled}
                      onChange={(e) =>
                        updateNodeConfig(selectedNode, {
                          circuitBreaker: { ...cfg.circuitBreaker!, enabled: e.target.checked },
                        })
                      }
                      className="rounded border-neutral-500 accent-emerald-500"
                    />
                    <span>{t.inspector.circuitBreaker}</span>
                  </label>
                  {cfg.circuitBreaker.enabled && (
                    <div className="grid grid-cols-2 gap-2">
                      <NumberField
                        label={t.inspector.cbErrorThresholdPct}
                        value={Math.round(cfg.circuitBreaker.errorRateThreshold * 100)}
                        min={5}
                        max={95}
                        isDark={isDark}
                        onChange={(val) =>
                          updateNodeConfig(selectedNode, {
                            circuitBreaker: {
                              ...cfg.circuitBreaker!,
                              errorRateThreshold: val / 100,
                            },
                          })
                        }
                      />
                      <NumberField
                        label={t.inspector.cbOpenDurationMs}
                        value={cfg.circuitBreaker.openDurationMs}
                        min={500}
                        max={60000}
                        step={500}
                        isDark={isDark}
                        onChange={(val) =>
                          updateNodeConfig(selectedNode, {
                            circuitBreaker: {
                              ...cfg.circuitBreaker!,
                              openDurationMs: Math.round(val),
                            },
                          })
                        }
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Progressive Disclosure: Collapsible Advanced Specs & Notes */}
          {selectedNode.kind !== 'traffic-source' && (
            <div className={`border-t pt-3 ${sectionBorder}`}>
              <button
                type="button"
                onClick={() => setAdvancedOpen((v) => !v)}
                className={`flex w-full items-center justify-between rounded-md py-1 text-left transition-colors ${
                  isDark
                    ? 'text-neutral-400 hover:text-neutral-200'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                <span className="flex items-center gap-1.5 text-[11px] font-semibold">
                  {advancedOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                  <span>{locale === 'ko' ? '세부 파라미터' : 'Advanced Specs'}</span>
                </span>
                <span className="font-mono-num text-[10px] text-neutral-500">
                  {cfg.baseLatencyMs}ms · ${cfg.monthlyCostPerInstanceUsd}
                </span>
              </button>

              {advancedOpen && (
                <div className="mt-2.5 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <NumberField
                      label={t.inspector.capacityRps}
                      value={cfg.capacityPerInstanceRps}
                      min={1}
                      max={100000}
                      step={10}
                      isDark={isDark}
                      onChange={(val) =>
                        updateNodeConfig(selectedNode, { capacityPerInstanceRps: val })
                      }
                    />
                    <NumberField
                      label={t.inspector.baseLatencyMs}
                      value={cfg.baseLatencyMs}
                      min={0}
                      max={30000}
                      isDark={isDark}
                      onChange={(val) => updateNodeConfig(selectedNode, { baseLatencyMs: val })}
                    />
                    <NumberField
                      label={t.inspector.maxQueueSize}
                      value={cfg.maxQueueSize}
                      min={0}
                      max={100000}
                      step={10}
                      isDark={isDark}
                      onChange={(val) =>
                        updateNodeConfig(selectedNode, { maxQueueSize: Math.round(val) })
                      }
                    />
                    <NumberField
                      label={t.inspector.timeoutMs}
                      value={cfg.timeoutMs}
                      min={0}
                      max={60000}
                      step={100}
                      isDark={isDark}
                      onChange={(val) =>
                        updateNodeConfig(selectedNode, { timeoutMs: Math.round(val) })
                      }
                    />
                    <NumberField
                      label={t.inspector.baseErrorRatePct}
                      value={Number((cfg.baseErrorRate * 100).toFixed(2))}
                      min={0}
                      max={100}
                      step={0.1}
                      isDark={isDark}
                      onChange={(val) =>
                        updateNodeConfig(selectedNode, { baseErrorRate: val / 100 })
                      }
                    />
                    <NumberField
                      label={t.inspector.monthlyCostUsd}
                      value={cfg.monthlyCostPerInstanceUsd}
                      min={0}
                      max={50000}
                      step={5}
                      isDark={isDark}
                      onChange={(val) =>
                        updateNodeConfig(selectedNode, { monthlyCostPerInstanceUsd: val })
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Notes */}
          <div className={`space-y-1.5 border-t pt-3 ${sectionBorder}`}>
            <span className={`block text-[11px] font-medium ${mutedLabel}`}>
              {t.inspector.notes}
            </span>
            <textarea
              rows={2}
              value={selectedNode.notes ?? ''}
              onChange={(e) =>
                dispatchCommand({
                  type: 'update-node',
                  id: selectedNode.id,
                  patch: { notes: e.target.value },
                })
              }
              className={`${inputClass} resize-none`}
            />
          </div>
        </div>
      </aside>
    );
  }

  // Case 2: Multi-Selection Inspector
  if (selectedNodeIds.length > 1) {
    const multiBtn = `flex w-full items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
      isDark
        ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-200 hover:bg-white/[0.06]'
        : 'border-neutral-200 bg-neutral-50 text-neutral-800 hover:bg-neutral-100'
    }`;

    return (
      <aside className={panelClass}>
        <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${sectionBorder}`}>
          <div className="flex items-center gap-2">
            <Layers className={`h-3.5 w-3.5 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`} />
            <h2 className="text-xs font-semibold">
              {t.inspector.multiSelectTitle} ({selectedNodeIds.length})
            </h2>
          </div>
        </div>
        <div className="p-3.5 space-y-2">
          <button type="button" onClick={() => alignSelectedNodes('horizontal')} className={multiBtn}>
            <AlignHorizontalJustifyCenter className="h-3.5 w-3.5 text-neutral-400" />
            <span>{t.inspector.alignHorizontal}</span>
          </button>
          <button type="button" onClick={() => alignSelectedNodes('vertical')} className={multiBtn}>
            <AlignVerticalJustifyCenter className="h-3.5 w-3.5 text-neutral-400" />
            <span>{t.inspector.alignVertical}</span>
          </button>
          <button type="button" onClick={duplicateSelection} className={multiBtn}>
            <Copy className="h-3.5 w-3.5 text-neutral-400" />
            <span>{t.inspector.duplicateSelected}</span>
          </button>
          <button
            type="button"
            onClick={deleteSelection}
            className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
              isDark
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t.inspector.deleteSelected}</span>
          </button>
        </div>
      </aside>
    );
  }

  // Case 3: Edge Inspector
  if (selectedEdge) {
    const srcNode = document.graph.nodes.find((n) => n.id === selectedEdge.sourceId);
    const dstNode = document.graph.nodes.find((n) => n.id === selectedEdge.targetId);

    return (
      <aside className={panelClass}>
        <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${sectionBorder}`}>
          <h2 className="text-xs font-semibold">{t.inspector.edgeTitle}</h2>
          <button
            type="button"
            onClick={deleteSelection}
            title={t.inspector.deleteSelected}
            className="rounded-md p-1.5 text-rose-500 hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-3.5 space-y-3.5">
          <div
            className={`rounded-md border px-2.5 py-2 text-xs font-mono-num ${
              isDark
                ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-300'
                : 'border-neutral-200 bg-neutral-50 text-neutral-700'
            }`}
          >
            {srcNode?.label ?? selectedEdge.sourceId} → {dstNode?.label ?? selectedEdge.targetId}
          </div>

          <label className="block space-y-1">
            <span className={`block text-[11px] font-medium ${mutedLabel}`}>
              {t.inspector.edgeLabel}
            </span>
            <input
              type="text"
              value={selectedEdge.label ?? ''}
              onChange={(e) =>
                dispatchCommand({
                  type: 'update-edge',
                  id: selectedEdge.id,
                  patch: { label: e.target.value || undefined },
                })
              }
              className={inputClass}
            />
          </label>

          <label className="block space-y-1">
            <span className={`block text-[11px] font-medium ${mutedLabel}`}>
              {t.inspector.edgeMode}
            </span>
            <select
              value={selectedEdge.mode}
              onChange={(e) =>
                dispatchCommand({
                  type: 'update-edge',
                  id: selectedEdge.id,
                  patch: { mode: e.target.value as EdgeMode },
                })
              }
              className={inputClass}
            >
              <option value="sync">{t.inspector.edgeModeSync}</option>
              <option value="async">{t.inspector.edgeModeAsync}</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label={t.inspector.edgeWeight}
              value={selectedEdge.weight}
              min={0.05}
              max={100}
              step={0.1}
              isDark={isDark}
              onChange={(val) =>
                dispatchCommand({
                  type: 'update-edge',
                  id: selectedEdge.id,
                  patch: { weight: val },
                })
              }
            />
            <NumberField
              label={t.inspector.edgeLatencyMs}
              value={selectedEdge.networkLatencyMs}
              min={0}
              max={5000}
              isDark={isDark}
              onChange={(val) =>
                dispatchCommand({
                  type: 'update-edge',
                  id: selectedEdge.id,
                  patch: { networkLatencyMs: val },
                })
              }
            />
          </div>

          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(selectedEdge.retryOnError)}
              onChange={(e) =>
                dispatchCommand({
                  type: 'update-edge',
                  id: selectedEdge.id,
                  patch: { retryOnError: e.target.checked },
                })
              }
              className="rounded border-neutral-500 accent-blue-500"
            />
            <span>{t.inspector.edgeRetry}</span>
          </label>
        </div>
      </aside>
    );
  }

  // Case 4: Document Overview Inspector
  const baseMonthlyInfraUsd = document.graph.nodes.reduce(
    (sum, n) => sum + n.config.instances * n.config.monthlyCostPerInstanceUsd,
    0,
  );
  const aiNodeCount = document.graph.nodes.filter(
    (n) => getCatalogEntry(n.kind).category === 'ai',
  ).length;

  return (
    <aside className={panelClass}>
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className={`block text-[11px] font-medium ${mutedLabel}`}>
              {t.inspector.docName}
            </span>
            <input
              type="text"
              value={document.name}
              onChange={(e) => updateDocumentMeta({ name: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1">
            <span className={`block text-[11px] font-medium ${mutedLabel}`}>
              {t.inspector.docDescription}
            </span>
            <textarea
              rows={3}
              value={document.description ?? ''}
              onChange={(e) => updateDocumentMeta({ description: e.target.value })}
              className={`${inputClass} leading-relaxed resize-none`}
            />
          </label>
          <NumberField
            label={t.inspector.simSeed}
            value={document.seed}
            min={0}
            max={9999999}
            isDark={isDark}
            onChange={(val) => updateDocumentMeta({ seed: Math.trunc(val) })}
          />
          <label className="block space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className={`font-medium ${mutedLabel}`}>{t.inspector.globalLoadMultiplier}</span>
              <span
                className={`font-mono-num font-semibold ${
                  isDark ? 'text-neutral-100' : 'text-neutral-900'
                }`}
              >
                ×{simSnapshot.chaos.globalTrafficMultiplier.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={5.0}
              step={0.1}
              value={simSnapshot.chaos.globalTrafficMultiplier}
              onChange={(e) => setGlobalTrafficMultiplier(parseFloat(e.target.value))}
              className="w-full accent-blue-500 cursor-pointer"
            />
          </label>
        </div>

        {/* Summary Metrics */}
        <div className={`space-y-2 border-t pt-3.5 ${sectionBorder}`}>
          <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
            {t.inspector.summaryStats}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <div
              className={`rounded-lg border p-2.5 ${
                isDark
                  ? 'border-white/[0.08] bg-[#0e0f13]'
                  : 'border-neutral-200 bg-neutral-50'
              }`}
            >
              <div className="text-[10px] text-neutral-500">{t.canvas.nodesCount}</div>
              <div className="font-mono-num mt-0.5 text-base font-semibold">
                {document.graph.nodes.length}
                {aiNodeCount > 0 && (
                  <span
                    className={`ml-1.5 text-[10px] font-medium ${
                      isDark ? 'text-violet-400' : 'text-violet-700'
                    }`}
                  >
                    ({aiNodeCount} AI)
                  </span>
                )}
              </div>
            </div>
            <div
              className={`rounded-lg border p-2.5 ${
                isDark
                  ? 'border-white/[0.08] bg-[#0e0f13]'
                  : 'border-neutral-200 bg-neutral-50'
              }`}
            >
              <div className="text-[10px] text-neutral-500">{t.canvas.edgesCount}</div>
              <div className="font-mono-num mt-0.5 text-base font-semibold">
                {document.graph.edges.length}
              </div>
            </div>
          </div>

          <div
            className={`rounded-lg border p-2.5 ${
              isDark
                ? 'border-white/[0.08] bg-[#0e0f13]'
                : 'border-neutral-200 bg-neutral-50'
            }`}
          >
            <div className="text-[10.5px] text-neutral-500">{t.inspector.estBaseInfra}</div>
            <div
              className={`font-mono-num mt-0.5 text-lg font-semibold ${
                isDark ? 'text-neutral-100' : 'text-neutral-900'
              }`}
            >
              ${baseMonthlyInfraUsd.toLocaleString()}
              <span className="ml-1 text-xs font-normal text-neutral-500">/mo</span>
            </div>
          </div>
        </div>

        {/* Keyboard Shortcuts */}
        <div className={`space-y-1.5 border-t pt-3.5 ${sectionBorder}`}>
          <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
            {t.inspector.shortcutsTitle}
          </h3>
          <div className="space-y-1">
            {t.shortcuts.map((sc) => (
              <div key={sc.keys} className="flex items-center justify-between text-[11px]">
                <span className={mutedLabel}>{sc.desc}</span>
                <kbd
                  className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] ${
                    isDark
                      ? 'border border-white/[0.08] bg-[#0e0f13] text-neutral-300'
                      : 'border border-neutral-200 bg-neutral-100 text-neutral-700'
                  }`}
                >
                  {sc.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
