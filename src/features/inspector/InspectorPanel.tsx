import React from 'react';
import {
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  Copy,
  Droplets,
  Flame,
  HeartPulse,
  Layers,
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
    <span className="block text-[11px] font-medium text-slate-400">{label}</span>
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
      className={`font-mono-num w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none transition-colors ${
        isDark
          ? 'border-slate-800 bg-slate-900 text-slate-100 focus:border-cyan-500/70'
          : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-cyan-500'
      }`}
    />
  </label>
);

interface InspectorPanelProps {
  embedded?: boolean;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({ embedded = false }) => {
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
    : `flex h-full w-80 shrink-0 flex-col border-l ${
        isDark
          ? 'border-slate-800/90 bg-[#0e1524] text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`;

  const inputClass = `w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none transition-colors ${
    isDark
      ? 'border-slate-800 bg-slate-900 text-slate-100 focus:border-cyan-500/70'
      : 'border-slate-200 bg-slate-50 text-slate-900 focus:border-cyan-500'
  }`;

  const sectionBorder = isDark ? 'border-slate-800/80' : 'border-slate-200';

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
        <div className={`flex items-center justify-between border-b px-4 py-3 ${sectionBorder}`}>
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="font-mono-num rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: `${entry.accentColor}22`,
                color: entry.accentColor,
                border: `1px solid ${entry.accentColor}55`,
              }}
            >
              {entry.shortTag}
            </span>
            <h2 className="truncate text-xs font-semibold">{t.inspector.nodeTitle}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={duplicateSelection}
              title={t.inspector.duplicateSelected}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-500/15 hover:text-slate-200"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={deleteSelection}
              title={t.inspector.deleteSelected}
              className="rounded-md p-1.5 text-rose-400 hover:bg-rose-500/15"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Identity */}
          <div className="space-y-2.5">
            <label className="block space-y-1">
              <span className="block text-[11px] font-medium text-slate-400">{t.inspector.label}</span>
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
            <p className="text-[11px] leading-relaxed text-slate-500">{entry.description[locale]}</p>
          </div>

          {/* Live Node Telemetry Card (visible when simulation has stepped) */}
          {simSnapshot.tick > 0 && simSnapshot.nodeStats[selectedNode.id] && (() => {
            const st = simSnapshot.nodeStats[selectedNode.id]!;
            const tileCls = isDark
              ? 'flex justify-between rounded bg-slate-950/50 px-2 py-1 text-slate-100'
              : 'flex justify-between rounded border border-slate-200 bg-white px-2 py-1 text-slate-900';
            const labelCls = isDark ? 'text-slate-400' : 'text-slate-500';
            return (
              <div
                className={`rounded-xl border p-3 space-y-2 ${
                  isDark
                    ? 'border-cyan-500/25 bg-slate-900/80'
                    : 'border-cyan-300 bg-cyan-50/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                      isDark ? 'text-cyan-400' : 'text-cyan-700'
                    }`}
                  >
                    {t.inspector.liveMetricsSection}
                  </span>
                  <span
                    className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      st.killed
                        ? isDark
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-rose-100 text-rose-700 border border-rose-300'
                        : st.circuitBreakerState !== 'CLOSED'
                          ? isDark
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-amber-100 text-amber-800 border border-amber-300'
                          : isDark
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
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
                            ? 'text-slate-100'
                            : 'text-slate-900'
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
                      <span className={isDark ? 'text-violet-300' : 'text-violet-700'}>Tok/s</span>
                      <span className={`font-semibold ${isDark ? 'text-violet-300' : 'text-violet-700'}`}>
                        {st.estimatedTokensPerSec.toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Chaos Engineering Panel (FR-306) */}
          {(() => {
            const nc = simSnapshot.chaos.nodeChaos[selectedNode.id];
            const isKilled = nc?.killed ?? false;
            const addedLat = nc?.addedLatencyMs ?? 0;

            return (
              <div className={`space-y-2.5 border-t pt-3.5 ${sectionBorder}`}>
                <h3
                  className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${
                    isDark ? 'text-rose-400' : 'text-rose-600'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  {t.inspector.chaosSection}
                </h3>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => toggleKillNode(selectedNode.id)}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isKilled
                        ? isDark
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                          : 'border-emerald-400 bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                        : isDark
                          ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                          : 'border-rose-300 bg-rose-100 text-rose-800 hover:bg-rose-200'
                    }`}
                  >
                    {isKilled ? <HeartPulse className="h-3.5 w-3.5" /> : <Skull className="h-3.5 w-3.5" />}
                    <span>{isKilled ? t.inspector.reviveNode : t.inspector.killNode}</span>
                  </button>
                </div>

                {selectedNode.kind !== 'traffic-source' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                        {t.inspector.injectLatency}
                      </span>
                      <span className={`font-mono-num font-semibold ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>
                        +{addedLat}ms
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[0, 250, 800, 2000].map((ms) => (
                        <button
                          key={ms}
                          type="button"
                          onClick={() => setNodeLatencyInjection(selectedNode.id, ms)}
                          className={`font-mono-num rounded-md border py-1 text-[10px] font-semibold transition-colors ${
                            addedLat === ms
                              ? isDark
                                ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                                : 'border-amber-500 bg-amber-100 text-amber-900'
                              : isDark
                                ? 'border-slate-800 bg-slate-900 text-slate-400 hover:bg-slate-800'
                                : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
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
                    className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isDark
                        ? 'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                        : 'border-sky-400 bg-sky-100 text-sky-800 hover:bg-sky-200'
                    }`}
                  >
                    <Droplets className="h-3.5 w-3.5" />
                    <span>{t.inspector.flushCache}</span>
                  </button>
                )}
              </div>
            );
          })()}

          {/* Traffic Source specialized config */}
          {selectedNode.kind === 'traffic-source' ? (
            <div className={`space-y-3 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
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
                <span className="block text-[11px] font-medium text-slate-400">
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
          ) : (
            <div className={`space-y-3 border-t pt-3.5 ${sectionBorder}`}>
              <div className="grid grid-cols-2 gap-2.5">
                <NumberField
                  label={t.inspector.instances}
                  value={cfg.instances}
                  min={1}
                  max={64}
                  isDark={isDark}
                  onChange={(val) => updateNodeConfig(selectedNode, { instances: Math.round(val) })}
                />
                <NumberField
                  label={t.inspector.capacityRps}
                  value={cfg.capacityPerInstanceRps}
                  min={1}
                  max={100000}
                  step={10}
                  isDark={isDark}
                  onChange={(val) => updateNodeConfig(selectedNode, { capacityPerInstanceRps: val })}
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
                  onChange={(val) => updateNodeConfig(selectedNode, { maxQueueSize: Math.round(val) })}
                />
                <NumberField
                  label={t.inspector.timeoutMs}
                  value={cfg.timeoutMs}
                  min={0}
                  max={60000}
                  step={100}
                  isDark={isDark}
                  onChange={(val) => updateNodeConfig(selectedNode, { timeoutMs: Math.round(val) })}
                />
                <NumberField
                  label={t.inspector.baseErrorRatePct}
                  value={Number((cfg.baseErrorRate * 100).toFixed(2))}
                  min={0}
                  max={100}
                  step={0.1}
                  isDark={isDark}
                  onChange={(val) => updateNodeConfig(selectedNode, { baseErrorRate: val / 100 })}
                />
              </div>
              <NumberField
                label={t.inspector.monthlyCostUsd}
                value={cfg.monthlyCostPerInstanceUsd}
                min={0}
                max={50000}
                step={5}
                isDark={isDark}
                onChange={(val) => updateNodeConfig(selectedNode, { monthlyCostPerInstanceUsd: val })}
              />
            </div>
          )}

          {/* Cache settings */}
          {isCacheNode && (
            <div className={`space-y-3 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                {t.inspector.cacheSection}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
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
            <div className={`space-y-3 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-400">
                <Sparkles className="h-3.5 w-3.5" />
                {t.inspector.llmSection}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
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
            <div className={`space-y-3 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-violet-400">
                <Sparkles className="h-3.5 w-3.5" />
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
            <div className={`space-y-3 border-t pt-3.5 ${sectionBorder}`}>
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                <ShieldAlert className="h-3.5 w-3.5" />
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
                      className="rounded border-slate-600 accent-emerald-500"
                    />
                    <span>{t.inspector.circuitBreaker}</span>
                  </label>
                  {cfg.circuitBreaker.enabled && (
                    <div className="grid grid-cols-2 gap-2.5">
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

          {/* Notes */}
          <div className={`space-y-1.5 border-t pt-3.5 ${sectionBorder}`}>
            <span className="block text-[11px] font-medium text-slate-400">{t.inspector.notes}</span>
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
    return (
      <aside className={panelClass}>
        <div className={`flex items-center justify-between border-b px-4 py-3 ${sectionBorder}`}>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-cyan-400" />
            <h2 className="text-xs font-semibold">
              {t.inspector.multiSelectTitle} ({selectedNodeIds.length})
            </h2>
          </div>
        </div>
        <div className="p-4 space-y-2.5">
          <button
            type="button"
            onClick={() => alignSelectedNodes('horizontal')}
            className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              isDark
                ? 'border-slate-800 bg-slate-900 hover:bg-slate-800'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <AlignHorizontalJustifyCenter className="h-3.5 w-3.5 text-cyan-400" />
            <span>{t.inspector.alignHorizontal}</span>
          </button>
          <button
            type="button"
            onClick={() => alignSelectedNodes('vertical')}
            className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              isDark
                ? 'border-slate-800 bg-slate-900 hover:bg-slate-800'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <AlignVerticalJustifyCenter className="h-3.5 w-3.5 text-cyan-400" />
            <span>{t.inspector.alignVertical}</span>
          </button>
          <button
            type="button"
            onClick={duplicateSelection}
            className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              isDark
                ? 'border-slate-800 bg-slate-900 hover:bg-slate-800'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <Copy className="h-3.5 w-3.5 text-slate-400" />
            <span>{t.inspector.duplicateSelected}</span>
          </button>
          <button
            type="button"
            onClick={deleteSelection}
            className="flex w-full items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/20 transition-colors"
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
        <div className={`flex items-center justify-between border-b px-4 py-3 ${sectionBorder}`}>
          <h2 className="text-xs font-semibold">{t.inspector.edgeTitle}</h2>
          <button
            type="button"
            onClick={deleteSelection}
            title={t.inspector.deleteSelected}
            className="rounded-md p-1.5 text-rose-400 hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div
            className={`rounded-lg border px-3 py-2 text-xs font-mono-num ${
              isDark ? 'border-slate-800 bg-slate-900/70 text-slate-300' : 'border-slate-200 bg-slate-50'
            }`}
          >
            {srcNode?.label ?? selectedEdge.sourceId} → {dstNode?.label ?? selectedEdge.targetId}
          </div>

          <label className="block space-y-1">
            <span className="block text-[11px] font-medium text-slate-400">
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
            <span className="block text-[11px] font-medium text-slate-400">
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

          <div className="grid grid-cols-2 gap-2.5">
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
              className="rounded border-slate-600 accent-cyan-500"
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
      <div className={`border-b px-4 py-3 ${sectionBorder}`}>
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {t.inspector.overviewTitle}
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="block text-[11px] font-medium text-slate-400">{t.inspector.docName}</span>
            <input
              type="text"
              value={document.name}
              onChange={(e) => updateDocumentMeta({ name: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1">
            <span className="block text-[11px] font-medium text-slate-400">
              {t.inspector.docDescription}
            </span>
            <textarea
              rows={2}
              value={document.description ?? ''}
              onChange={(e) => updateDocumentMeta({ description: e.target.value })}
              className={`${inputClass} resize-none`}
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
              <span className="font-medium text-slate-400">{t.inspector.globalLoadMultiplier}</span>
              <span className="font-mono-num font-semibold text-cyan-400">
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
              className="w-full accent-cyan-500 cursor-pointer"
            />
          </label>
        </div>

        {/* Summary Metrics */}
        <div className={`space-y-2.5 border-t pt-4 ${sectionBorder}`}>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t.inspector.summaryStats}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <div
              className={`rounded-lg border p-2.5 ${
                isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="text-[10px] text-slate-500">{t.canvas.nodesCount}</div>
              <div className="font-mono-num mt-0.5 text-base font-semibold">
                {document.graph.nodes.length}
                {aiNodeCount > 0 && (
                  <span className="ml-1.5 text-[10px] text-violet-400">({aiNodeCount} AI)</span>
                )}
              </div>
            </div>
            <div
              className={`rounded-lg border p-2.5 ${
                isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="text-[10px] text-slate-500">{t.canvas.edgesCount}</div>
              <div className="font-mono-num mt-0.5 text-base font-semibold">
                {document.graph.edges.length}
              </div>
            </div>
          </div>

          <div
            className={`rounded-lg border p-3 ${
              isDark
                ? 'border-emerald-500/20 bg-emerald-500/5'
                : 'border-emerald-200 bg-emerald-50/60'
            }`}
          >
            <div className="text-[11px] text-slate-400">{t.inspector.estBaseInfra}</div>
            <div className="font-mono-num mt-1 text-lg font-bold text-emerald-400">
              ${baseMonthlyInfraUsd.toLocaleString()}
              <span className="ml-1 text-xs font-normal text-slate-400">/mo</span>
            </div>
          </div>
        </div>

        {/* Keyboard Shortcuts */}
        <div className={`space-y-2 border-t pt-4 ${sectionBorder}`}>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t.inspector.shortcutsTitle}
          </h3>
          <div className="space-y-1.5">
            {t.shortcuts.map((sc) => (
              <div key={sc.keys} className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">{sc.desc}</span>
                <kbd
                  className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] ${
                    isDark
                      ? 'border border-slate-700 bg-slate-800 text-slate-300'
                      : 'border border-slate-300 bg-slate-100 text-slate-700'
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
