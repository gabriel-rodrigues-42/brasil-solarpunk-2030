import { useSyncExternalStore } from 'react';
import { gameBus } from './eventBus';
import type { ExpeditionHudSnapshot } from './expedition/types';

/**
 * Latest HUD snapshot from ExpeditionScene (~10 updates/s).
 * Kept completely isolated from Arena's hudStore so neither mode re-renders the other.
 */
let latest: ExpeditionHudSnapshot | null = null;
const listeners = new Set<() => void>();

gameBus.on('exp:hud', (snap) => {
  latest = snap;
  listeners.forEach((notify) => notify());
});

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

const getSnapshot = () => latest;

export function getExpeditionHudSnapshot(): ExpeditionHudSnapshot | null {
  return latest;
}

export function clearExpeditionHudSnapshot() {
  latest = null;
  listeners.forEach((notify) => notify());
}

export function useExpeditionHudSnapshot(): ExpeditionHudSnapshot | null {
  return useSyncExternalStore(subscribe, getSnapshot);
}
