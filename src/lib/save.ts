// Debounced saving with a shared status for the "Saved" indicator. Each key (a
// day, a note, an item) keeps only its latest pending write. A failed write stays
// queued and is retried when the browser comes back online or a few seconds later.
import { useSyncExternalStore } from 'react';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const DELAY = 1200;
const pending = new Map<string, () => Promise<void>>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
// Writes running right now, per key, and when each key was last queued or last
// finished writing (performance.now()), so a refresh can tell what it must not overwrite.
const running = new Map<string, number>();
const touched = new Map<string, number>();
let inflight = 0;
let status: SaveStatus = 'idle';
let savedTimer: ReturnType<typeof setTimeout> | undefined;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function setStatus(s: SaveStatus) {
  status = s;
  listeners.forEach((l) => l());
}

async function run(key: string) {
  timers.delete(key);
  const fn = pending.get(key);
  if (!fn) return;
  pending.delete(key);
  running.set(key, (running.get(key) ?? 0) + 1);
  inflight++;
  setStatus('saving');
  try {
    await fn();
    settle(key);
    touched.set(key, performance.now());
    inflight--;
    if (!inflight && !pending.size) {
      setStatus('saved');
      clearTimeout(savedTimer);
      savedTimer = setTimeout(() => status === 'saved' && setStatus('idle'), 1800);
    }
  } catch (err) {
    settle(key);
    inflight--;
    console.error('Save failed', key, err);
    // Keep it unless a newer write for the same key arrived meanwhile.
    if (!pending.has(key)) pending.set(key, fn);
    setStatus('error');
    clearTimeout(retryTimer);
    retryTimer = setTimeout(flushAll, 8000);
  }
}

function settle(key: string) {
  const n = (running.get(key) ?? 1) - 1;
  if (n > 0) running.set(key, n);
  else running.delete(key);
}

/**
 * True while this device has a write for `key` queued or running, or one that was
 * queued or finished after `since`. A refresh that started at `since` must leave
 * that key alone: what it fetched may predate the write.
 */
export function isLocallyChanged(key: string, since: number) {
  return pending.has(key) || running.has(key) || (touched.get(key) ?? -Infinity) >= since;
}

/** Record a write for `key` that finished outside the queue. */
export function markWritten(key: string) {
  touched.set(key, performance.now());
}

/** Queue a write; it runs DELAY ms after the last call for the same key. */
export function scheduleSave(key: string, fn: () => Promise<void>, delay = DELAY) {
  pending.set(key, fn);
  touched.set(key, performance.now());
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => run(key), delay));
}

/** Run every queued write now. */
export function flushAll() {
  for (const key of [...pending.keys()]) {
    clearTimeout(timers.get(key));
    void run(key);
  }
}

export const hasPendingSaves = () => pending.size > 0 || inflight > 0;

if (typeof window !== 'undefined') {
  window.addEventListener('online', flushAll);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushAll();
  });
  window.addEventListener('beforeunload', (e) => {
    if (hasPendingSaves()) {
      flushAll();
      e.preventDefault();
    }
  });
}

export function useSaveStatus() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}
