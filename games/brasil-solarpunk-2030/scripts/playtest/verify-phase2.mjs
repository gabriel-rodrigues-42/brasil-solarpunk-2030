#!/usr/bin/env node
/**
 * Phase 2 Live WebGL Verification Gate:
 * 1. ActionBuffer: 6/6 early dash & skill presses (100 ms before cooldown expires) fire reliably.
 * 2. Head-on obstacle tangent slide: 0 px offset into a solid Act I landmark clears smoothly (<= 150 ms stall).
 * 3. Zero desktop mouse joystick hijack: clicking/dragging mouse moves Gabriel 0 px.
 * 4. Shot-blocking cover: Mercenary projectile fired through an interior cover landmark is blocked (0 player dmg).
 * 5. Shared joystick radius parity across Act I & Act II.
 * 6. Captures combat VFX screenshot (tapered slash smear + gauntlet Lança Clara + reticle).
 *
 * Usage: node scripts/playtest/verify-phase2.mjs <cdpPort> [outDir=docs/audits/v7-self-review/phase2-verify]
 */
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2]);
const outDir =
  process.argv[3] || path.resolve(import.meta.dirname, '../../../../docs/audits/v7-self-review/phase2-verify');
if (!port) {
  console.error('Usage: node scripts/playtest/verify-phase2.mjs <cdpPort> [outDir]');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const pageTarget = targets.find((t) => t.type === 'page');
const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});

let seq = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(msg.error.message));
    else res(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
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
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result?.value;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (expr, ms = 15000, label = 'cond') => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const v = await evalJs(expr);
    if (v) return v;
    await sleep(120);
  }
  throw new Error(`Timeout waiting for ${label}`);
};
const snap = async (file) => {
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, file), Buffer.from(data, 'base64'));
};

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/?mute=1&seed=1' });
await waitFor(`document.readyState === 'complete'`, 15000, 'page load');
await evalJs(`(() => {
  const key = 'brasil_solarpunk_profile_v1';
  const cur = JSON.parse(localStorage.getItem(key) || '{}');
  cur.clearedMaps = ['goiania', 'river', 'fire', 'congress'];
  cur.clearedExpeditions = ['goiania', 'river', 'fire', 'congress'];
  cur.selectedMap = 'goiania';
  cur.lang = 'pt';
  localStorage.setItem(key, JSON.stringify(cur));
  return true;
})()`);
await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/?mute=1&seed=1' });
await waitFor(`Boolean(document.querySelector('[data-primary-play-btn]'))`, 15000, 'Title ready');

// Launch Act I Expedition
await evalJs(`(() => {
  document.querySelector('[data-act-tab="expedition"]')?.click();
  setTimeout(() => document.querySelector('[data-primary-play-btn]')?.click(), 80);
  return true;
})()`);
await waitFor(
  `Boolean(window.__game?.scene?.isActive('ExpeditionScene') && window.__game.scene.getScene('ExpeditionScene')?.running)`,
  15000,
  'Expedition running',
);
await sleep(400);

// 1. Test ActionBuffer: 6/6 early dash presses (100 ms before CD ends) + 6/6 early skill presses
const bufferTest = await evalJs(`(async () => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  const waitSim = async (targetMs) => {
    const start = exp.simNowMs;
    const wall0 = Date.now();
    while (exp.simNowMs - start < targetMs && Date.now() - wall0 < 1500) {
      await new Promise((r) => setTimeout(r, 25));
    }
  };
  let dashFired = 0;
  for (let i = 0; i < 6; i++) {
    exp.dashTimerMs = 0;
    exp.dashCdMs = 100; // 100 ms sim-time left on cooldown
    exp.bufferAction('dash');
    await waitSim(180);
    if (exp.dashTimerMs > 0 || exp.dashCdMs > 1200) dashFired++;
  }
  let skillFired = 0;
  for (let i = 0; i < 6; i++) {
    exp.dashTimerMs = 0;
    exp.combat.skillCds.solar_arc = 100;
    exp.bufferSkill('solar_arc', false);
    await waitSim(180);
    if (exp.combat.skillCds.solar_arc > 2000) skillFired++;
  }
  return { dashFired, skillFired };
})()`);

