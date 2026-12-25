import Phaser from 'phaser';
import type { MapArtFile, MapId } from '../../data/maps';
import { assetUrl } from '../../services/assetUrl';

export const EXP_TEX = {
  cliff: 'exp_cliff_terrace',
  cliffRiver: 'exp_cliff_river',
  cliffFire: 'exp_cliff_fire',
  cliffCongress: 'exp_cliff_congress',
  ladder: 'exp_ladder_wood',
  node: 'exp_node_bloom',
  camp: 'exp_camp_beacon',
  tileStone: 'exp_tile_stone',
  tileRiver: 'exp_tile_river',
  tileFire: 'exp_tile_fire',
  tileCongress: 'exp_tile_congress',
  iconLadderUp: 'exp_icon_ladder_up',
  iconLock: 'exp_icon_lock',
  iconShard: 'exp_icon_shard',
  iconGearBag: 'exp_icon_gear_bag',
  gearCape: 'exp_gear_cape',
} as const;

export const EXPEDITION_BIOME_KEYS: Record<MapId, { tile: string; cliff: string; hasDedicatedArt: boolean }> = {
  goiania: { tile: EXP_TEX.tileStone, cliff: EXP_TEX.cliff, hasDedicatedArt: true },
  river: { tile: EXP_TEX.tileRiver, cliff: EXP_TEX.cliffRiver, hasDedicatedArt: true },
  fire: { tile: EXP_TEX.tileFire, cliff: EXP_TEX.cliffFire, hasDedicatedArt: true },
  congress: { tile: EXP_TEX.tileCongress, cliff: EXP_TEX.cliffCongress, hasDedicatedArt: true },
  // Phase 5 — Maps 5–8 reuse crisp high-res biome terrace sets with distinct chapter palette tints
  caatinga: { tile: EXP_TEX.tileStone, cliff: EXP_TEX.cliff, hasDedicatedArt: false },
  pantanal: { tile: EXP_TEX.tileRiver, cliff: EXP_TEX.cliffRiver, hasDedicatedArt: false },
  atlantica: { tile: EXP_TEX.tileStone, cliff: EXP_TEX.cliff, hasDedicatedArt: false },
  araucaria: { tile: EXP_TEX.tileCongress, cliff: EXP_TEX.cliffCongress, hasDedicatedArt: false },
};

const BIOME_ART_FILES: Record<MapId, MapArtFile[]> = {
  goiania: [
    { key: EXP_TEX.tileStone, path: assetUrl('/assets/expedition/tile_terrace_stone.webp') },
    { key: EXP_TEX.cliff, path: assetUrl('/assets/expedition/cliff_terrace_stone.webp') },
  ],
  river: [
    { key: EXP_TEX.tileRiver, path: assetUrl('/assets/expedition/tile_terrace_river.webp') },
    { key: EXP_TEX.cliffRiver, path: assetUrl('/assets/expedition/cliff_terrace_river.webp') },
  ],
  fire: [
    { key: EXP_TEX.tileFire, path: assetUrl('/assets/expedition/tile_terrace_fire.webp') },
    { key: EXP_TEX.cliffFire, path: assetUrl('/assets/expedition/cliff_terrace_fire.webp') },
  ],
  congress: [
    { key: EXP_TEX.tileCongress, path: assetUrl('/assets/expedition/tile_terrace_congress.webp') },
    { key: EXP_TEX.cliffCongress, path: assetUrl('/assets/expedition/cliff_terrace_congress.webp') },
  ],
  caatinga: [
    { key: EXP_TEX.tileStone, path: assetUrl('/assets/expedition/tile_terrace_stone.webp') },
    { key: EXP_TEX.cliff, path: assetUrl('/assets/expedition/cliff_terrace_stone.webp') },
  ],
  pantanal: [
    { key: EXP_TEX.tileRiver, path: assetUrl('/assets/expedition/tile_terrace_river.webp') },
    { key: EXP_TEX.cliffRiver, path: assetUrl('/assets/expedition/cliff_terrace_river.webp') },
  ],
  atlantica: [
    { key: EXP_TEX.tileStone, path: assetUrl('/assets/expedition/tile_terrace_stone.webp') },
    { key: EXP_TEX.cliff, path: assetUrl('/assets/expedition/cliff_terrace_stone.webp') },
  ],
  araucaria: [
    { key: EXP_TEX.tileCongress, path: assetUrl('/assets/expedition/tile_terrace_congress.webp') },
    { key: EXP_TEX.cliffCongress, path: assetUrl('/assets/expedition/cliff_terrace_congress.webp') },
  ],
};

export function getExpeditionBiomeArt(mapId: MapId): MapArtFile[] {
  return BIOME_ART_FILES[mapId] ?? [];
}

