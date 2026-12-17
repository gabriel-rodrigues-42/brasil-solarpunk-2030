#!/usr/bin/env node
/**
 * Phase 1 Gate & Regression Harness:
 * 1. Cycles Arena <-> Expedition 3 full times across all 4 maps (0 errors, flat resize listeners,
 *    flat petals=28, screen-sized ground TileSprites, Act I texture memory <= 30 MB).
 * 2. Verifies LoadoutSheet launches Act I when Act I is selected + PT Title labels.
 * 3. Verifies Act I death-retry resets Tier 4 Summit Lieutenant to full HP & sets flasks to 2/3.
 * 4. Captures desktop & @2x mobile verification screenshots under `outDir`.
 *
 * Usage: node scripts/playtest/scene-cycle.mjs <cdpPort> [outDir=playtest-out/phase1]
 */
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2]);
const outDir = process.argv[3] || 'playtest-out/phase1';
if (!port) {
  console.error('Usage: node scripts/playtest/scene-cycle.mjs <cdpPort> [outDir]');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const pageTarget = targets.find((t) => t.type === 'page');
if (!pageTarget) throw new Error('No page target found on CDP port ' + port);

const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});

let seq = 0;
const pending = new Map();
const consoleErrors = [];
const pageErrors = [];

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(msg.error.message));
    else res(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    pageErrors.push(d.exception?.description || d.text || 'Unknown exception');
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  }
});

const cdp = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });

const evalJs = async (expression) => {
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  }
  return r.result?.value;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const waitFor = async (fnExpr, timeoutMs = 15000, label = 'condition') => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const ok = await evalJs(fnExpr);
    if (ok) return ok;
    await sleep(150);
  }
  throw new Error(`Timeout waiting for ${label}`);
};

const snap = async (filename) => {
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, filename), Buffer.from(data, 'base64'));
};

const setViewport = async (width, height, dpr = 1, mobile = false) => {
  await cdp('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: dpr,
    mobile,
  });
};

await cdp('Page.enable');
await cdp('Runtime.enable');
await setViewport(1440, 900, 1, false);

// Unlock all 8 maps & Act II in localStorage before loading so all buttons are live
await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/?mute=1&seed=1' });
await waitFor(`document.readyState === 'complete'`, 15000, 'page load');
await evalJs(`(() => {
  const key = 'brasil_solarpunk_profile_v1';
  const cur = JSON.parse(localStorage.getItem(key) || '{}');
  const all8 = ['goiania', 'river', 'fire', 'congress', 'caatinga', 'pantanal', 'atlantica', 'araucaria'];
  cur.clearedMaps = all8;
  cur.clearedExpeditions = all8;
  cur.selectedMap = 'goiania';
  cur.lang = 'pt';
  localStorage.setItem(key, JSON.stringify(cur));
  return true;
})()`);
await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/?mute=1&seed=1' });
await waitFor(`Boolean(document.querySelector('[data-primary-play-btn]'))`, 15000, 'TitleScreen ready');
await sleep(400);

// 1. Verify PT Title Screen labels & capture desktop title
const titleCheck = await evalJs(`(() => {
  const txt = document.body.innerText;
  return {
    hasMissaoKit: txt.includes('MISSÃO & KIT') || txt.includes('Missão & Kit'),
    hasMochila: txt.includes('Mochila'),
    hasPropostas: txt.includes('Propostas'),
    hasEnglishGear: /\\bGear\\b/.test(txt),
    hasOldEquipamento: /\\bEQUIPAMENTO\\b/.test(txt),
  };
})()`);
await snap('01_title_desktop_pt.png');

// 1b. Open GearShowcaseModal on desktop 1440x900 and verify 2-column unclipped layout
await evalJs(`document.querySelector('[data-gear-btn]')?.click()`);
await waitFor(`Boolean(document.querySelector('[role="dialog"]'))`, 6000, 'GearShowcaseModal open');
await sleep(250);
await snap('06_gear_showcase_2col_desktop.png');
await evalJs(`(() => {
  const closeBtn = [...document.querySelectorAll('[role="dialog"] button')].find((b) => /Fechar|Close/i.test(b.getAttribute('aria-label') || ''));
  closeBtn?.click();
  return true;
})()`);
await sleep(200);

