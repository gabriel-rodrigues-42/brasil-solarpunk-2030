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
  maxZoom = 2.2,
): number {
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
