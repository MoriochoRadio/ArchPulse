import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileJson,
  FileText,
  Image as ImageIcon,
  Link2,
  Share2,
  Upload,
  X,
} from 'lucide-react';
import {
  encodeDocumentToHash,
  exportGraphToMermaid,
  exportGraphToSvg,
  generateMarkdownReport,
  serializeDocument,
} from '../../core';
import { TRANSLATIONS } from '../../i18n/translations';
import {
  triggerJsonDownload,
  triggerMarkdownDownload,
  triggerPngDownload,
  triggerSvgDownload,
} from '../../store/persistence';
import { useRaceStore } from '../../store/raceStore';
import { useSimulationStore } from '../../store/simulationStore';
import { useWorkspaceStore } from '../../store/workspaceStore';

interface ImportExportModalProps {
  open: boolean;
  onClose: () => void;
}

const SAMPLE_MERMAID = `flowchart LR
  Users(["Web Users"]) --> GW[API Gateway]
  GW --> API[Order API Server]
  API -->|Read| Cache[Redis Cache]
  Cache --> DB[(Postgres RDBMS)]
  API -.->|Async Job| MQ[Kafka Queue]
  MQ -.-> Worker[Fulfillment Worker]
  API --> SC[Semantic Cache]
  SC --> LLM[Gemini LLM Gateway]`;

const SAMPLE_DOCKER_COMPOSE = `version: "3.9"
services:
  nginx:
    image: nginx:1.27-alpine
    depends_on:
      - api
  api:
    build: ./api
    deploy:
      replicas: 2
    depends_on:
      - redis
      - postgres
      - kafka
      - litellm
  worker:
    image: app/celery-worker:latest
    depends_on:
      - kafka
      - postgres
  redis:
    image: redis:7-alpine
  postgres:
    image: postgres:16
  kafka:
    image: bitnami/kafka:3.7
  litellm:
    image: ghcr.io/berriai/litellm:main`;

