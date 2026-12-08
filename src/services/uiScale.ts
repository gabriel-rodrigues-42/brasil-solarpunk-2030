import { useEffect } from 'react';

export type UiSize = 'auto' | 's' | 'm' | 'l' | 'xl';
export const UI_SIZES: UiSize[] = ['auto', 's', 'm', 'l', 'xl'];
const FIXED: Record<Exclude<UiSize, 'auto'>, number> = { s: 1, m: 1.2, l: 1.4, xl: 1.6 };

/** Phones and small tablets keep the 1× layout they were designed for. */
const isSmallScreen = (w: number, h: number) => w < 768 || h < 560;

/** The UI scale for this window: 1 on phones; on desktop either the chosen size or "auto" (fits the window). */
export function computeUiScale(size: UiSize, w = window.innerWidth, h = window.innerHeight): number {
  if (isSmallScreen(w, h)) return 1;
  if (size !== 'auto') {
    // Never scale past what fits: a 760 px-tall laptop can't show XL.
    return Math.min(FIXED[size], Math.max(1, Math.min(w / 900, h / 620)));
  }
  const fit = Math.min(w / 1150, h / 760);
  return Math.round(Math.min(1.6, Math.max(1, fit)) * 20) / 20;
}

/** Keeps `--ui-scale` on <html> in sync with the window size and the player's choice. */
export function useUiScale(size: UiSize) {
  useEffect(() => {
    const apply = () => document.documentElement.style.setProperty('--ui-scale', String(computeUiScale(size)));
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [size]);
}
