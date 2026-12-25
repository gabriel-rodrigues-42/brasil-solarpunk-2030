import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assetManifest';

/**
 * Core textures that stay resident across map switches (Gabriel, shared fallback/procedural textures,
 * HUD chests, and shared Expedition camp/ladder/node props).
 */
const PERSISTENT_TEXTURE_KEYS = new Set<string>([
  '__DEFAULT',
  '__MISSING',
  '__WHITE',
  TEXTURE_KEYS.player,
  TEXTURE_KEYS.playerWalk,
  TEXTURE_KEYS.chestMandato,
  TEXTURE_KEYS.shadowOval,
  TEXTURE_KEYS.lampGlow,
  TEXTURE_KEYS.petalYellow,
  TEXTURE_KEYS.petalPink,
  TEXTURE_KEYS.xpOrb,
  TEXTURE_KEYS.gratitudeStar,
  TEXTURE_KEYS.particleSoft,
  TEXTURE_KEYS.projSolar,
  TEXTURE_KEYS.projBeam,
  TEXTURE_KEYS.projMortar,
  TEXTURE_KEYS.projAlly,
  TEXTURE_KEYS.projEnemy,
  TEXTURE_KEYS.droneBlade,
  TEXTURE_KEYS.droneBladeGold,
  TEXTURE_KEYS.beaconCartorio,
  TEXTURE_KEYS.beaconSolar,
  TEXTURE_KEYS.beaconAudit,
  TEXTURE_KEYS.beaconSchool,
  TEXTURE_KEYS.beaconRiver,
  TEXTURE_KEYS.beaconCommunity,
  // Procedural fallback base textures (never remove or Map 1 fallback tints break)
  TEXTURE_KEYS.cityBlockDark,
  TEXTURE_KEYS.cityBlockSolar,
  TEXTURE_KEYS.buildingGreyA,
  TEXTURE_KEYS.buildingGreyB,
  TEXTURE_KEYS.buildingGreyC,
  TEXTURE_KEYS.buildingSolarA,
  TEXTURE_KEYS.buildingSolarB,
  TEXTURE_KEYS.buildingSolarC,
  TEXTURE_KEYS.propBarricade,
  TEXTURE_KEYS.enemyLobbyist,
  TEXTURE_KEYS.enemyMercenary,
  TEXTURE_KEYS.enemyBot,
  TEXTURE_KEYS.enemyBoss,
  TEXTURE_KEYS.enemyInfluencer,
  TEXTURE_KEYS.enemyEnforcer,
  TEXTURE_KEYS.allyBodyguard,
  TEXTURE_KEYS.allyVolunteer,
  TEXTURE_KEYS.allyDrone,
  TEXTURE_KEYS.allyJournalist,
]);

/**
 * Reference-counted per-map texture manager so switching across 4 (and later 8) maps releases
 * previous maps' VRAM cleanly, keeping texture memory growth <= 5 MB across full map cycles.
 */
class MapTextureBudgetManager {
  private readonly keysByMap = new Map<string, Set<string>>();

  /** Records texture keys owned by `mapId` so they can be cleanly unloaded when switching maps. */
  trackKeys(mapId: string, keys: Iterable<string>): void {
    let bucket = this.keysByMap.get(mapId);
    if (!bucket) {
      bucket = new Set<string>();
      this.keysByMap.set(mapId, bucket);
    }
    for (const k of keys) {
      if (!PERSISTENT_TEXTURE_KEYS.has(k) && !k.startsWith('gabriel_skin_')) {
        bucket.add(k);
      }
    }
  }

  /**
   * Releases all tracked textures owned by maps OTHER than `keepMapId` (unless also tracked by `keepMapId`),
   * and removes any Phaser animations bound to those unloaded textures so returning later reloads cleanly.
   */
  releaseOtherMaps(scene: Phaser.Scene, keepMapId: string): number {
    const keepSet = this.keysByMap.get(keepMapId) ?? new Set<string>();
    const toRemove = new Set<string>();

    for (const [mapId, keys] of this.keysByMap.entries()) {
      if (mapId === keepMapId) continue;
      for (const k of keys) {
        if (!keepSet.has(k) && !PERSISTENT_TEXTURE_KEYS.has(k)) {
          toRemove.add(k);
        }
      }
      this.keysByMap.delete(mapId);
    }

    if (toRemove.size === 0) return 0;

    // Remove animations referencing unloaded texture keys so registerSkinAnimations/BaseAnimations re-creates them cleanly
    const animsMap = (scene.anims as unknown as { anims?: { entries?: Record<string, Phaser.Animations.Animation> } })
      .anims?.entries;
    if (animsMap) {
      for (const [animKey, anim] of Object.entries(animsMap)) {
        const usesRemoved = anim?.frames?.some((f) => toRemove.has(f.textureKey));
        if (usesRemoved) {
          scene.anims.remove(animKey);
        }
      }
    }

    let removed = 0;
    for (const key of toRemove) {
      if (scene.textures.exists(key)) {
        scene.textures.remove(key);
        removed++;
      }
    }
    return removed;
  }
}

export const mapTextureBudget = new MapTextureBudgetManager();
