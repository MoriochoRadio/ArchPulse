import { renderArchitectureCanvas } from '../canvas/GraphRenderer';
import { getGraphBounds } from '../canvas/viewport';
import {
  createStarterDocument,
  decodeDocumentFromHash,
  parseDocumentJson,
  serializeDocument,
  type ArchDocument,
  type SimulationSnapshot,
} from '../core';
import type { Locale } from '../i18n/translations';

const DOC_STORAGE_KEY = 'archpulse:v1:document';
const PREFS_STORAGE_KEY = 'archpulse:v1:prefs';

export interface StoredPreferences {
  locale: Locale;
  theme: 'dark' | 'light';
  snapToGrid: boolean;
}

const DEFAULT_PREFS: StoredPreferences = {
  locale: 'ko',
  theme: 'dark',
  snapToGrid: true,
};

export function loadPreferences(): StoredPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      locale: parsed.locale === 'en' ? 'en' : 'ko',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      snapToGrid: typeof parsed.snapToGrid === 'boolean' ? parsed.snapToGrid : true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: StoredPreferences): void {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function loadInitialDocument(fallbackLocale: Locale): {
  doc: ArchDocument;
  loadedFromUrlHash: boolean;
} {
  try {
    if (window.location.hash && window.location.hash.startsWith('#arch=')) {
      const decoded = decodeDocumentFromHash(window.location.hash);
      if (decoded.ok) {
        return { doc: decoded.value, loadedFromUrlHash: true };
      }
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = window.localStorage.getItem(DOC_STORAGE_KEY);
    if (!raw) return { doc: createStarterDocument(fallbackLocale), loadedFromUrlHash: false };
    const parsed = parseDocumentJson(raw);
    return {
      doc: parsed.ok ? parsed.value : createStarterDocument(fallbackLocale),
      loadedFromUrlHash: false,
    };
  } catch {
    return { doc: createStarterDocument(fallbackLocale), loadedFromUrlHash: false };
  }
}

export function saveStoredDocument(doc: ArchDocument): void {
  try {
    window.localStorage.setItem(DOC_STORAGE_KEY, serializeDocument(doc));
  } catch {
    // Ignore quota errors
  }
}

function toSafeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9가-힣-_]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'architecture'
  );
}

export function triggerTextDownload(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8',
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function triggerJsonDownload(doc: ArchDocument): void {
  triggerTextDownload(
    serializeDocument(doc),
    `${toSafeFilename(doc.name)}.archpulse.json`,
    'application/json;charset=utf-8',
  );
}

export function triggerSvgDownload(doc: ArchDocument, svgContent: string): void {
  triggerTextDownload(
    svgContent,
    `${toSafeFilename(doc.name)}.svg`,
    'image/svg+xml;charset=utf-8',
  );
}

export function triggerMarkdownDownload(doc: ArchDocument, mdContent: string): void {
  triggerTextDownload(
    mdContent,
    `${toSafeFilename(doc.name)}-report.md`,
    'text/markdown;charset=utf-8',
  );
}

/**
 * Renders the full architecture onto a 2x Hi-DPI offscreen canvas and downloads PNG (FR-605).
 */
export function triggerPngDownload(
  doc: ArchDocument,
  theme: 'dark' | 'light',
  simSnapshot?: SimulationSnapshot | null,
): void {
  const bounds = getGraphBounds(doc.graph.nodes) ?? { x: 0, y: 0, width: 800, height: 420 };
  const pad = 64;
  const width = Math.max(480, Math.ceil(bounds.width + pad * 2));
  const height = Math.max(300, Math.ceil(bounds.height + pad * 2));
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  renderArchitectureCanvas(ctx, {
    graph: doc.graph,
    camera: { x: pad - bounds.x, y: pad - bounds.y, zoom: 1 },
    width,
    height,
    theme,
    selectedNodeIds: new Set(),
    selectedEdgeId: null,
    hoveredNodeId: null,
    hoveredEdgeId: null,
    hoveredPort: null,
    draftConnection: null,
    marqueeWorldRect: null,
    simSnapshot,
  });

  const dataUrl = canvas.toDataURL('image/png');
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = `${toSafeFilename(doc.name)}.png`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
