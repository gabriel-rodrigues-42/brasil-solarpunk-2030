import { useEffect, useState } from 'react';
import { HUD_PREFS_EVENT, isTouchFirstDevice, readHudPrefs, type HudPrefs } from '../../game/shared/input/hudPrefs';

/** Extra distance kept from the screen edges on top of env(safe-area-inset-*), clear of iOS edge gestures. */
export const GESTURE_MARGIN_PX = 16;
/** Minimum finger target (Apple HIG 44pt / Material 48dp). */
export const MIN_HIT_PX = 48;

export interface Pt {
  x: number;
  y: number;
}

export interface ClusterLayout {
  /** Container box (px). Positioned from the bottom-right (or bottom-left when left-handed) corner. */
  width: number;
  height: number;
  /** Visual diameters. */
  dashSize: number;
  skillSize: number;
  /** Hit-box diameters (>= MIN_HIT_PX, never overlap). */
  dashHit: number;
  skillHit: number;
  /** Centres inside the container. */
  dash: Pt;
  arc: Pt[];
  outer: Pt;
  /** Optional 5th slot on the outer diagonal (used by Act I Alvorada Solar Ultimate). */
  extraOuter: Pt;
  /** Effective scale after fitting to the screen. */
  scale: number;
}

/**
 * Thumb-arc cluster: big DASH in the corner, three skills fanned on a quarter arc around it toward the
 * screen centre (left, diagonal, above) and a 4th utility slot (heal / flask) one step further out —
 * left in landscape, above in portrait. Sized from the SHORT screen side so it feels the same in both
 * orientations, then multiplied by the player's --hud-scale and shrunk if it would eat the screen.
 */
export function computeClusterLayout(
  vw: number,
  vh: number,
  hudScale: number,
  hand: 'right' | 'left',
  hasExtraOuter = false,
): ClusterLayout {
  const landscape = vw > vh;
  const short = Math.max(280, Math.min(vw, vh));
  const baseDash = Math.max(64, Math.min(84, short * 0.19));

  const build = (s: number): ClusterLayout => {
    const dashSize = Math.round(baseDash * s);
    const skillSize = Math.round(baseDash * 0.7 * s);
    const dashHit = Math.max(MIN_HIT_PX + 8, dashSize + 8);
    const skillHit = Math.max(MIN_HIT_PX, skillSize + 4);
    const gap = Math.max(4, Math.round(6 * s));
    // Arc radius: clear of DASH and adjacent arc slots (45° apart) never overlap.
    const r = Math.ceil(Math.max(dashHit / 2 + skillHit / 2 + gap, (skillHit + gap) / (2 * Math.sin(Math.PI / 8))));
    const outerR = r + skillHit + gap;
    // Offsets relative to DASH centre, screen coords (y down), right-handed (skills to the left).
    const rel: Pt[] = [
      { x: -r, y: 0 },
      { x: -r * Math.SQRT1_2, y: -r * Math.SQRT1_2 },
      { x: 0, y: -r },
    ];
    const outerRel: Pt = landscape ? { x: -outerR, y: 0 } : { x: 0, y: -outerR };
    const extraOuterRel: Pt = { x: -outerR * Math.SQRT1_2, y: -outerR * Math.SQRT1_2 };
    const all = hasExtraOuter ? [...rel, outerRel, extraOuterRel] : [...rel, outerRel];
    const minX = Math.min(-dashHit / 2, ...all.map((p) => p.x - skillHit / 2));
    const minY = Math.min(-dashHit / 2, ...all.map((p) => p.y - skillHit / 2));
    const width = Math.ceil(dashHit / 2 - minX);
    const height = Math.ceil(dashHit / 2 - minY);
    const toBox = (p: Pt): Pt => {
      const x = p.x - minX;
      return { x: hand === 'left' ? width - x : x, y: p.y - minY };
    };
    return {
      width,
      height,
      dashSize,
      skillSize,
      dashHit,
      skillHit,
      dash: toBox({ x: 0, y: 0 }),
      arc: rel.map(toBox),
      outer: toBox(outerRel),
      extraOuter: toBox(extraOuterRel),
      scale: s,
    };
  };

  // Never let the cluster cover more than ~45% of the width (landscape) / the movement half (portrait).
  const maxW = landscape ? vw * 0.42 : vw * 0.5 - GESTURE_MARGIN_PX;
  const maxH = landscape ? vh * 0.66 : vh * 0.38;
  let s = Math.max(0.6, Math.min(1.4, hudScale));
  let layout = build(s);
  for (let i = 0; i < 8 && (layout.width > maxW || layout.height > maxH) && s > 0.6; i++) {
    s = Math.max(0.6, s * Math.min(maxW / layout.width, maxH / layout.height, 0.97));
    layout = build(s);
  }
  return layout;
}

function readViewport() {
  if (typeof window === 'undefined') return { vw: 390, vh: 844 };
  const vv = window.visualViewport;
  return {
    vw: Math.round(document.documentElement.clientWidth || window.innerWidth),
    vh: Math.round(vv ? vv.height : window.innerHeight),
  };
}

/** Live HUD prefs + viewport + touch detection for the in-game touch HUD. */
export function useTouchHud(): HudPrefs & { touch: boolean; vw: number; vh: number } {
  const [state, setState] = useState(() => ({ ...readHudPrefs(), touch: isTouchFirstDevice(), ...readViewport() }));
  useEffect(() => {
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = { ...readHudPrefs(), touch: isTouchFirstDevice(), ...readViewport() };
        setState((prev) =>
          prev.scale === next.scale &&
          prev.opacity === next.opacity &&
          prev.hand === next.hand &&
          prev.touch === next.touch &&
          prev.vw === next.vw &&
          prev.vh === next.vh
            ? prev
            : next,
        );
      });
    };
    const mq = window.matchMedia?.('(pointer: coarse)');
    window.addEventListener(HUD_PREFS_EVENT, update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    mq?.addEventListener?.('change', update);
    update();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener(HUD_PREFS_EVENT, update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
      mq?.removeEventListener?.('change', update);
    };
  }, []);
  return state;
}
