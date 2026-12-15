import type { v2 } from '@agent-board/model';

const STORAGE_PREFIX = 'agent-board:v2:to:';

export function encodeTo(to: v2.Message['to']): string {
  if (to === 'thread' || to === 'agent') return to;
  return `person:${to.person}`;
}

export function decodeTo(raw: string | null): v2.Message['to'] | null {
  if (!raw) return null;
  if (raw === 'thread' || raw === 'agent') return raw;
  if (raw.startsWith('person:') && raw.length > 'person:'.length) {
    return { person: raw.slice('person:'.length) };
  }
  return null;
}

function storageKey(boardId: string | null, threadId: string, viewer: string | null): string | null {
  if (!viewer) return null;
  return `${STORAGE_PREFIX}${boardId ?? 'default'}:${threadId}:${viewer}`;
}

export function readSavedTo(boardId: string | null, threadId: string, viewer: string | null): string | null {
  const key = storageKey(boardId, threadId, viewer);
  if (!key) return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    return decodeTo(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeSavedTo(boardId: string | null, threadId: string, viewer: string | null, value: string): void {
  const key = storageKey(boardId, threadId, viewer);
  if (!key || !decodeTo(value)) return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted environments.
  }
}
