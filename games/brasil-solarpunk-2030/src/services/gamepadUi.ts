import { useEffect, useState, useSyncExternalStore } from 'react';
import { soundEngine } from './audio';
import { haptics } from './haptics';

const INTERACTIVE_SELECTOR = [
  'button:not([disabled])',
  'a[href]',
  'input[type="range"]:not([disabled])',
  '[role="tab"]:not([aria-disabled="true"])',
  '[role="radio"]:not([aria-disabled="true"])',
  '[role="switch"]:not([aria-disabled="true"])',
].join(', ');

const NAV_INITIAL_REPEAT_MS = 280;
const NAV_HOLD_REPEAT_MS = 125;
const STICK_NAV_THRESHOLD = 0.52;
const SCOPE_CONFIRM_GUARD_MS = 180;

type NavDir = 'up' | 'down' | 'left' | 'right';

function isElementVisible(el: HTMLElement): boolean {
  if (el.getAttribute('aria-hidden') === 'true') return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return false;
  // Reject elements completely clipped outside the viewport by > 2 screens unless inside a scrollable container
  if (rect.bottom < -600 || rect.top > window.innerHeight + 600) return false;
  const style = window.getComputedStyle(el);
  if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) {
    return false;
  }
  return true;
}

function getActiveUiScope(isGameplayScreen: boolean): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).filter(
    (d) => d.getClientRects().length > 0,
  );
  if (dialogs.length > 0) {
    return dialogs[dialogs.length - 1];
  }
  if (isGameplayScreen) {
    return null;
  }
  // Check for open popovers (e.g. Title Screen audio settings popover)
  const popovers = Array.from(document.querySelectorAll<HTMLElement>('[data-gp-popover="true"]')).filter(
    (p) => p.getClientRects().length > 0,
  );
  if (popovers.length > 0) {
    return popovers[popovers.length - 1];
  }
  return document.body;
}

function getFocusableElements(scope: HTMLElement): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR)).filter(
    (el) => el.dataset.gpSkip !== 'true' && isElementVisible(el),
  );
}

function pickInitialFocus(scope: HTMLElement, items: HTMLElement[]): HTMLElement | null {
  if (items.length === 0) return null;
  const preferred = items.find((el) => el.dataset.gpDefault === 'true');
  if (preferred) return preferred;
  const goldOrEmerald = items.find(
    (el) => el.classList.contains('comic-btn-gold') || el.classList.contains('comic-btn-emerald'),
  );
  if (goldOrEmerald) return goldOrEmerald;
  // If scope is a dialog, skip the top-right 'X' close button when picking default action
  if (scope.getAttribute('role') === 'dialog' && items.length > 1) {
    const nonClose = items.find((el) => {
      const label = (el.getAttribute('aria-label') ?? '').toLowerCase();
      return label !== 'fechar' && label !== 'close';
    });
    if (nonClose) return nonClose;
  }
  return items[0];
}

