import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assetManifest';
import type { MapDef } from '../../data/maps';

/** Animation key for `baseAnim` played on a map's own sheet. */
export const skinAnimKey = (skinTexture: string, baseAnim: string) => `${skinTexture}:${baseAnim}`;

/**
 * For every Map 1 sheet this map re-skins (enemies, the boss), clone its animations onto the map's
 * sheet, frame for frame, so systems can swap texture + animation together.
 */
export function registerSkinAnimations(scene: Phaser.Scene, map: MapDef) {
  const targets = new Map<string, string[]>();
  const add = (base: string, skin: string) => {
    if (!scene.textures.exists(skin)) return;
    targets.set(base, [...(targets.get(base) ?? []), skin]);
  };
  for (const [base, skin] of Object.entries(map.skins)) if (skin) add(base, skin);
  for (const b of map.bosses) if (b.sheetKey) add(TEXTURE_KEYS.enemyBoss, b.sheetKey);

  const all = scene.anims.toJSON().anims;
  for (const a of all) {
    const base = a.frames[0]?.key;
    const skins = base ? targets.get(base) : undefined;
    if (!skins) continue;
    for (const skin of skins) {
      const key = skinAnimKey(skin, a.key);
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: a.frames.map((f) => ({ key: skin, frame: f.frame })),
        frameRate: a.frameRate,
        repeat: a.repeat,
      });
    }
  }
}

/** Looping 2-frame animation for an ally's own sheet (map-reward allies). */
export const allySheetAnimKey = (sheetKey: string) => `${sheetKey}:act`;

export function registerAllyAnimations(scene: Phaser.Scene, sheetKeys: string[]) {
  for (const key of sheetKeys) {
    if (!scene.textures.exists(key) || scene.anims.exists(allySheetAnimKey(key))) continue;
    scene.anims.create({
      key: allySheetAnimKey(key),
      frames: [{ key, frame: 0 }, { key, frame: 1 }],
      frameRate: 5,
      repeat: -1,
    });
  }
}
