import Phaser from 'phaser';

export const TEXTURE_KEYS = {
  player: 'player_gabriel',
  playerWalk: 'player_gabriel_walk',
  enemyLobbyist: 'enemy_lobbyist',
  enemyLobbyistWalk: 'enemy_lobbyist_walk_4f',
  enemyMercenary: 'enemy_mercenary',
  enemyMercenaryWalk: 'enemy_mercenary_walk_4f',
  enemyBot: 'enemy_bot',
  enemyBoss: 'enemy_boss',
  enemyInfluencer: 'enemy_influencer',
  enemyInfluencerWalk: 'enemy_influencer_walk_4f',
  enemyEnforcer: 'enemy_enforcer',
  enemyEnforcerWalk: 'enemy_enforcer_walk_4f',
  chestMandato: 'chest_mandato',
  allyBodyguard: 'ally_bodyguard',
  allyVolunteer: 'ally_solar_volunteer',
  allyDrone: 'ally_audit_drone',
  allyJournalist: 'ally_journalist',
  projSolar: 'proj_solar',
  projBeam: 'proj_beam',
  projMortar: 'proj_mortar',
  projAlly: 'proj_ally',
  projEnemy: 'proj_enemy',
  droneBlade: 'drone_blade',
  droneBladeGold: 'drone_blade_gold',
  xpOrb: 'xp_orb',
  gratitudeStar: 'gratitude_star',
  particleSoft: 'particle_soft',
  shadowOval: 'shadow_oval',
  lampGlow: 'lamp_glow',
  petalYellow: 'petal_yellow',
  petalPink: 'petal_pink',
  buildingGreyA: 'building_grey_a',
  buildingSolarA: 'building_solar_a',
  buildingGreyB: 'building_grey_b',
  buildingSolarB: 'building_solar_b',
  buildingGreyC: 'building_grey_c',
  buildingSolarC: 'building_solar_c',
  treeIpeYellow: 'tree_ipe_yellow',
  treeIpePink: 'tree_ipe_pink',
  propBarricade: 'prop_barricade',
  beaconCartorio: 'beacon_cartorio',
  beaconSolar: 'beacon_solar',
  beaconAudit: 'beacon_audit',
  beaconSchool: 'beacon_school',
  beaconRiver: 'beacon_river',
  beaconCommunity: 'beacon_community',
  cityBlockDark: 'city_block_dark',
  cityBlockSolar: 'city_block_solar',
  plazaMedallion: 'plaza_solar_medallion',
} as const;

function makeCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  if (scene.textures.exists(key)) return;
  const canvasTex = scene.textures.createCanvas(key, w, h);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.clearRect(0, 0, w, h);
  draw(ctx, w, h);
  canvasTex.refresh();
}

