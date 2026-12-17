/**
 * Player HUD preferences as published by App.tsx on <html>:
 *   --hud-scale (0.8–1.4), --hud-opacity (0.5–1), data-hud-hand="right|left",
 * plus a `hudprefs` window event whenever they change. Shared by the React touch cluster and the
 * Phaser touch joystick so both always agree on hand / size.
 */
export type HudHand = 'right' | 'left';

export interface HudPrefs {
  scale: number;
  opacity: number;
  hand: HudHand;
}

export const HUD_PREFS_EVENT = 'hudprefs';

/** DOM marker on the touch action cluster; the joystick never starts under it. */
export const TOUCH_CLUSTER_ATTR = 'data-touch-cluster';

const clamp = (v: number, lo: number, hi: number, fallback: number) =>
  Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;

export function readHudPrefs(): HudPrefs {
  if (typeof document === 'undefined') return { scale: 1, opacity: 1, hand: 'right' };
  const el = document.documentElement;
  const style = el.style;
  return {
    scale: clamp(parseFloat(style.getPropertyValue('--hud-scale')), 0.8, 1.4, 1),
    opacity: clamp(parseFloat(style.getPropertyValue('--hud-opacity')), 0.5, 1, 1),
    hand: el.dataset.hudHand === 'left' ? 'left' : 'right',
  };
}

/** True on touch-first devices (phones/tablets). Desktop mouse+keyboard keeps the classic HUD stack. */
export function isTouchFirstDevice(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(pointer: coarse)').matches;
}
