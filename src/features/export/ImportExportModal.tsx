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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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

  const downloadTileClass = `flex flex-col items-center gap-1.5 rounded-lg border p-3 text-xs font-medium transition-colors ${
    isDark
      ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-200 hover:border-white/[0.18] hover:bg-white/[0.04]'
      : 'border-neutral-200 bg-neutral-50 text-neutral-800 hover:border-neutral-300 hover:bg-neutral-100'
  }`;

  const pillClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
      active
        ? isDark
          ? 'border-white/[0.2] bg-white/[0.1] text-white'
          : 'border-neutral-900 bg-neutral-900 text-white'
        : isDark
          ? 'border-white/[0.08] bg-[#0e0f13] text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-200'
          : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100'
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.ioModal.title}
        className={`flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          isDark
            ? 'border-white/[0.1] bg-[#15171c] text-neutral-100'
            : 'border-neutral-200 bg-white text-neutral-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between border-b px-5 py-3.5 ${
            isDark ? 'border-white/[0.08] bg-[#111216]' : 'border-neutral-200 bg-neutral-50'
          }`}
        >
          <div className="flex items-center gap-2">
            <Share2 className={`h-4 w-4 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`} />
            <h2 className="text-sm font-semibold">{t.ioModal.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`rounded-md p-1.5 transition-colors ${
              isDark
                ? 'text-neutral-500 hover:bg-white/[0.08] hover:text-neutral-100'
                : 'text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900'
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Tabs */}
        <div
          className={`flex border-b px-4 ${
            isDark ? 'border-white/[0.08] bg-[#111216]' : 'border-neutral-200 bg-neutral-50/50'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('export')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              tab === 'export'
                ? isDark
                  ? 'border-neutral-100 text-white'
                  : 'border-neutral-900 text-neutral-950'
                : isDark
                  ? 'border-transparent text-neutral-400 hover:text-neutral-200'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.ioModal.tabExport}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              tab === 'import'
                ? isDark
                  ? 'border-neutral-100 text-white'
                  : 'border-neutral-900 text-neutral-950'
                : isDark
                  ? 'border-transparent text-neutral-400 hover:text-neutral-200'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800'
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
                    ? 'border-white/[0.1] bg-[#0e0f13]'
                    : 'border-neutral-200 bg-neutral-50'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Link2 className={`h-3.5 w-3.5 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`} />
                    <span>{t.ioModal.shareUrlTitle}</span>
                  </div>
                  <p className={`mt-0.5 text-[11px] ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
                    {t.ioModal.shareUrlDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isDark
                      ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                      : 'bg-neutral-900 text-white hover:bg-neutral-800'
                  }`}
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
                <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500">
                  {t.ioModal.downloadSection}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerJsonDownload(document);
                      showToast('success', t.toasts.exported);
                    }}
                    className={downloadTileClass}
                  >
                    <FileJson className={`h-4 w-4 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`} />
                    <span>{t.ioModal.downloadJson}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const svg = exportGraphToSvg(document.graph, { theme, title: document.name });
                      triggerSvgDownload(document, svg);
                      showToast('success', t.toasts.exportedSvg);
                    }}
                    className={downloadTileClass}
                  >
                    <FileCode2 className={`h-4 w-4 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`} />
                    <span>{t.ioModal.downloadSvg}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerPngDownload(document, theme, snapshot);
                      showToast('success', t.toasts.exportedPng);
                    }}
                    className={downloadTileClass}
                  >
                    <ImageIcon className={`h-4 w-4 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`} />
                    <span>{t.ioModal.downloadPng}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerMarkdownDownload(document, markdownReport);
                      showToast('success', t.toasts.exportedMarkdown);
                    }}
                    className={downloadTileClass}
                  >
                    <FileText className={`h-4 w-4 ${isDark ? 'text-neutral-300' : 'text-neutral-700'}`} />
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
                        className={`${pillClass(previewKind === pk)} uppercase text-[10.5px]`}
                      >
                        {pk}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(activePreview, 'preview', t.toasts.copiedToClipboard)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      isDark
                        ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                        : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
                    }`}
                  >
                    {copiedId === 'preview' ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{t.ioModal.copyText}</span>
                  </button>
                </div>

                <pre
                  className={`font-mono-num max-h-60 overflow-auto rounded-lg border p-3 text-[11px] leading-relaxed ${
                    isDark
                      ? 'border-white/[0.08] bg-[#0c0d10] text-neutral-300'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-800'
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
                    className={pillClass(importKind === 'mermaid')}
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>{t.ioModal.importMermaid}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectImportKind('compose')}
                    className={pillClass(importKind === 'compose')}
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    <span>{t.ioModal.importCompose}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectImportKind('json')}
                    className={pillClass(importKind === 'json')}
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
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        isDark
                          ? 'border-white/[0.1] bg-white/[0.04] text-neutral-300 hover:bg-white/[0.08]'
                          : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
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
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          isDark
                            ? 'border-white/[0.1] bg-white/[0.04] text-neutral-200 hover:bg-white/[0.08]'
                            : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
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
                className={`font-mono-num w-full rounded-lg border p-3 text-xs leading-relaxed focus:outline-none ${
                  isDark
                    ? 'border-white/[0.08] bg-[#0c0d10] text-neutral-200 focus:border-blue-500/60'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-800 focus:border-blue-500'
                }`}
              />

              {importError && (
                <div
                  className={`rounded-lg border px-3 py-2 text-xs ${
                    isDark
                      ? 'border-rose-500/40 bg-rose-950/40 text-rose-300'
                      : 'border-rose-300 bg-rose-50 text-rose-800'
                  }`}
                >
                  {importError}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleApplyImport}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    isDark
                      ? 'bg-neutral-100 text-neutral-950 hover:bg-white'
                      : 'bg-neutral-900 text-white hover:bg-neutral-800'
                  }`}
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
