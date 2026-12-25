import { describe, expect, it } from 'vitest';
import { CHAPTER_LIGHTS, COVER_LIGHT, getLightPreset } from './effects/ChapterLighting';
import { addCameraZoom, createStageFeedback, getSharedGeometries } from './effects/shared';

describe('Sprint 4: Diorama Vivo 60fps', () => {
  it('defines distinct lighting presets for all 7 chapters and cover mode', () => {
    expect(CHAPTER_LIGHTS).toHaveLength(7);
    expect(getLightPreset(3, true)).toBe(COVER_LIGHT);
    expect(getLightPreset(-2, false)).toBe(CHAPTER_LIGHTS[0]);
    expect(getLightPreset(99, false)).toBe(CHAPTER_LIGHTS[6]);

    // Ensure chapters actually differ in mood (flooded storm vs neon studio vs foundry)
    const keys = new Set(CHAPTER_LIGHTS.map((p) => `${p.hemiSky}|${p.rimColor}`));
    expect(keys.size).toBe(7);
  });

  it('clamps dramatic camera zoom punch cleanly and builds curved slash arc geometry', () => {
    const fb = createStageFeedback();
    expect(fb.zoomPunch).toBe(0);
    addCameraZoom(fb, 0.08);
    expect(fb.zoomPunch).toBeCloseTo(0.08);
    addCameraZoom(fb, 0.5);
    expect(fb.zoomPunch).toBeLessThanOrEqual(0.11);

    const geoms = getSharedGeometries();
    expect(geoms.slashArc.getAttribute('position').count).toBeGreaterThanOrEqual(20);
    expect(geoms.slashArc.getIndex()?.count ?? 0).toBeGreaterThanOrEqual(30);
  });
});
