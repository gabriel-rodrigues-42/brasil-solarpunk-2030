import type Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assetManifest';
import type { MapDef } from '../../data/maps';

interface BaseAnimDef {
  key: string;
  texture: string;
  frames: number[];
  frameRate: number;
  repeat: number;
}

/**
 * Declarative base animation specs so both Map 1 sheets (loaded on demand) and Maps 2–4
 * skinned sheets can register animations independently without ever loading Map 1 art first.
 */
export const BASE_ANIMS: readonly BaseAnimDef[] = [
  // Gabriel Hero Multi-Pose Animations (base sheet + cosmetic skin sheets)
  { key: 'gabriel_idle', texture: TEXTURE_KEYS.player, frames: [0], frameRate: 2, repeat: -1 },
  { key: 'gabriel_run_side', texture: TEXTURE_KEYS.player, frames: [1, 2], frameRate: 8.5, repeat: -1 },
  { key: 'gabriel_run_up', texture: TEXTURE_KEYS.player, frames: [4, 5], frameRate: 8, repeat: -1 },
  { key: 'gabriel_cast', texture: TEXTURE_KEYS.player, frames: [3], frameRate: 6, repeat: 0 },
  { key: 'gabriel_dash', texture: TEXTURE_KEYS.player, frames: [6], frameRate: 6, repeat: 0 },
  { key: 'gabriel_victory', texture: TEXTURE_KEYS.player, frames: [7], frameRate: 4, repeat: -1 },

  // Smooth 4-frame directional walk cycles for default Gabriel (12-frame 4x3 walk sheet)
  { key: 'gabriel_walk_side', texture: TEXTURE_KEYS.playerWalk, frames: [0, 1, 3, 1], frameRate: 10.5, repeat: -1 },
  { key: 'gabriel_walk_up', texture: TEXTURE_KEYS.playerWalk, frames: [4, 5, 6, 7], frameRate: 10, repeat: -1 },
  { key: 'gabriel_walk_down', texture: TEXTURE_KEYS.playerWalk, frames: [8, 9, 10, 11], frameRate: 10, repeat: -1 },

  // Enemy & Boss Animations (legacy 2-frame + crisp 4-frame animated walk cycles!)
  { key: 'enemy_lobbyist_run', texture: TEXTURE_KEYS.enemyLobbyist, frames: [0, 1], frameRate: 7, repeat: -1 },
  { key: 'enemy_lobbyist_walk_4f', texture: TEXTURE_KEYS.enemyLobbyistWalk, frames: [0, 1, 2, 3], frameRate: 9.5, repeat: -1 },
  { key: 'enemy_mercenary_run', texture: TEXTURE_KEYS.enemyMercenary, frames: [0], frameRate: 4, repeat: -1 },
  { key: 'enemy_mercenary_walk_4f', texture: TEXTURE_KEYS.enemyMercenaryWalk, frames: [0, 1, 2, 3], frameRate: 9, repeat: -1 },
  { key: 'enemy_bot_hover', texture: TEXTURE_KEYS.enemyBot, frames: [0, 1], frameRate: 6, repeat: -1 },
  { key: 'enemy_boss_walk', texture: TEXTURE_KEYS.enemyBoss, frames: [0], frameRate: 4, repeat: -1 },
  { key: 'enemy_influencer_run', texture: TEXTURE_KEYS.enemyInfluencer, frames: [0], frameRate: 4, repeat: -1 },
  { key: 'enemy_influencer_walk_4f', texture: TEXTURE_KEYS.enemyInfluencerWalk, frames: [0, 1, 2, 3], frameRate: 9, repeat: -1 },
  { key: 'enemy_enforcer_run', texture: TEXTURE_KEYS.enemyEnforcer, frames: [0], frameRate: 4, repeat: -1 },
  { key: 'enemy_enforcer_walk_4f', texture: TEXTURE_KEYS.enemyEnforcerWalk, frames: [0, 1, 2, 3], frameRate: 8, repeat: -1 },

  // Support Ally Animations
  { key: 'ally_bodyguard_act', texture: TEXTURE_KEYS.allyBodyguard, frames: [0, 1], frameRate: 4.5, repeat: -1 },
  { key: 'ally_volunteer_act', texture: TEXTURE_KEYS.allyVolunteer, frames: [0, 1], frameRate: 5, repeat: -1 },
  { key: 'ally_drone_act', texture: TEXTURE_KEYS.allyDrone, frames: [0, 1], frameRate: 6, repeat: -1 },
  { key: 'ally_journalist_act', texture: TEXTURE_KEYS.allyJournalist, frames: [0, 1], frameRate: 5, repeat: -1 },
];

/** Registers every base animation whose texture is currently loaded. Safe to call repeatedly. */
export function registerLoadedBaseAnimations(scene: Phaser.Scene) {
  for (const a of BASE_ANIMS) {
    if (scene.anims.exists(a.key) || !scene.textures.exists(a.texture)) continue;
    scene.anims.create({
      key: a.key,
      frames: a.frames.map((frame) => ({ key: a.texture, frame })),
      frameRate: a.frameRate,
      repeat: a.repeat,
    });
  }
}

/** Animation key for `baseAnim` played on a map's own sheet. */
export const skinAnimKey = (skinTexture: string, baseAnim: string) => `${skinTexture}:${baseAnim}`;

/**
 * For every Map 1 sheet this map re-skins (enemies, the boss), register its animations onto
 * the map's sheet directly from BASE_ANIMS (so Map 1 sheets never need to be loaded for Maps 2–4).
 */
export function registerSkinAnimations(scene: Phaser.Scene, map: MapDef) {
  const targets = new Map<string, string[]>();
  const add = (base: string, skin: string) => {
    if (!scene.textures.exists(skin)) return;
    targets.set(base, [...(targets.get(base) ?? []), skin]);
  };
  for (const [base, skin] of Object.entries(map.skins)) if (skin) add(base, skin);
  for (const b of map.bosses) if (b.sheetKey) add(TEXTURE_KEYS.enemyBoss, b.sheetKey);

  for (const a of BASE_ANIMS) {
    const skins = targets.get(a.texture);
    if (!skins) continue;
    for (const skin of skins) {
      const key = skinAnimKey(skin, a.key);
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: a.frames.map((frame) => ({ key: skin, frame })),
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
