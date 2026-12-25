import { useSyncExternalStore } from 'react';
import { gameBus } from './eventBus';
import type { HudSnapshot } from './types';

/**
 * Latest HUD snapshot from ArenaScene (~10 updates/s). Components that draw it subscribe
 * here directly, so a HUD tick re-renders only them, not the whole App tree.
 */
let latest: HudSnapshot | null = null;
const listeners = new Set<() => void>();

gameBus.on('hud:update', (snap) => {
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

export function getHudSnapshot(): HudSnapshot | null {
  return latest;
}

export function useHudSnapshot(): HudSnapshot | null {
  return useSyncExternalStore(subscribe, getSnapshot);
}