function drawCityBlockTile(ctx: CanvasRenderingContext2D, size: number, solarpunk: boolean) {
  ctx.fillStyle = solarpunk ? '#223833' : '#1c242d';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 400; i++) {
    const gx = (i * 73) % size;
    const gy = (i * 139 + Math.floor(i / 7) * 19) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.075)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  ctx.strokeStyle = solarpunk ? 'rgba(250, 204, 21, 0.55)' : 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 16]);
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(size, 26);
  ctx.moveTo(26, 0);
  ctx.lineTo(26, size);
  ctx.stroke();
  ctx.setLineDash([]);

  if (solarpunk) {
    ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
    ctx.fillRect(0, 44, size, 12);
    ctx.fillRect(44, 0, 12, size);
  }

  ctx.fillStyle = solarpunk ? 'rgba(254, 249, 195, 0.52)' : 'rgba(203, 213, 225, 0.2)';
  for (let s = 0; s < 4; s++) {
    ctx.fillRect(68, 8 + s * 11, 22, 6);
    ctx.fillRect(8 + s * 11, 68, 6, 22);
  }

  const pad = 62;
  const bw = size - pad - 14;
  ctx.fillStyle = solarpunk ? '#0f3d2e' : '#293340';
  ctx.beginPath();
  ctx.roundRect(pad, pad, bw, bw, 18);
  ctx.fill();

  ctx.strokeStyle = solarpunk ? '#d9f99d' : '#64748b';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad + 6, pad + 6, bw - 12, bw - 12, 13);
  ctx.clip();

  ctx.fillStyle = solarpunk ? '#15543e' : '#252f3b';
  ctx.fillRect(pad, pad, bw, bw);

  ctx.strokeStyle = solarpunk ? 'rgba(250, 204, 21, 0.14)' : 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 4;
  for (let row = pad + 18; row < pad + bw; row += 28) {
    ctx.beginPath();
    for (let x = pad; x <= pad + bw; x += 24) {
      const y = row + Math.sin((x - pad) * 0.14) * 5;
      if (x === pad) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  if (solarpunk) {
    ctx.fillStyle = '#1b6b49';
    ctx.beginPath();
    ctx.roundRect(pad + 26, pad + 26, bw - 52, bw - 52, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const tufts = [
      [pad + 44, pad + 44, '#fde047'],
      [pad + bw - 48, pad + 52, '#f472b6'],
      [pad + 54, pad + bw - 48, '#fde047'],
      [pad + bw - 50, pad + bw - 46, '#86efac'],
    ] as const;
    for (const [fx, fy, col] of tufts) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(fx, fy, 4, 0, Math.PI * 2);
      ctx.arc(fx + 6, fy + 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#1e2733';
    ctx.beginPath();
    ctx.roundRect(pad + 26, pad + 26, bw - 52, bw - 52, 12);
    ctx.fill();
  }
  ctx.restore();

  const lamps = [
    [pad + 6, pad + 6],
    [pad + bw - 6, pad + bw - 6],
  ];
  for (const [lx, ly] of lamps) {
    ctx.fillStyle = solarpunk ? '#fde047' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBespokeBeacon(
  scene: Phaser.Scene,
  key: string,
  ringColor: string,
  fillDark: string,
  drawGlyph: (ctx: CanvasRenderingContext2D) => void,
) {
  makeCanvasTexture(scene, key, 64, 64, (ctx) => {
    // Crisp dark ink outer rim + glowing medallion badge
    ctx.fillStyle = '#051410';
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = fillDark;
    ctx.beginPath();
    ctx.arc(32, 32, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 4;
    ctx.stroke();

    drawGlyph(ctx);
  });
}

export function generateProceduralTextures(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, TEXTURE_KEYS.cityBlockDark, 360, 360, (ctx, w) => {
    drawCityBlockTile(ctx, w, false);
  });
  makeCanvasTexture(scene, TEXTURE_KEYS.cityBlockSolar, 360, 360, (ctx, w) => {
    drawCityBlockTile(ctx, w, true);
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.shadowOval, 64, 32, (ctx) => {
    const g = ctx.createRadialGradient(32, 16, 4, 32, 16, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.48)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.2)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 32);
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.lampGlow, 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
    g.addColorStop(0.5, 'rgba(250, 204, 21, 0.11)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.petalYellow, 14, 14, (ctx) => {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(7, 7, 5, 3, Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
  });
  makeCanvasTexture(scene, TEXTURE_KEYS.petalPink, 14, 14, (ctx) => {
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.ellipse(7, 7, 5, 3, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // 6 Bespoke Civic Hotspot Beacons (replacing generic "!")
  drawBespokeBeacon(scene, TEXTURE_KEYS.beaconCartorio, '#facc15', '#422006', (ctx) => {
    // Document + stamp icon
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.roundRect(21, 17, 22, 29, 4);
    ctx.fill();
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(26, 25);
    ctx.lineTo(38, 25);
    ctx.moveTo(26, 31);
    ctx.lineTo(36, 31);
    ctx.moveTo(26, 37);
    ctx.lineTo(33, 37);
    ctx.stroke();
  });

  drawBespokeBeacon(scene, TEXTURE_KEYS.beaconSolar, '#38bdf8', '#082f49', (ctx) => {
    // Lightning bolt icon
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(35, 16);
    ctx.lineTo(22, 34);
    ctx.lineTo(31, 34);
    ctx.lineTo(29, 48);
    ctx.lineTo(42, 29);
    ctx.lineTo(33, 29);
    ctx.closePath();
    ctx.fill();
  });

  drawBespokeBeacon(scene, TEXTURE_KEYS.beaconAudit, '#fb923c', '#431407', (ctx) => {
    // Magnifying lens + bar chart
    ctx.strokeStyle = '#fed7aa';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(30, 29, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(37, 36);
    ctx.lineTo(45, 44);
    ctx.stroke();
  });

  drawBespokeBeacon(scene, TEXTURE_KEYS.beaconSchool, '#a78bfa', '#2e1065', (ctx) => {
    // Graduation cap / open lab screen
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath();
    ctx.roundRect(18, 21, 28, 18, 3);
    ctx.fill();
    ctx.strokeStyle = '#4c1d95';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(25, 27);
    ctx.lineTo(29, 30);
    ctx.lineTo(25, 33);
    ctx.moveTo(32, 33);
    ctx.lineTo(38, 33);
    ctx.stroke();
    ctx.fillStyle = '#a78bfa';
    ctx.fillRect(24, 42, 16, 3);
  });

  drawBespokeBeacon(scene, TEXTURE_KEYS.beaconRiver, '#34d399', '#064e3b', (ctx) => {
    // Clean water wave + leaf
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.moveTo(32, 17);
    ctx.quadraticCurveTo(43, 28, 32, 43);
    ctx.quadraticCurveTo(21, 28, 32, 17);
    ctx.fill();
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 22);
    ctx.lineTo(32, 41);
    ctx.stroke();
  });

  drawBespokeBeacon(scene, TEXTURE_KEYS.beaconCommunity, '#4ade80', '#052e16', (ctx) => {
    // Heart / community hands star
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(32, 45);
    ctx.bezierCurveTo(18, 36, 17, 23, 25, 21);
    ctx.bezierCurveTo(29, 20, 32, 24, 32, 25);
    ctx.bezierCurveTo(32, 24, 35, 20, 39, 21);
    ctx.bezierCurveTo(47, 23, 46, 36, 32, 45);
    ctx.fill();
  });

  // High-contrast Projectiles (strict palette: friendly = gold/cyan/emerald, hostile = bright red + white core + thick dark outline!)
  makeCanvasTexture(scene, TEXTURE_KEYS.projSolar, 26, 16, (ctx) => {
    const g = ctx.createRadialGradient(15, 8, 2, 13, 8, 12);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#fde047');
    g.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 26, 16);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(15, 8, 7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.projBeam, 42, 14, (ctx) => {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.beginPath();
    ctx.roundRect(0, 1, 42, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(2, 3, 38, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 5.5, 30, 3);
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.projMortar, 30, 30, (ctx) => {
    const g = ctx.createRadialGradient(15, 15, 3, 15, 15, 14);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.5, '#fb923c');
    g.addColorStop(1, 'rgba(234,88,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 30, 30);
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(15, 15, 8.5, 0, Math.PI * 2);
    ctx.stroke();
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.projAlly, 18, 18, (ctx) => {
    const g = ctx.createRadialGradient(9, 9, 2, 9, 9, 8);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#34d399');
    g.addColorStop(1, 'rgba(16,185,129,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 18, 18);
  });

  // High-contrast Hostile Bullet: bright white core + vivid crimson-magenta ring + thick dark outline!
  makeCanvasTexture(scene, TEXTURE_KEYS.projEnemy, 26, 26, (ctx) => {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.34)';
    ctx.beginPath();
    ctx.arc(13, 13, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#180408';
    ctx.beginPath();
    ctx.arc(13, 13, 9.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff2a55';
    ctx.beginPath();
    ctx.arc(13, 13, 7.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(13, 13, 3.6, 0, Math.PI * 2);
    ctx.fill();
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.droneBlade, 32, 32, (ctx) => {
    ctx.fillStyle = '#064e3b';
    ctx.beginPath();
    ctx.arc(16, 16, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(16, 16, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.droneBladeGold, 36, 36, (ctx) => {
    ctx.fillStyle = '#422006';
    ctx.beginPath();
    ctx.arc(18, 18, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(18, 18, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.xpOrb, 20, 20, (ctx) => {
    ctx.fillStyle = '#0c4a6e';
    ctx.beginPath();
    ctx.moveTo(10, 1);
    ctx.lineTo(19, 10);
    ctx.lineTo(10, 19);
    ctx.lineTo(1, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(10, 3);
    ctx.lineTo(17, 10);
    ctx.lineTo(10, 17);
    ctx.lineTo(3, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(8.5, 6.5, 3, 3);
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.gratitudeStar, 30, 30, (ctx) => {
    const g = ctx.createRadialGradient(15, 15, 2, 15, 15, 14);
    g.addColorStop(0, 'rgba(254,240,138,0.85)');
    g.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 30, 30);

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 11.5 : 5;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const x = 15 + Math.cos(a) * r;
      const y = 15 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(15, 15, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  makeCanvasTexture(scene, TEXTURE_KEYS.particleSoft, 14, 14, (ctx) => {
    const g = ctx.createRadialGradient(7, 7, 1, 7, 7, 7);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 14, 14);
  });
}