export const ImportExportModal: React.FC<ImportExportModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'export' | 'import'>('export');
  const [previewKind, setPreviewKind] = useState<'mermaid' | 'markdown' | 'json'>('mermaid');
  const [importKind, setImportKind] = useState<'mermaid' | 'compose' | 'json'>('mermaid');
  const [importText, setImportText] = useState(SAMPLE_MERMAID);
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTab('export');
      setImportError(null);
    }
  }, [open]);

  const document = useWorkspaceStore((s) => s.document);
  const locale = useWorkspaceStore((s) => s.locale);
  const theme = useWorkspaceStore((s) => s.theme);
  const showToast = useWorkspaceStore((s) => s.showToast);
  const importJsonString = useWorkspaceStore((s) => s.importJsonString);
  const importMermaidText = useWorkspaceStore((s) => s.importMermaidText);
  const importDockerComposeText = useWorkspaceStore((s) => s.importDockerComposeText);
  const snapshot = useSimulationStore((s) => s.snapshot);
  const exitRaceMode = useRaceStore((s) => s.exitRaceMode);

  const t = TRANSLATIONS[locale];
  const isDark = theme === 'dark';

  const mermaidCode = useMemo(() => exportGraphToMermaid(document.graph), [document.graph]);
  const markdownReport = useMemo(
    () => generateMarkdownReport(document, snapshot, { locale }),
    [document, snapshot, locale],
  );
  const jsonCode = useMemo(() => serializeDocument(document), [document]);

  const activePreview =
    previewKind === 'mermaid' ? mermaidCode : previewKind === 'markdown' ? markdownReport : jsonCode;

  if (!open) return null;

  const copyText = async (text: string, id: string, toastMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted clipboard contexts
      const ta = window.document.createElement('textarea');
      ta.value = text;
      window.document.body.appendChild(ta);
      ta.select();
      window.document.execCommand('copy');
      ta.remove();
    }
    setCopiedId(id);
    showToast('success', toastMessage);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleCopyShareUrl = () => {
    const hash = encodeDocumentToHash(document);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    void copyText(fullUrl, 'share-url', t.toasts.copiedShareUrl);
  };

  const handleSelectImportKind = (kind: 'mermaid' | 'compose' | 'json') => {
    setImportKind(kind);
    setImportError(null);
    if (kind === 'mermaid') setImportText(SAMPLE_MERMAID);
    else if (kind === 'compose') setImportText(SAMPLE_DOCKER_COMPOSE);
    else setImportText('');
  };

  const handleApplyImport = () => {
    setImportError(null);
    if (importKind === 'mermaid') {
      const res = importMermaidText(importText);
      if (!res.ok) {
        setImportError(res.error);
        return;
      }
    } else if (importKind === 'compose') {
      const res = importDockerComposeText(importText);
      if (!res.ok) {
        setImportError(res.error);
        return;
      }
    } else {
      const ok = importJsonString(importText);
      if (!ok) {
        setImportError(t.toasts.importError);
        return;
      }
    }
    exitRaceMode();
    onClose();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((raw) => {
      if (importJsonString(raw)) {
        exitRaceMode();
        onClose();
      } else {
        setImportError(t.toasts.importError);
      }
    });
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.ioModal.title}
        className={`flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          isDark
            ? 'border-slate-700/80 bg-[#0f172a] text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${
            isDark ? 'border-slate-800 bg-[#0b1120]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-bold">{t.ioModal.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700/40 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Tabs */}
        <div
          className={`flex border-b px-4 ${
            isDark ? 'border-slate-800 bg-[#0d1424]' : 'border-slate-200 bg-slate-50/50'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('export')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
              tab === 'export'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.ioModal.tabExport}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
              tab === 'import'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{t.ioModal.tabImport}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'export' ? (
            <>
              {/* Serverless URL Share Card */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  isDark
                    ? 'border-violet-500/30 bg-violet-950/20'
                    : 'border-violet-200 bg-violet-50/70'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className={`flex items-center gap-1.5 text-xs font-bold ${
                      isDark ? 'text-violet-300' : 'text-violet-800'
                    }`}
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>{t.ioModal.shareUrlTitle}</span>
                  </div>
                  <p className={`mt-0.5 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {t.ioModal.shareUrlDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-400 transition-colors"
                >
                  {copiedId === 'share-url' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  <span>{t.ioModal.copyShareUrl}</span>
                </button>
              </div>

              {/* 4-Column Quick File Downloads */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t.ioModal.downloadSection}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerJsonDownload(document);
                      showToast('success', t.toasts.exported);
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-colors ${
                      isDark
                        ? 'border-slate-800 bg-slate-900/80 hover:border-cyan-500/50 hover:bg-slate-800'
                        : 'border-slate-200 bg-slate-50 hover:border-cyan-400'
                    }`}
                  >
                    <FileJson className="h-5 w-5 text-cyan-400" />
                    <span>{t.ioModal.downloadJson}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const svg = exportGraphToSvg(document.graph, { theme, title: document.name });
                      triggerSvgDownload(document, svg);
                      showToast('success', t.toasts.exportedSvg);
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-colors ${
                      isDark
                        ? 'border-slate-800 bg-slate-900/80 hover:border-cyan-500/50 hover:bg-slate-800'
                        : 'border-slate-200 bg-slate-50 hover:border-cyan-400'
                    }`}
                  >
                    <FileCode2 className="h-5 w-5 text-emerald-400" />
                    <span>{t.ioModal.downloadSvg}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerPngDownload(document, theme, snapshot);
                      showToast('success', t.toasts.exportedPng);
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-colors ${
                      isDark
                        ? 'border-slate-800 bg-slate-900/80 hover:border-cyan-500/50 hover:bg-slate-800'
                        : 'border-slate-200 bg-slate-50 hover:border-cyan-400'
                    }`}
                  >
                    <ImageIcon className="h-5 w-5 text-amber-400" />
                    <span>{t.ioModal.downloadPng}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerMarkdownDownload(document, markdownReport);
                      showToast('success', t.toasts.exportedMarkdown);
                    }}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-colors ${
                      isDark
                        ? 'border-slate-800 bg-slate-900/80 hover:border-cyan-500/50 hover:bg-slate-800'
                        : 'border-slate-200 bg-slate-50 hover:border-cyan-400'
                    }`}
                  >
                    <FileText className="h-5 w-5 text-violet-400" />
                    <span>{t.ioModal.downloadMarkdown}</span>
                  </button>
                </div>
              </div>

              {/* Code & Report Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(['mermaid', 'markdown', 'json'] as const).map((pk) => (
                      <button
                        key={pk}
                        type="button"
                        onClick={() => setPreviewKind(pk)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase transition-colors ${
                          previewKind === pk
                            ? isDark
                              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                              : 'bg-cyan-100 text-cyan-900 border border-cyan-400'
                            : isDark
                              ? 'text-slate-400 hover:bg-slate-800/70'
                              : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {pk}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(activePreview, 'preview', t.toasts.copiedToClipboard)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      isDark
                        ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {copiedId === 'preview' ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{t.ioModal.copyText}</span>
                  </button>
                </div>

                <pre
                  className={`font-mono-num max-h-60 overflow-auto rounded-xl border p-3 text-[11px] leading-relaxed ${
                    isDark
                      ? 'border-slate-800 bg-slate-950 text-slate-300'
                      : 'border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  {activePreview}
                </pre>
              </div>
            </>
          ) : (
            /* Import Tab */
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectImportKind('mermaid')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      importKind === 'mermaid'
                        ? isDark
                          ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-300'
                          : 'border-cyan-500 bg-cyan-100 text-cyan-900'
                        : isDark
                          ? 'border-slate-800 text-slate-400 hover:bg-slate-800/60'
                          : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>{t.ioModal.importMermaid}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectImportKind('compose')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      importKind === 'compose'
                        ? isDark
                          ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-300'
                          : 'border-cyan-500 bg-cyan-100 text-cyan-900'
                        : isDark
                          ? 'border-slate-800 text-slate-400 hover:bg-slate-800/60'
                          : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    <span>{t.ioModal.importCompose}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectImportKind('json')}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      importKind === 'json'
                        ? isDark
                          ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-300'
                          : 'border-cyan-500 bg-cyan-100 text-cyan-900'
                        : isDark
                          ? 'border-slate-800 text-slate-400 hover:bg-slate-800/60'
                          : 'border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <FileJson className="h-3.5 w-3.5" />
                    <span>{t.ioModal.importJson}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {importKind !== 'json' ? (
                    <button
                      type="button"
                      onClick={() =>
                        setImportText(
                          importKind === 'mermaid' ? SAMPLE_MERMAID : SAMPLE_DOCKER_COMPOSE,
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                        isDark
                          ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {t.ioModal.loadSample}
                    </button>
                  ) : (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".json,.archpulse.json,application/json"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                          isDark
                            ? 'border-slate-700 bg-slate-800 text-cyan-300 hover:bg-slate-700'
                            : 'border-cyan-400 bg-cyan-50 text-cyan-900 hover:bg-cyan-100'
                        }`}
                      >
                        {t.ioModal.uploadJsonFile}
                      </button>
                    </>
                  )}
                </div>
              </div>

              <textarea
                rows={12}
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError(null);
                }}
                spellCheck={false}
                className={`font-mono-num w-full rounded-xl border p-3 text-xs leading-relaxed focus:outline-none ${
                  isDark
                    ? 'border-slate-800 bg-slate-950 text-slate-200 focus:border-cyan-500/60'
                    : 'border-slate-200 bg-slate-50 text-slate-800 focus:border-cyan-500'
                }`}
              />

              {importError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
                  {importError}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleApplyImport}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{t.ioModal.applyImport}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