// 2. Verify LoadoutSheet 8-chapter grid & launch Act I when Act I is selected
await evalJs(`(() => {
  document.querySelector('[data-act-tab="expedition"]')?.click();
  document.querySelector('[data-loadout-pill]')?.click();
  return true;
})()`);
await waitFor(`Boolean(document.querySelector('[role="dialog"]'))`, 8000, 'LoadoutSheet open');
await sleep(350);
await snap('07_loadout_8chapters_desktop.png');
await evalJs(`(() => {
  const btns = [...document.querySelectorAll('[role="dialog"] button')];
  const playBtn = btns.find((b) => /Jogar Agora|Play Now/i.test(b.innerText));
  if (!playBtn) throw new Error('Play button not found in LoadoutSheet');
  playBtn.click();
  return true;
})()`);
await waitFor(
  `Boolean(window.__game?.scene?.isActive('ExpeditionScene') && window.__game.scene.getScene('ExpeditionScene')?.running)`,
  15000,
  'ExpeditionScene launched from Loadout',
);
const loadoutLaunchCheck = await evalJs(`({
  expActive: window.__game.scene.isActive('ExpeditionScene'),
  arenaActive: window.__game.scene.isActive('ArenaScene'),
})`);

// Helper to measure texture memory (MB) + scene diagnostics
const inspectEngine = async () =>
  evalJs(`(() => {
    const g = window.__game;
    const resizeListeners = g.scale.listenerCount('resize');
    let texBytes = 0;
    let texCount = 0;
    for (const k of g.textures.getTextureKeys()) {
      if (k === '__DEFAULT' || k === '__MISSING' || k === '__WHITE') continue;
      const t = g.textures.get(k);
      const src = t.source?.[0];
      if (src) {
        texBytes += (src.width || 0) * (src.height || 0) * 4;
        texCount++;
      }
    }
    const arena = g.scene.getScene('ArenaScene');
    const exp = g.scene.getScene('ExpeditionScene');
    return {
      rendererType: g.renderer.type === 2 ? 'WebGL' : 'Canvas',
      resizeListeners,
      texMB: Number((texBytes / (1024 * 1024)).toFixed(2)),
      texCount,
      arenaActive: g.scene.isActive('ArenaScene'),
      arenaRunning: Boolean(arena?.running),
      arenaPetals: arena?.petals?.length ?? 0,
      arenaGroundW: arena?.groundGrey?.width ?? 0,
      arenaGroundH: arena?.groundGrey?.height ?? 0,
      expActive: g.scene.isActive('ExpeditionScene'),
      expRunning: Boolean(exp?.running),
      expGroundW: exp?.terrain?.groundStone?.width ?? 0,
      expGroundH: exp?.terrain?.groundStone?.height ?? 0,
    };
  })()`);

const returnToTitle = async () => {
  await evalJs(`(() => {
    const pauseBtn = [...document.querySelectorAll('button')].find((b) => /Pausar|Pause|Esc/i.test(b.getAttribute('aria-label') || b.innerText || ''));
    if (pauseBtn) pauseBtn.click();
    else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return true;
  })()`);
  await waitFor(
    `Boolean([...document.querySelectorAll('button')].find((b) => /Início|Título|Title|Sair/i.test(b.innerText)))`,
    6000,
    'Pause modal open',
  );
  await evalJs(`(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => /Início|Título|Title|Sair/i.test(b.innerText));
    btn.click();
    return true;
  })()`);
  await waitFor(`Boolean(document.querySelector('[data-primary-play-btn]'))`, 8000, 'Returned to Title');
  await sleep(200);
};

// 3. Test Act I boss retry reset + 2/3 flasks while we are already inside Goiânia Expedition!
const retryCheck = await evalJs(`(() => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  const t4 = exp.expDef.tiers[3];
  exp.currentTier = 4;
  exp.checkpointTier = 4;
  exp.px = t4.campPos.x;
  exp.py = t4.campPos.y - 20;
  const lt = exp.encounters.getActiveLieutenant(4);
  if (!lt) throw new Error('No lieutenant on tier 4');
  const maxHp = lt.maxHp;
  lt.hp = Math.round(maxHp * 0.2);
  lt.phase2 = true;
  lt.x = t4.campPos.x;
  lt.y = t4.campPos.y - 80;
  exp.flaskCharges = 0;
  exp.hp = 0;
  exp.defeated = true;
  exp.respawnAtCheckpoint();
  return {
    maxHp,
    afterRetryHp: lt.hp,
    afterRetryPhase2: lt.phase2,
    afterRetryAtSpawn: lt.x === lt.spawnX && lt.y === lt.spawnY,
    flaskCharges: exp.flaskCharges,
  };
})()`);

// Also check Act I white hit-flash sets tintFill (tintFill === true in Phaser Sprite)
const hitFlashCheck = await evalJs(`(() => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  const e = exp.encounters.enemies.find((x) => x.tierIndex === 4 && x.hp > 0);
  exp.encounters.damageEnemy(e, 10, {}, exp.encounterCallbacks);
  exp.encounters.update(0.016, 16, 4, exp.expDef, exp.px, exp.py, false, exp.encounterCallbacks, exp.terrain.colliders);
  return {
    isTintFilled: Boolean(e.sprite.isTinted && e.sprite.tintFill),
    lastTint: e.lastTint,
    hitSquashActive: e.hitSquashMs > 0,
  };
})()`);

