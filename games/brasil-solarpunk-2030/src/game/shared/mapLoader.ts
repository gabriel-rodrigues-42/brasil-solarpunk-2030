import Phaser from 'phaser';
import type { MapArtFile, MapDef } from '../../data/maps';
import { COSMETICS_BY_ID, skinTextureKey, type CosmeticId } from '../../data/cosmetics';
import { TEXTURE_KEYS } from '../assetManifest';
import { registerLoadedBaseAnimations, registerSkinAnimations, skinAnimKey } from '../arena/mapArt';
import { mapTextureBudget } from './textureBudget';

export function enqueueArtFiles(loader: Phaser.Loader.LoaderPlugin, files: readonly MapArtFile[]): void {
  for (const f of files) {
    if (f.atlas) {
      loader.atlas(f.key, f.path, f.atlas);
    } else if (f.frame) {
      loader.spritesheet(f.key, f.path, { frameWidth: f.frame, frameHeight: f.frame });
    } else {
      loader.image(f.key, f.path);
    }
  }
}

/**
 * Serialized per-scene texture queue so on-demand map art, expedition props,
 * and hero outfit sheets never race on Phaser's single LoaderPlugin.
 */
export class SerializedAssetQueue {
  private queue: { files: MapArtFile[]; onDone: () => void }[] = [];
  private active = false;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  enqueue(files: readonly MapArtFile[], onDone: () => void, ownerMapId?: string): void {
    if (ownerMapId) {
      mapTextureBudget.trackKeys(
        ownerMapId,
        files.map((f) => f.key),
      );
    }
    const missing: MapArtFile[] = [];
    const seen = new Set<string>();
    for (const f of files) {
      if (seen.has(f.key) || this.scene.textures.exists(f.key)) continue;
      seen.add(f.key);
      missing.push(f);
    }
    if (missing.length === 0) {
      onDone();
      return;
    }
    this.queue.push({ files: missing, onDone });
    if (!this.active) this.pump();
  }

  clear(): void {
    this.queue = [];
    this.active = false;
  }

  private pump(): void {
    const next = this.queue.shift();
    if (!next) {
      this.active = false;
      return;
    }
    const missing = next.files.filter((f) => !this.scene.textures.exists(f.key));
    if (missing.length === 0) {
      next.onDone();
      this.pump();
      return;
    }
    this.active = true;
    enqueueArtFiles(this.scene.load, missing);
    this.scene.load.once(Phaser.Loader.Events.COMPLETE, () => {
      next.onDone();
      this.pump();
    });
    this.scene.load.start();
  }
}

/** Ensures all art (core + deferred enemies/bosses) for a MapDef is loaded & animations registered. */
export function ensureMapAssetsLoaded(
  scene: Phaser.Scene,
  queue: SerializedAssetQueue,
  map: MapDef,
  includeDeferred: boolean,
  onDone: () => void,
): void {
  const files = includeDeferred ? [...map.art, ...(map.deferredArt ?? [])] : map.art;
  queue.enqueue(files, () => {
    registerLoadedBaseAnimations(scene);
    registerSkinAnimations(scene, map);
    onDone();
  });
}

/** Loads a Gabriel cosmetic outfit sheet on demand and registers its 6 base animations. */
export function applyHeroCosmeticSheet(
  scene: Phaser.Scene,
  queue: SerializedAssetQueue,
  cosmeticId: CosmeticId,
  onReady: (textureKey: string, fallbackTint: number | null) => void,
): void {
  const def = COSMETICS_BY_ID[cosmeticId];
  const key = def?.sheet ? skinTextureKey(def.id) : null;

  const registerAndFinish = (tex: string) => {
    if (tex !== TEXTURE_KEYS.player) {
      for (const base of [
        'gabriel_idle',
        'gabriel_run_side',
        'gabriel_run_up',
        'gabriel_cast',
        'gabriel_dash',
        'gabriel_victory',
      ]) {
        const src = scene.anims.get(base);
        const animKey = skinAnimKey(tex, base);
        if (!src || scene.anims.exists(animKey)) continue;
        scene.anims.create({
          key: animKey,
          frames: src.frames.map((f) => ({ key: tex, frame: f.textureFrame })),
          frameRate: src.frameRate,
          repeat: src.repeat,
        });
      }
    }
    const fallbackTint = tex === TEXTURE_KEYS.player && def?.playerTint ? def.playerTint : null;
    onReady(tex, fallbackTint);
  };

  if (!key || !def?.sheet) {
    registerAndFinish(TEXTURE_KEYS.player);
    return;
  }
  if (scene.textures.exists(key)) {
    registerAndFinish(key);
    return;
  }
  registerAndFinish(TEXTURE_KEYS.player);
  queue.enqueue([{ key, path: def.sheet, frame: 256 }], () => {
    if (scene.textures.exists(key)) registerAndFinish(key);
  });
}