function findSpatialNeighbor(current: HTMLElement, candidates: HTMLElement[], dir: NavDir): HTMLElement | null {
  const curRect = current.getBoundingClientRect();
  const cx = curRect.left + curRect.width / 2;
  const cy = curRect.top + curRect.height / 2;
  const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
  const dy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;

  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const tx = r.left + r.width / 2;
    const ty = r.top + r.height / 2;
    const vx = tx - cx;
    const vy = ty - cy;

    const proj = vx * dx + vy * dy;
    if (proj <= 4) continue;

    const perp = Math.abs(vx * dy - vy * dx);
    // Favor aligned rows/columns while still reaching diagonal buttons cleanly
    const score = proj + perp * 2.45;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

function adjustRangeInput(input: HTMLInputElement, deltaSteps: number): void {
  const min = Number(input.min || 0);
  const max = Number(input.max || 100);
  const step = Math.max(5, Number(input.step || 10));
  const cur = Number(input.value || 0);
  const next = Math.max(min, Math.min(max, cur + deltaSteps * step));
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
  if (setter) {
    setter.call(input, String(next));
  } else {
    input.value = String(next);
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

function triggerBackInScope(scope: HTMLElement): boolean {
  const explicitBack = scope.querySelector<HTMLElement>(
    '[data-gp-back="true"]:not([disabled]), button[aria-label="Fechar"]:not([disabled]), button[aria-label="Close"]:not([disabled])',
  );
  if (explicitBack && isElementVisible(explicitBack)) {
    explicitBack.click();
    return true;
  }
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
  return true;
}

function cycleTabsInScope(scope: HTMLElement, dir: -1 | 1): HTMLElement | null {
  const tabs = Array.from(
    scope.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled]), [data-gp-tab="true"]:not([disabled])'),
  ).filter(isElementVisible);
  if (tabs.length < 2) return null;
  let activeIdx = tabs.findIndex(
    (t) =>
      t.getAttribute('aria-selected') === 'true' ||
      t.getAttribute('aria-pressed') === 'true' ||
      t.dataset.gpTabActive === 'true',
  );
  if (activeIdx < 0) {
    activeIdx = tabs.findIndex((t) => t === document.activeElement);
  }
  const nextIdx = (Math.max(0, activeIdx) + dir + tabs.length) % tabs.length;
  const target = tabs[nextIdx];
  target.click();
  return target;
}

function cycleCardsInScope(scope: HTMLElement, current: HTMLElement | null, dir: -1 | 1): HTMLElement | null {
  const cards = Array.from(scope.querySelectorAll<HTMLElement>('[data-gp-card="true"]:not([disabled])')).filter(
    isElementVisible,
  );
  if (cards.length < 2) return null;
  const idx = current ? cards.indexOf(current) : -1;
  const nextIdx = idx < 0 ? (dir > 0 ? 0 : cards.length - 1) : (idx + dir + cards.length) % cards.length;
  return cards[nextIdx];
}

function scrollActiveModal(scope: HTMLElement, deltaY: number): void {
  const scrollables = Array.from(scope.querySelectorAll<HTMLElement>('*')).filter((el) => {
    if (el.scrollHeight <= el.clientHeight + 8) return false;
    const oy = window.getComputedStyle(el).overflowY;
    return oy === 'auto' || oy === 'scroll';
  });
  const target = scrollables[0] ?? (scope.scrollHeight > scope.clientHeight ? scope : null);
  if (target) {
    target.scrollBy({ top: deltaY, behavior: 'auto' });
  }
}

let sharedGamepadActive = false;
const gamepadActiveListeners = new Set<() => void>();

function setSharedGamepadActive(next: boolean): void {
  if (sharedGamepadActive === next) return;
  sharedGamepadActive = next;
  gamepadActiveListeners.forEach((fn) => fn());
}

function subscribeGamepadActive(cb: () => void): () => void {
  gamepadActiveListeners.add(cb);
  return () => {
    gamepadActiveListeners.delete(cb);
  };
}

/** Reactive hook letting any modal swap keyboard KeyCaps to controller glyphs (A/B/X/Y/LB/RB). */
export function useGamepadActive(): boolean {
  return useSyncExternalStore(
    subscribeGamepadActive,
    () => sharedGamepadActive,
    () => false,
  );
}

/**
 * Full handheld / SteamOS controller navigator for all React screens, modals, and sheets.
 * Automatically yields to Phaser gameplay when `isGameplayScreen` is true and no dialog is open.
 */
export function useGamepadUiNavigation(isGameplayScreen: boolean): boolean {
  const [gamepadActive, setGamepadActive] = useState<boolean>(() => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return false;
    }
    try {
      const connected = Array.from(navigator.getGamepads()).some((p) => Boolean(p?.connected));
      setSharedGamepadActive(connected);
      return connected;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setSharedGamepadActive(gamepadActive);
  }, [gamepadActive]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId = 0;
    let focusedEl: HTMLElement | null = null;
    let lastScope: HTMLElement | null = null;
    let scopeEnteredAt = 0;
    let heldDir: NavDir | null = null;
    let nextRepeatAt = 0;
    const prevButtons: boolean[] = [];

    const clearFocusRing = () => {
      if (focusedEl) {
        focusedEl.classList.remove('gp-focus');
        focusedEl = null;
      }
      document.querySelectorAll('.gp-focus').forEach((el) => el.classList.remove('gp-focus'));
    };

    const applyFocus = (el: HTMLElement | null, playTick: boolean) => {
      if (!el) return;
      if (focusedEl && focusedEl !== el) {
        focusedEl.classList.remove('gp-focus');
      }
      focusedEl = el;
      el.classList.add('gp-focus');
      el.focus({ preventScroll: true });
      try {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } catch {
        // ignore
      }
      if (playTick) {
        soundEngine.unlock();
        soundEngine.playUiClick();
        haptics.trigger('tap');
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.isTrusted) {
        clearFocusRing();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isTrusted) {
        setGamepadActive(false);
      }
    };
    const onGamepadConnected = () => setGamepadActive(true);

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('gamepadconnected', onGamepadConnected);

    let lastTickAt = 0;
    const stepFrame = (now: number) => {
      lastTickAt = now;
      if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;

      let pad: Gamepad | null = null;
      try {
        const pads = navigator.getGamepads();
        for (let i = 0; i < pads.length; i++) {
          if (pads[i]?.connected) {
            pad = pads[i];
            break;
          }
        }
      } catch {
        return;
      }
      if (!pad) return;

      const scope = getActiveUiScope(isGameplayScreen);
      if (!scope) {
        if (lastScope !== null || focusedEl !== null) {
          clearFocusRing();
          lastScope = null;
        }
        let padMoved =
          Math.abs(pad.axes[0] ?? 0) > 0.25 ||
          Math.abs(pad.axes[1] ?? 0) > 0.25 ||
          Math.abs(pad.axes[2] ?? 0) > 0.25 ||
          Math.abs(pad.axes[3] ?? 0) > 0.25;
        for (let b = 0; b < pad.buttons.length; b++) {
          const pressed = Boolean(pad.buttons[b]?.pressed);
          if (pressed) padMoved = true;
          prevButtons[b] = pressed;
        }
        if (padMoved) setGamepadActive((prev) => (prev ? prev : true));
        heldDir = null;
        return;
      }

      // Scope changed (new modal opened or returned to Title Screen): snapshot held buttons so held A/B never misfires
      if (scope !== lastScope) {
        lastScope = scope;
        scopeEnteredAt = now;
        for (let b = 0; b < pad.buttons.length; b++) {
          prevButtons[b] = Boolean(pad.buttons[b]?.pressed);
        }
        heldDir = null;
        if (focusedEl && !scope.contains(focusedEl)) {
          clearFocusRing();
        }
        if (sharedGamepadActive && scope.getAttribute('role') === 'dialog') {
          const initialItems = getFocusableElements(scope);
          const initialTarget = pickInitialFocus(scope, initialItems);
          if (initialTarget) applyFocus(initialTarget, false);
        }
      }

      const lx = pad.axes[0] ?? 0;
      const ly = pad.axes[1] ?? 0;
      const ry = pad.axes[3] ?? 0;
      const dUp = Boolean(pad.buttons[12]?.pressed);
      const dDown = Boolean(pad.buttons[13]?.pressed);
      const dLeft = Boolean(pad.buttons[14]?.pressed);
      const dRight = Boolean(pad.buttons[15]?.pressed);

      let dir: NavDir | null = null;
      if (dUp || ly < -STICK_NAV_THRESHOLD) dir = 'up';
      else if (dDown || ly > STICK_NAV_THRESHOLD) dir = 'down';
      else if (dLeft || lx < -STICK_NAV_THRESHOLD) dir = 'left';
      else if (dRight || lx > STICK_NAV_THRESHOLD) dir = 'right';

      let anyButtonEdge = false;
      const rising: Record<number, boolean> = {};
      for (let b = 0; b < pad.buttons.length; b++) {
        const cur = Boolean(pad.buttons[b]?.pressed);
        const was = Boolean(prevButtons[b]);
        prevButtons[b] = cur;
        if (cur && !was) {
          rising[b] = true;
          anyButtonEdge = true;
        }
      }

      const stickScrolled = Math.abs(ry) > 0.28;
      if (dir !== null || anyButtonEdge || stickScrolled) {
        setGamepadActive((prev) => (prev ? prev : true));
        soundEngine.unlock();
      }

      if (stickScrolled) {
        scrollActiveModal(scope, ry * 14);
      }

      const items = getFocusableElements(scope);
      if (items.length === 0) return;

      // Ensure current focused element is still alive and inside the active scope
      if (focusedEl && (!focusedEl.isConnected || !scope.contains(focusedEl) || !isElementVisible(focusedEl))) {
        clearFocusRing();
      }

      // Directional navigation with hold-to-repeat
      if (dir !== null) {
        const shouldStep = dir !== heldDir || now >= nextRepeatAt;
        if (shouldStep) {
          const isInitial = dir !== heldDir;
          heldDir = dir;
          nextRepeatAt = now + (isInitial ? NAV_INITIAL_REPEAT_MS : NAV_HOLD_REPEAT_MS);

          if (!focusedEl) {
            applyFocus(pickInitialFocus(scope, items), true);
          } else if (
            focusedEl instanceof HTMLInputElement &&
            focusedEl.type === 'range' &&
            (dir === 'left' || dir === 'right')
          ) {
            adjustRangeInput(focusedEl, dir === 'right' ? 1 : -1);
            soundEngine.playUiClick();
            haptics.trigger('tap');
          } else {
            const next = findSpatialNeighbor(focusedEl, items, dir);
            if (next) {
              applyFocus(next, true);
            }
          }
        }
      } else {
        heldDir = null;
      }

      // Guard accidental frame-1 button activation right as a modal pops open during combat
      if (now - scopeEnteredAt < SCOPE_CONFIRM_GUARD_MS) {
        return;
      }

      // LB (4) / RB (5): switch tabs in active scope, or cycle choice cards if no tabs exist
      if (rising[4] || rising[5]) {
        const dirStep: -1 | 1 = rising[4] ? -1 : 1;
        const tab = cycleTabsInScope(scope, dirStep);
        if (tab) {
          soundEngine.playUiClick();
          haptics.trigger('tap');
        } else {
          const card = cycleCardsInScope(scope, focusedEl, dirStep);
          if (card) {
            applyFocus(card, true);
          }
        }
      }

      // X (2): quick-trigger primary secondary action (Reroll / Equip Gear / Copy link)
      if (rising[2]) {
        const quick = scope.querySelector<HTMLElement>('[data-gp-x="true"]:not([disabled])');
        if (quick && isElementVisible(quick)) {
          applyFocus(quick, false);
          soundEngine.playUiClick();
          haptics.trigger('tap');
          quick.click();
          return;
        }
      }

      // Y (3): quick-trigger tertiary action (Auto-Upgrade / Read Proposal / Restart / Civic Hub)
      if (rising[3]) {
        const quickY = scope.querySelector<HTMLElement>('[data-gp-y="true"]:not([disabled])');
        if (quickY && isElementVisible(quickY)) {
          applyFocus(quickY, false);
          soundEngine.playUiClick();
          haptics.trigger('tap');
          quickY.click();
          return;
        }
      }

      // A (0) or Start on Title Screen: activate focused element (or focus + activate default CTA)
      if (rising[0] || (!isGameplayScreen && scope === document.body && rising[9])) {
        const target = focusedEl && items.includes(focusedEl) ? focusedEl : pickInitialFocus(scope, items);
        if (target) {
          applyFocus(target, false);
          soundEngine.playUiClick();
          haptics.trigger('tap');
          target.click();
        }
        return;
      }

      // B (1): close/back in dialogs or popovers
      if (rising[1]) {
        if (scope !== document.body) {
          soundEngine.playUiClick();
          haptics.trigger('tap');
          triggerBackInScope(scope);
        }
      }
    };

    const rafLoop = (now: number) => {
      rafId = window.requestAnimationFrame(rafLoop);
      stepFrame(now);
    };
    rafId = window.requestAnimationFrame(rafLoop);
    // Hitch-proof fallback timer: only steps if rAF stalled > 48ms during chunk/asset load
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      if (now - lastTickAt > 48) stepFrame(now);
    }, 36);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(intervalId);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      clearFocusRing();
    };
  }, [isGameplayScreen]);

  return gamepadActive;
}
