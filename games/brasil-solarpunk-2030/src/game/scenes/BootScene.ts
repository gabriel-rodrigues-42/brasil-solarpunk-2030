import Phaser from 'phaser';
import { generateProceduralTextures, TEXTURE_KEYS } from '../assetManifest';
import { getMap, type MapArtFile } from '../../data/maps';
import { registerLoadedBaseAnimations, registerSkinAnimations } from '../arena/mapArt';
import { assetUrl } from '../../services/assetUrl';
import { mapTextureBudget } from '../shared/textureBudget';
import type { GameMode } from '../expedition/types';

export function enqueueMapArt(loader: Phaser.Loader.LoaderPlugin, files: readonly MapArtFile[]) {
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

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    // Core shared sprites needed on frame 1 of every mode (player + 4-frame walk sheet + boss chest icon).
    this.load.spritesheet(TEXTURE_KEYS.player, assetUrl('/assets/sprites/gabriel_sheet9.webp'), {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet(TEXTURE_KEYS.playerWalk, assetUrl('/assets/sprites/gabriel_walk_sheet.webp'), {
      frameWidth: 256,
      frameHeight: 256,
    });
    // Map 1 4-frame enemy walk sheets moved into MAP1_CORE_ART / MAP1_DEFERRED_ART so Maps 2–8 pay 0 bytes on boot!
    this.load.image(TEXTURE_KEYS.chestMandato, assetUrl('/assets/icons/chest_mandato.webp'));

    // Load ONLY the selected map's frame-1 essential art when booting into Arena.
    // Expedition chapters load only their own biome/scenery/enemy art on chapter start.
    const initialMode = (this.registry.get('initialMode') as GameMode | undefined) ?? 'arena';
    if (initialMode !== 'expedition') {
      const initialMapId = this.registry.get('initialMapId') as string | undefined;
      const map = getMap(initialMapId);
      mapTextureBudget.trackKeys(
        map.id,
        map.art.map((f) => f.key),
      );
      enqueueMapArt(this.load, map.art);
    }
  }

  create() {
    generateProceduralTextures(this);
    registerLoadedBaseAnimations(this);
    const initialMode = (this.registry.get('initialMode') as GameMode | undefined) ?? 'arena';
    if (initialMode !== 'expedition') {
      const initialMapId = this.registry.get('initialMapId') as string | undefined;
      registerSkinAnimations(this, getMap(initialMapId));
    }

    this.scene.start(initialMode === 'expedition' ? 'ExpeditionScene' : 'ArenaScene');
  }
}