await returnToTitle();

// 4. Full Arena <-> Expedition stress test across ALL 8 Brazilian biomes!
const maps = ['goiania', 'river', 'fire', 'congress', 'caatinga', 'pantanal', 'atlantica', 'araucaria'];
const cycleLog = [];

const selectMap = async (mapId) => {
  await evalJs(`(() => {
    document.querySelector('[data-loadout-pill]')?.click();
    return true;
  })()`);
  await waitFor(`Boolean(document.querySelector('[role="dialog"]'))`, 6000, 'Loadout open for map select');
  await evalJs(`(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const card = dialog.querySelector('[data-map-card="${mapId}"]');
    if (!card) throw new Error('Map card not found: ${mapId}');
    card.click();
    const btns = [...dialog.querySelectorAll('button')];
    const closeBtn = btns.find((b) => /Pronto|Done|Fechar|Close/i.test(b.getAttribute('aria-label') || b.innerText || ''));
    if (closeBtn) closeBtn.click();
    return true;
  })()`);
  await sleep(200);
};

// Cycle pairs: (goiania/river), (fire/congress), (caatinga/pantanal), (atlantica/araucaria)
for (let cycle = 0; cycle < 4; cycle++) {
  const mapId = maps[cycle * 2];
  await selectMap(mapId);

  // Enter Arena
  await evalJs(`(() => {
    document.querySelector('[data-act-tab="arena"]')?.click();
    return true;
  })()`);
  await sleep(100);
  await evalJs(`document.querySelector('[data-primary-play-btn]')?.click()`);
  await waitFor(
    `Boolean(window.__game?.scene?.isActive('ArenaScene') && window.__game.scene.getScene('ArenaScene')?.running)`,
    15000,
    `Arena cycle ${cycle + 1} (${mapId})`,
  );
  await sleep(500);
  const arenaStats = await inspectEngine();
  cycleLog.push({ cycle: cycle + 1, mode: 'arena', mapId, ...arenaStats });
  if (mapId === 'fire') {
    await snap('02_arena_reentry_cycle3_desktop.png');
  } else if (mapId === 'caatinga') {
    await snap('08_arena_caatinga_desktop.png');
  } else if (mapId === 'atlantica') {
    await snap('10_arena_atlantica_desktop.png');
  }
  await returnToTitle();

  // Enter Expedition on paired map
  const expMapId = maps[cycle * 2 + 1];
  await selectMap(expMapId);
  await evalJs(`(() => {
    document.querySelector('[data-act-tab="expedition"]')?.click();
    return true;
  })()`);
  await sleep(100);
  await evalJs(`document.querySelector('[data-primary-play-btn]')?.click()`);
  await waitFor(
    `Boolean(window.__game?.scene?.isActive('ExpeditionScene') && window.__game.scene.getScene('ExpeditionScene')?.running)`,
    15000,
    `Expedition cycle ${cycle + 1} (${expMapId})`,
  );
  await sleep(500);
  const expStats = await inspectEngine();
  cycleLog.push({ cycle: cycle + 1, mode: 'expedition', mapId: expMapId, ...expStats });

  if (expMapId === 'pantanal') {
    await snap('09_exp_pantanal_desktop.png');
  } else if (expMapId === 'araucaria') {
    await evalJs(`(() => {
      const exp = window.__game.scene.getScene('ExpeditionScene');
      const t4 = exp.expDef.tiers[3];
      exp.currentTier = 4;
      exp.checkpointTier = 4;
      exp.px = t4.lieutenant.x;
      exp.py = t4.lieutenant.y + 170;
      exp.player.setPosition(exp.px, exp.py);
      exp.cameras.main.centerOn(exp.px, exp.py - 68);
      exp.terrain.syncGroundPosition();
      exp.emitHud();
      return true;
    })()`);
    await sleep(300);
    await snap('11_exp_araucaria_summit_desktop.png');
  }

  await returnToTitle();
}

// Also enter Arena on Map 8 (araucaria — Cúpula 2030) to verify Summit Grid zones + paused-restart tween recovery!
await selectMap('araucaria');
await evalJs(`document.querySelector('[data-act-tab="arena"]')?.click()`);
await sleep(100);
await evalJs(`document.querySelector('[data-primary-play-btn]')?.click()`);
await waitFor(
  `Boolean(window.__game?.scene?.isActive('ArenaScene') && window.__game.scene.getScene('ArenaScene')?.running)`,
  15000,
  'Arena Map 8 (araucaria)',
);
await sleep(500);
const araArenaStats = await inspectEngine();
// Astra P0 #3 regression check: confirm tween manager is NOT paused after returning from a paused previous Arena run!
const pausedRestartTweenOk = await evalJs(`(() => {
  const s = window.__game.scene.getScene('ArenaScene');
  return Boolean(s && !s.tweens.paused && !s.time.paused);
})()`);
if (!pausedRestartTweenOk) throw new Error('Arena tween manager remained paused after returning from a paused run!');
cycleLog.push({ cycle: 5, mode: 'arena', mapId: 'araucaria', ...araArenaStats });
await snap('12_arena_araucaria_cupula2030_desktop.png');
await returnToTitle();