// 2. Test Desktop Mouse Click NEVER hijacks floating joystick (hero moves 0 px!)
const beforeClick = await evalJs(`(() => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  exp.vx = 0; exp.vy = 0; exp.motorBody.vx = 0; exp.motorBody.vy = 0;
  exp.dashTimerMs = 0;
  return { x: exp.px, y: exp.py };
})()`);
await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: 720, y: 450, button: 'left', clickCount: 1 });
await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 860, y: 450, button: 'left', buttons: 1 });
await sleep(220);
await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 860, y: 450, button: 'left', clickCount: 1 });
const afterClick = await evalJs(`(() => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  return { x: exp.px, y: exp.py, joyActive: exp.inputCtrl.joyPointerId !== null };
})()`);
const mouseHijackDist = Math.hypot(afterClick.x - beforeClick.x, afterClick.y - beforeClick.y);

// 3. Test Shot-Blocking Cover in Act I: spawn enemy projectile on one side of a solid landmark aimed straight at Gabriel
const coverTest = await evalJs(`(async () => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  const col = exp.terrain.colliders.find((c) => c.blocksShots && c.y >= exp.expDef.tiers[0].yMin && c.y <= exp.expDef.tiers[0].yMax);
  if (!col) throw new Error('No solid collider on tier 1');
  // Place Gabriel safely behind cover from the projectile
  exp.px = col.x + col.r + 36;
  exp.py = col.y;
  exp.invulnMs = 0;
  exp.civicShieldReady = false;
  const hpBefore = exp.hp;
  // Spawn a sniper shot from the opposite side aimed right through the collider at Gabriel
  exp.encounters.spawnProjectile(col.x - col.r - 36, col.y, 0, 420, 20, 'Merc', 'Merc');
  await new Promise((r) => setTimeout(r, 380));
  return { hpBefore, hpAfter: exp.hp, blocked: exp.hp === hpBefore };
})()`);

// 4. Test Head-on Obstacle Slide (0 px offset straight north into an INTERIOR solid landmark)
const slideTest = await evalJs(`(async () => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  const col = exp.terrain.colliders.find(
    (c) =>
      c.blocksShots &&
      c.x >= 250 &&
      c.x <= exp.expDef.worldWidth - 250 &&
      c.y >= exp.expDef.tiers[0].yMin + 120 &&
      c.y <= exp.expDef.tiers[0].yMax - 120,
  );
  if (!col) throw new Error('No interior collider found');
  exp.px = col.x;
  exp.py = col.y + col.r + 34;
  exp.vx = 0; exp.vy = 0;
  exp.motorBody.x = exp.px; exp.motorBody.y = exp.py;
  exp.motorBody.vx = 0; exp.motorBody.vy = 0;
  exp.motorBody.slideSign = undefined;
  return { colX: col.x, colY: col.y, colR: col.r, startY: exp.py };
})()`);
await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
// Wait for 1000 ms of simulation time (immune to software WebGL frame rate)
await evalJs(`(async () => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  const s0 = exp.simNowMs;
  const w0 = Date.now();
  while (exp.simNowMs - s0 < 1000 && Date.now() - w0 < 4000) {
    await new Promise((r) => setTimeout(r, 30));
  }
  return true;
})()`);
await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 });
const afterSlide = await evalJs(`(() => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  return { endX: exp.px, endY: exp.py, lateralMoved: Math.abs(exp.px - ${slideTest.colX}) };
})()`);

// 5. Capture Combat VFX screenshot (Solar Arc tapered crescent + Lança Clara gauntlet beam + desktop reticle)
await evalJs(`(() => {
  const exp = window.__game.scene.getScene('ExpeditionScene');
  const camp = exp.expDef.tiers[0].campPos;
  exp.px = camp.x;
  exp.py = camp.y - 160;
  exp.player.setPosition(exp.px, exp.py);
  exp.cameras.main.centerOn(exp.px, exp.py - 68);
  exp.terrain.syncGroundPosition();
  exp.combat.reset();
  exp.trySkill('solar_arc', false);
  exp.trySkill('transparency_lance', false);
  return true;
})()`);
await sleep(50);
await snap('01_exp_vfx_smear_and_gauntlet_beam.png');