export const EXPEDITION_SHARED_ART: MapArtFile[] = [
  { key: EXP_TEX.ladder, path: assetUrl('/assets/expedition/ladder_wood_solar.webp') },
  { key: EXP_TEX.node, path: assetUrl('/assets/expedition/node_solarpunk_bloom.webp') },
  { key: EXP_TEX.camp, path: assetUrl('/assets/expedition/camp_solarpunk_beacon.webp') },
  { key: EXP_TEX.iconLadderUp, path: assetUrl('/assets/expedition/icons/icon_ladder_up.webp') },
  { key: EXP_TEX.iconLock, path: assetUrl('/assets/expedition/icons/icon_lock.webp') },
  { key: EXP_TEX.iconShard, path: assetUrl('/assets/expedition/icons/icon_shard.webp') },
  { key: EXP_TEX.iconGearBag, path: assetUrl('/assets/expedition/icons/icon_gear_bag.webp') },
  { key: EXP_TEX.gearCape, path: assetUrl('/assets/expedition/gear_cape.webp') },
];

/**
 * Generates crisp procedural canvas fallbacks ONLY if any expedition texture is missing.
 */
export function ensureExpeditionFallbackTextures(scene: Phaser.Scene, mapId?: MapId): void {
  const make = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);
    draw(ctx);
    tex.refresh();
  };

  // Only synthesize fallback stone/cliff canvases when the active biome's own tile/cliff is missing,
  // so non-Goiânia chapters never pre-populate EXP_TEX.tileStone/cliff and block Goiânia's real WebPs later.
  const biomeKeys = mapId ? EXPEDITION_BIOME_KEYS[mapId] : null;
  if (!biomeKeys || !scene.textures.exists(biomeKeys.tile)) {
    make(EXP_TEX.tileStone, 360, 360, (ctx) => {
      ctx.fillStyle = '#3b4a3e';
      ctx.fillRect(0, 0, 360, 360);
      ctx.fillStyle = '#c2a673';
      for (let y = 10; y < 350; y += 72) {
        for (let x = 10; x < 350; x += 72) {
          ctx.beginPath();
          ctx.roundRect(x + ((y / 72) % 2) * 14, y, 58, 58, 12);
          ctx.fill();
        }
      }
    });
  }

  if (!biomeKeys || !scene.textures.exists(biomeKeys.cliff)) {
    make(EXP_TEX.cliff, 320, 160, (ctx) => {
      ctx.fillStyle = '#5c4d3c';
      ctx.fillRect(0, 26, 320, 134);
      ctx.fillStyle = '#8b7355';
      for (let y = 34; y < 145; y += 28) {
        for (let x = 6; x < 312; x += 48) {
          ctx.fillRect(x + ((y / 28) % 2) * 18, y, 42, 22);
        }
      }
      ctx.fillStyle = '#34d399';
      ctx.fillRect(0, 0, 320, 32);
      ctx.fillStyle = '#0d261e';
      ctx.fillRect(0, 30, 320, 4);
    });
  }

  make(EXP_TEX.ladder, 64, 160, (ctx) => {
    ctx.fillStyle = '#854d0e';
    ctx.fillRect(10, 0, 10, 160);
    ctx.fillRect(44, 0, 10, 160);
    ctx.fillStyle = '#facc15';
    for (let y = 12; y < 155; y += 22) {
      ctx.fillRect(16, y, 32, 8);
    }
  });

  make(EXP_TEX.node, 96, 96, (ctx) => {
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(48, 56, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(48, 42, 18, 0, Math.PI * 2);
    ctx.fill();
  });

  make(EXP_TEX.camp, 128, 128, (ctx) => {
    ctx.fillStyle = '#065f46';
    ctx.beginPath();
    ctx.arc(64, 72, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.stroke();
  });

  make(EXP_TEX.iconLadderUp, 48, 48, (ctx) => {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(24, 6);
    ctx.lineTo(42, 28);
    ctx.lineTo(32, 28);
    ctx.lineTo(32, 42);
    ctx.lineTo(16, 42);
    ctx.lineTo(16, 28);
    ctx.lineTo(6, 28);
    ctx.closePath();
    ctx.fill();
  });

  make(EXP_TEX.iconLock, 48, 48, (ctx) => {
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(10, 20, 28, 22);
  });

  make(EXP_TEX.iconShard, 48, 48, (ctx) => {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(24, 4);
    ctx.lineTo(40, 24);
    ctx.lineTo(24, 44);
    ctx.lineTo(8, 24);
    ctx.closePath();
    ctx.fill();
  });

  make(EXP_TEX.iconGearBag, 48, 48, (ctx) => {
    ctx.fillStyle = '#10b981';
    ctx.fillRect(10, 14, 28, 26);
  });
}
