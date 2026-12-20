import { createStarterDocument, parseDocumentJson, serializeDocument, type ArchDocument } from '../core';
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

export function loadStoredDocument(fallbackLocale: Locale): ArchDocument {
  try {
    const raw = window.localStorage.getItem(DOC_STORAGE_KEY);
    if (!raw) return createStarterDocument(fallbackLocale);
    const parsed = parseDocumentJson(raw);
    return parsed.ok ? parsed.value : createStarterDocument(fallbackLocale);
  } catch {
    return createStarterDocument(fallbackLocale);
  }
}

export function saveStoredDocument(doc: ArchDocument): void {
  try {
    window.localStorage.setItem(DOC_STORAGE_KEY, serializeDocument(doc));
  } catch {
    // Ignore quota errors
  }
}

export function triggerJsonDownload(doc: ArchDocument): void {
  const json = serializeDocument(doc);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = doc.name
    .toLowerCase()
    .replace(/[^a-z0-9가-힣-_]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'architecture';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}.archpulse.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