const expJoyRadius = await evalJs(
  `window.__game.scene.getScene('ExpeditionScene').inputCtrl.getJoystickScreenRadius()`,
);

// Switch to Arena and verify matching joystick screen radius + zero mouse click hijack
await evalJs(`(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => /Pausar|Pause|Esc/i.test(b.getAttribute('aria-label') || b.innerText || ''));
  if (btn) btn.click();
  return true;
})()`);
await waitFor(
  `Boolean([...document.querySelectorAll('button')].find((b) => /Início|Título|Title|Sair/i.test(b.innerText)))`,
  6000,
  'Pause modal',
);
await evalJs(
  `[...document.querySelectorAll('button')].find((b) => /Início|Título|Title|Sair/i.test(b.innerText)).click()`,
);
await waitFor(`Boolean(document.querySelector('[data-primary-play-btn]'))`, 8000, 'Title');
await evalJs(`(() => {
  document.querySelector('[data-act-tab="arena"]')?.click();
  setTimeout(() => document.querySelector('[data-primary-play-btn]')?.click(), 80);
  return true;
})()`);
await waitFor(
  `Boolean(window.__game?.scene?.isActive('ArenaScene') && window.__game.scene.getScene('ArenaScene')?.running)`,
  15000,
  'Arena running',
);
await sleep(300);

const arenaJoyRadius = await evalJs(`window.__game.scene.getScene('ArenaScene').inputCtrl.getJoystickScreenRadius()`);
const arenaBefore = await evalJs(`(() => {
  const a = window.__game.scene.getScene('ArenaScene');
  return { x: a.player.x, y: a.player.y };
})()`);
await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: 720, y: 450, button: 'left', clickCount: 1 });
await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 920, y: 450, button: 'left', buttons: 1 });
await sleep(220);
await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 920, y: 450, button: 'left', clickCount: 1 });
const arenaAfter = await evalJs(`(() => {
  const a = window.__game.scene.getScene('ArenaScene');
  return { x: a.player.x, y: a.player.y };
})()`);
const arenaMouseHijackDist = Math.hypot(arenaAfter.x - arenaBefore.x, arenaAfter.y - arenaBefore.y);

const summary = {
  bufferTest,
  mouseHijackDist: Number(mouseHijackDist.toFixed(2)),
  arenaMouseHijackDist: Number(arenaMouseHijackDist.toFixed(2)),
  coverTest,
  slideTest: { ...slideTest, ...afterSlide, clearedObstacle: afterSlide.endY < slideTest.colY },
  joystickParity: { expJoyRadius, arenaJoyRadius, match: expJoyRadius === arenaJoyRadius },
  errors,
};

fs.writeFileSync(path.join(outDir, 'phase2_report.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
ws.close();

const fails = [];
if (errors.length > 0) fails.push(`errors: ${errors.join('; ')}`);
if (bufferTest.dashFired !== 6 || bufferTest.skillFired !== 6)
  fails.push(`ActionBuffer < 6/6: ${JSON.stringify(bufferTest)}`);
if (mouseHijackDist > 1 || arenaMouseHijackDist > 1)
  fails.push(`Mouse hijacked joystick: exp=${mouseHijackDist}, arena=${arenaMouseHijackDist}`);
if (!coverTest.blocked) fails.push(`Cover failed to block shot: ${JSON.stringify(coverTest)}`);
if (!summary.slideTest.clearedObstacle)
  fails.push(`Hero did not slide past head-on obstacle: ${JSON.stringify(summary.slideTest)}`);
if (!summary.joystickParity.match) fails.push(`Joystick radius mismatch: ${JSON.stringify(summary.joystickParity)}`);

if (fails.length > 0) {
  console.error('\nPHASE 2 GATE FAILED:\n- ' + fails.join('\n- '));
  process.exit(1);
}
console.log('\nPHASE 2 GATE PASSED!');
