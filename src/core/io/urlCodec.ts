import type { ArchDocument } from '../model/types';
import { parseDocumentJson, type ValidationResult } from '../model/validation';

export const URL_HASH_PREFIX = '#arch=';

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(encoded: string): string {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes an ArchDocument into a compact, server-free URL Hash string (`#arch=...`, FR-602).
 */
export function encodeDocumentToHash(doc: ArchDocument): string {
  const compactJson = JSON.stringify(doc);
  return `${URL_HASH_PREFIX}${utf8ToBase64Url(compactJson)}`;
}

/**
 * Decodes and strictly validates an ArchDocument from a URL Hash (`#arch=...`).
 */
export function decodeDocumentFromHash(hashOrPayload: string): ValidationResult<ArchDocument> {
  const trimmed = hashOrPayload.trim();
  const payload = trimmed.startsWith(URL_HASH_PREFIX)
    ? trimmed.slice(URL_HASH_PREFIX.length)
    : trimmed.startsWith('arch=')
      ? trimmed.slice('arch='.length)
      : trimmed;

  if (!payload) {
    return { ok: false, errors: [{ path: 'hash', message: 'Empty URL share payload' }] };
  }

  let decodedJson: string;
  try {
    decodedJson = base64UrlToUtf8(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid Base64URL encoding';
    return { ok: false, errors: [{ path: 'hash', message: `Failed to decode URL hash: ${msg}` }] };
  }

  return parseDocumentJson(decodedJson);
}
