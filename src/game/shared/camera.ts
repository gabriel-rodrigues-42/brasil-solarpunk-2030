import Phaser from 'phaser';

export const DEFAULT_TARGET_WORLD_HEIGHT = 840;
export const DEFAULT_MIN_WORLD_WIDTH = 480;

/**
 * Computes a portrait-fair camera zoom that keeps mobile phones zoomed in
 * while guaranteeing at least `minWorldWidth` world pixels across narrow screens.
 */
export function computePortraitZoom(
  scaleWidth: number,
  scaleHeight: number,
  targetWorldHeight = DEFAULT_TARGET_WORLD_HEIGHT,
  minWorldWidth = DEFAULT_MIN_WORLD_WIDTH,
  minZoom = 0.65,
  maxZoom = 1.35,
): number {
  const isShortLandscape = scaleWidth > scaleHeight && scaleHeight < 500;
  if (isShortLandscape) {
    const landscapeWorldHeight = Math.min(targetWorldHeight, 660);
    const byHeight = scaleHeight / landscapeWorldHeight;
    const byWidth = scaleWidth / minWorldWidth;
    return Phaser.Math.Clamp(Math.min(byHeight, byWidth), Math.min(minZoom, 0.55), maxZoom);
  }
  const byHeight = scaleHeight / targetWorldHeight;
  const byWidth = scaleWidth / minWorldWidth;
  return Phaser.Math.Clamp(Math.min(byHeight, byWidth), minZoom, maxZoom);
}

/** Respects the user's reduceShake accessibility setting. */
export function safeCameraShake(
  scene: Phaser.Scene,
  duration: number,
  intensity: number,
  reduceShake: boolean,
): void {
  if (reduceShake || !scene.cameras?.main) return;
  scene.cameras.main.shake(duration, intensity);
}

/** Phones: viewports whose short side is at most this many CSS px (matches getRenderDpr's mobile test). */
export const PHONE_SHORT_SIDE_MAX_CSS = 500;
/**
 * World px shown across a phone's SHORT side at Game size 100%. 580 reproduces the portrait framing
 * the game shipped with (390 CSS px wide ≈ 0.67 CSS px per world px) and now applies to landscape too,
 * so a sideways phone no longer zooms out to ~0.46 CSS px per world px (tiny hero).
 */
export const PHONE_WORLD_SHORT_SPAN = 580;
export const WORLD_ZOOM_MIN = 0.8;
export const WORLD_ZOOM_MAX = 1.4;
const WORLD_ZOOM_TWEEN_MS = 200;

/** Render DPR the canvas backbuffer uses (set by createGame in the registry; falls back to 1). */
export function getSceneRenderDpr(scene: Phaser.Scene): number {
  const v = Number(scene.registry?.get('renderDpr'));
  return Number.isFinite(v) && v > 0 ? v : 1;
}

/** Player's Game-size multiplier (Settings), kept in the registry so a freshly started scene reads it. */
export function getSceneWorldZoomPref(scene: Phaser.Scene): number {
  const v = Number(scene.registry?.get('worldZoom'));
  return Number.isFinite(v) ? Phaser.Math.Clamp(v, WORLD_ZOOM_MIN, WORLD_ZOOM_MAX) : 1;
}

/**
 * Base camera zoom (in backbuffer px per world px) for the current screen, before the player's Game size.
 * - Phones (short side ≤ 500 CSS px): derived from the short side in CSS px, so portrait and landscape
 *   frame the same amount of world, independent of the DPR cap (2 / 1.5 on low-memory phones).
 * - Tablets / desktop: the legacy `computePortraitZoom` result, unchanged.
 */
export function computeBaseZoom(
  scaleWidth: number,
  scaleHeight: number,
  dpr: number,
  targetWorldHeight = DEFAULT_TARGET_WORLD_HEIGHT,
  minWorldWidth = DEFAULT_MIN_WORLD_WIDTH,
): number {
  const safeDpr = dpr > 0 ? dpr : 1;
  const shortCss = Math.min(scaleWidth, scaleHeight) / safeDpr;
  if (shortCss <= PHONE_SHORT_SIDE_MAX_CSS) {
    const cssZoom = Phaser.Math.Clamp(shortCss / PHONE_WORLD_SHORT_SPAN, 0.5, 1);
    return cssZoom * safeDpr;
  }
  return computePortraitZoom(scaleWidth, scaleHeight, targetWorldHeight, minWorldWidth);
}

/**
 * Sets the main camera zoom, smoothly (~200 ms) when `animate` is true. Zoom only changes the camera
 * transform: the backbuffer stays at the render DPR, so nothing is CSS-upscaled. `onStep` runs on every
 * zoom change (use it to resize zoom-dependent backdrops / bounds).
 */
export function applyCameraZoom(
  scene: Phaser.Scene,
  zoom: number,
  animate: boolean,
  onStep?: () => void,
): void {
  const cam = scene.cameras?.main;
  if (!cam) return;
  if (!animate || Math.abs(cam.zoom - zoom) < 0.001) {
    cam.zoomEffect?.reset();
    cam.setZoom(zoom);
    onStep?.();
    return;
  }
  cam.zoomTo(zoom, WORLD_ZOOM_TWEEN_MS, 'Sine.easeInOut', true, () => onStep?.());
}