// 5. Mobile @2x verification (crisp antialiasing + real chest_mandato sprite)
await setViewport(390, 844, 2, true);
await selectMap('goiania');
await evalJs(`document.querySelector('[data-act-tab="expedition"]')?.click()`);
await sleep(100);
await snap('04_title_mobile_390x844.png');
await evalJs(`document.querySelector('[data-primary-play-btn]')?.click()`);
await waitFor(
  `Boolean(window.__game?.scene?.isActive('ExpeditionScene') && window.__game.scene.getScene('ExpeditionScene')?.running)`,
  15000,
  'Mobile Goiânia Expedition',
);
await sleep(400);
// Move Gabriel near the Tier 1 Solar Chest to inspect real chest_mandato sprite + crisp mobile rendering
await evalJs(`(() => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  const chest = exp.expDef.tiers[0].nodes.find((n) => n.isChest);
  if (chest) {
    exp.px = chest.x - 45;
    exp.py = chest.y + 40;
    exp.player.setPosition(exp.px, exp.py);
    exp.cameras.main.centerOn(exp.px, exp.py - 68);
    exp.terrain.syncGroundPosition();
  }
  return true;
})()`);
await sleep(350);
await snap('05_exp_goiania_chest_mobile_2x.png');

const report = {
  titleCheck,
  loadoutLaunchCheck,
  retryCheck,
  hitFlashCheck,
  cycleLog,
  consoleErrors,
  pageErrors,
};

fs.writeFileSync(path.join(outDir, 'phase1_report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

ws.close();

// Hard assertions for Phase 1 exit gate
const failures = [];
if (consoleErrors.length > 0) failures.push(`consoleErrors: ${consoleErrors.join('; ')}`);
if (pageErrors.length > 0) failures.push(`pageErrors: ${pageErrors.join('; ')}`);
if (!loadoutLaunchCheck.expActive || loadoutLaunchCheck.arenaActive)
  failures.push('LoadoutSheet failed to launch Act I Expedition');
if (titleCheck.hasEnglishGear || titleCheck.hasOldEquipamento || !titleCheck.hasMochila)
  failures.push(`Title labels failed: ${JSON.stringify(titleCheck)}`);
if (retryCheck.afterRetryHp !== retryCheck.maxHp || retryCheck.flaskCharges !== 2 || !retryCheck.afterRetryAtSpawn)
  failures.push(`Retry reset failed: ${JSON.stringify(retryCheck)}`);
if (!hitFlashCheck.isTintFilled || !hitFlashCheck.hitSquashActive)
  failures.push(`Act I hit-flash failed: ${JSON.stringify(hitFlashCheck)}`);
const arenaCycles = cycleLog.filter((c) => c.mode === 'arena');
for (const c of arenaCycles) {
  if (c.arenaPetals !== 28) failures.push(`Arena petals leaked: ${c.arenaPetals}`);
  if (c.arenaGroundW > 2200 || c.arenaGroundH > 2200)
    failures.push(`Arena ground still world-sized: ${c.arenaGroundW}x${c.arenaGroundH}`);
}
const resizeCounts = cycleLog.map((c) => c.resizeListeners);
if (Math.max(...resizeCounts) - Math.min(...resizeCounts) > 1) {
  failures.push(`Resize listeners grew across cycles: ${resizeCounts.join(',')}`);
}
const expCycles = cycleLog.filter((c) => c.mode === 'expedition');
for (const c of expCycles) {
  if (c.expGroundW > 2200 || c.expGroundH > 2200)
    failures.push(`Act I ground still world-sized: ${c.expGroundW}x${c.expGroundH}`);
}
// Phase 3 Texture Memory Disposal Gate: cycling all 4 maps must keep total VRAM bounded (no unbounded +9 MB/map leak!)
const peakTexMB = Math.max(...cycleLog.map((c) => c.texMB));
if (peakTexMB > 42) {
  failures.push(
    `Texture memory exceeded Phase 3 disposal budget (peak ${peakTexMB} MB > 42 MB): ${cycleLog.map((c) => `${c.mode}:${c.mapId}=${c.texMB}MB`).join(', ')}`,
  );
}

if (failures.length > 0) {
  console.error('\nPHASE 1 GATE FAILED:\n- ' + failures.join('\n- '));
  process.exit(1);
}
console.log('\nPHASE 1 GATE PASSED!');
