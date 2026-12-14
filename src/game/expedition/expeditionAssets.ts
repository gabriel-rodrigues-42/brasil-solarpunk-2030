import Phaser from 'phaser';
import type { MapArtFile } from '../../data/maps';
import { assetUrl } from '../../services/assetUrl';

export const EXP_TEX = {
  cliff: 'exp_cliff_terrace',
  ladder: 'exp_ladder_wood',
  node: 'exp_node_bloom',
  camp: 'exp_camp_beacon',
  tileStone: 'exp_tile_stone',
  iconLadderUp: 'exp_icon_ladder_up',
  iconLock: 'exp_icon_lock',
  iconShard: 'exp_icon_shard',
  iconGearBag: 'exp_icon_gear_bag',
} as const;

export const EXPEDITION_SHARED_ART: MapArtFile[] = [
  { key: EXP_TEX.cliff, path: assetUrl('/assets/expedition/cliff_terrace_stone.webp') },
  { key: EXP_TEX.ladder, path: assetUrl('/assets/expedition/ladder_wood_solar.webp') },
  { key: EXP_TEX.node, path: assetUrl('/assets/expedition/node_solarpunk_bloom.webp') },
  { key: EXP_TEX.camp, path: assetUrl('/assets/expedition/camp_solarpunk_beacon.webp') },
  { key: EXP_TEX.tileStone, path: assetUrl('/assets/expedition/tile_terrace_stone.webp') },
  { key: EXP_TEX.iconLadderUp, path: assetUrl('/assets/expedition/icons/icon_ladder_up.webp') },
  { key: EXP_TEX.iconLock, path: assetUrl('/assets/expedition/icons/icon_lock.webp') },
  { key: EXP_TEX.iconShard, path: assetUrl('/assets/expedition/icons/icon_shard.webp') },
  { key: EXP_TEX.iconGearBag, path: assetUrl('/assets/expedition/icons/icon_gear_bag.webp') },
];

/**
 * Generates crisp procedural canvas fallbacks ONLY if any expedition texture is missing.
 */
export function ensureExpeditionFallbackTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);
    draw(ctx);
    tex.refresh();
  };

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
