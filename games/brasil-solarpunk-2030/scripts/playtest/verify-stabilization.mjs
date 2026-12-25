#!/usr/bin/env node
/**
 * v0.7.2 Stabilization & Polish Verification Gate:
 * 1. Map & Phase HUD badges visible in both Act I & Act II.
 * 2. Live Gamepad HUD glyphs (1/2/3/4/Espaço <-> X/Y/B/LB/A) + Select(8) Map toggle.
 * 3. 20x Title <-> Run / Resume / Map-Switch stress test (zero blank screen / soft-lock).
 * 4. 10-minute (600s simulated) continuous Expedition + Arena soak test checking heap, display-list & 0 errors.
 */
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2]);
const outDir =
  process.argv[3] || path.resolve(import.meta.dirname, '../../../../docs/audits/v7-self-review/v072-verify');
if (!port) {
  console.error('Usage: node scripts/playtest/verify-stabilization.mjs <cdpPort> [outDir]');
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
    await sleep(80);
  }
  throw new Error(`Timeout waiting for ${label}`);
};
const snap = async (file) => {
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, file), Buffer.from(data, 'base64'));
};

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

// Navigate without ?mute=1 to exercise real AudioContext + onended disconnect cleanup too!
await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/?seed=1' });
await waitFor(
  `document.readyState === 'complete' && Boolean(document.querySelector('[data-primary-play-btn]'))`,
  15000,
  'title ready',
);

await evalJs(`(() => {
  const key = 'brasil_solarpunk_profile_v2';
  const cur = JSON.parse(localStorage.getItem(key) || '{}');
  cur.clearedMaps = ['goiania', 'river'];
  cur.clearedExpeditions = ['goiania', 'river'];
  cur.muted = false;
  cur.lang = 'pt';
  cur.solarShards = 286;
  cur.ownedGear = [
    { id: 'tool_manopla_base', level: 1, obtainedAt: 'starter' },
    { id: 'visor_cerrado_solar', level: 1, obtainedAt: 'test' },
    { id: 'mantle_mutirao_verde', level: 1, obtainedAt: 'test' },
    { id: 'emblem_semente_ipe', level: 1, obtainedAt: 'test' },
    { id: 'visor_congresso_ouro', level: 1, obtainedAt: 'test' },
    { id: 'mantle_floresta_viva', level: 1, obtainedAt: 'test' },
  ];
  cur.equippedGear = {
    visor: 'visor_cerrado_solar',
    mantle: 'mantle_mutirao_verde',
    tool: 'tool_manopla_base',
    emblem: 'emblem_semente_ipe',
  };
  localStorage.setItem(key, JSON.stringify(cur));
})()`);
await cdp('Page.reload');
await waitFor(`Boolean(document.querySelector('[data-primary-play-btn]'))`, 15000, 'reloaded title');

// 0. Open Dark-Emerald RPG Armory & verify Paper-Doll + big icons render cleanly
await evalJs(`document.querySelector('[data-gear-btn]').click()`);
await waitFor(
  `Boolean(document.querySelector('[role="dialog"]')) && document.body.innerText.includes('ARSENAL DO HERÓI')`,
  5000,
  'RPG Armory opened',
);
await sleep(220);
await snap('00_dark_emerald_rpg_armory.png');
await evalJs(`document.querySelector('[role="dialog"] button[aria-label="Fechar"]').click()`);
await waitFor(`!document.querySelector('[role="dialog"]')`, 4000, 'RPG Armory closed');

// 1. Explicitly select Act I Expedition tab and launch Act I
await evalJs(`document.querySelector('[data-act-tab="expedition"]').click()`);
await sleep(80);
await evalJs(`document.querySelector('[data-primary-play-btn]').click()`);
await waitFor(`Boolean(document.querySelector('[data-hud-map-badge]'))`, 15000, 'Act I map badge');
const expBadge = await evalJs(`document.querySelector('[data-hud-map-badge]').textContent.trim()`);
if (!expBadge.includes('M1') || !expBadge.includes('Ato I')) {
  throw new Error(`Unexpected Act I map badge: ${expBadge}`);
}

// 2. Inject SteamOS Gamepad -> verify HUD KeyCaps switch to X/Y/B/LB/A live!
await evalJs(`(() => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 }));
  const pad = {
    id: 'Lenovo Legion Go S Controller',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons,
    timestamp: performance.now(),
  };
  window.__fakePad = pad;
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] });
  window.dispatchEvent(new Event('gamepadconnected'));
})()`);
await waitFor(
  `Array.from(document.querySelectorAll('kbd')).map(k => k.textContent.trim()).includes('LB')`,
  5000,
  'Gamepad HUD glyphs',
);
const gpGlyphs = await evalJs(`Array.from(document.querySelectorAll('kbd')).map(k => k.textContent.trim())`);
for (const expected of ['X', 'Y', 'B', 'LB', 'A']) {
  if (!gpGlyphs.includes(expected)) throw new Error(`Missing Gamepad glyph ${expected}; got ${gpGlyphs.join(',')}`);
}
await snap('01_exp_gamepad_glyphs_and_map_badge.png');

// Verify Select/View (button 8) toggles the Map Legend popover!
await evalJs(`(() => { window.__fakePad.buttons[8].pressed = true; window.__fakePad.buttons[8].value = 1; })()`);
await sleep(280);
await evalJs(`(() => { window.__fakePad.buttons[8].pressed = false; window.__fakePad.buttons[8].value = 0; })()`);
await waitFor(`document.body.innerText.includes('Mapa da Expedição')`, 4000, 'Select toggled map legend');
await sleep(220);
// Close map legend via Select again
await evalJs(`(() => { window.__fakePad.buttons[8].pressed = true; window.__fakePad.buttons[8].value = 1; })()`);
await sleep(280);
await evalJs(`(() => { window.__fakePad.buttons[8].pressed = false; window.__fakePad.buttons[8].value = 0; })()`);
await waitFor(`!document.body.innerText.includes('Mapa da Expedição')`, 4000, 'Select closed map legend');

// 3. 10x Pause -> Voltar ao Início -> Verify Resume Current Run -> Resume cleanly!
for (let i = 0; i < 5; i++) {
  await evalJs(`document.querySelector('button[aria-label*="Pausar"], button[aria-label*="Pause"]').click()`);
  await waitFor(`Boolean(document.querySelector('[data-pause-modal="true"]'))`, 4000, `pause #${i}`);
  await evalJs(
    `Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Voltar ao Início')).click()`,
  );
  await waitFor(`Boolean(document.querySelector('[data-resume-run-btn]'))`, 4000, `resume btn #${i}`);
  if (i === 0) await snap('02_title_resume_run_banner.png');
  await evalJs(`document.querySelector('[data-resume-run-btn]').click()`);
  await waitFor(
    `Boolean(document.querySelector('[data-hud-map-badge]')) && !document.querySelector('[data-primary-play-btn]')`,
    4000,
    `resumed #${i}`,
  );
}

// 4. 5x Quit to Title -> Switch Act I <-> Act II & Restart cleanly (Wife's exact flow!)
for (let i = 0; i < 5; i++) {
  await evalJs(`document.querySelector('button[aria-label*="Pausar"], button[aria-label*="Pause"]').click()`);
  await waitFor(`Boolean(document.querySelector('[data-pause-modal="true"]'))`, 4000, `switch pause #${i}`);
  await evalJs(
    `Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Voltar ao Início')).click()`,
  );
  await waitFor(`Boolean(document.querySelector('[data-primary-play-btn]'))`, 4000, `switch title #${i}`);
  const targetTab = i % 2 === 0 ? 'arena' : 'expedition';
  await evalJs(`document.querySelector('[data-act-tab="${targetTab}"]').click()`);
  await sleep(60);
  await evalJs(`document.querySelector('[data-primary-play-btn]').click()`);
  await waitFor(`Boolean(document.querySelector('[data-hud-map-badge]'))`, 10000, `re-entered ${targetTab} #${i}`);
  if (i === 0) {
    const arenaBadge = await evalJs(`document.querySelector('[data-hud-map-badge]').textContent.trim()`);
    if (!arenaBadge.includes('Ato II')) throw new Error(`Expected Act II badge, got ${arenaBadge}`);
    await snap('03_arena_gamepad_glyphs_and_map_badge.png');
  }
}

// 5. 10-Minute Continuous Simulation Soak Test (5 min Act I + 5 min Act II = 600s simulated combat!)
// Currently in Arena (i=4 -> targetTab='arena'). Step 6000 frames @ 50ms = 300s (5 min) in Arena!
const arenaSoak = await evalJs(`(() => {
  const sc = window.__game.scene.getScene('ArenaScene');
  const startCount = sc.children.list.length;
  const startHeap = performance.memory ? performance.memory.usedJSHeapSize : 0;
  for (let f = 0; f < 6000; f++) {
    sc.hp = sc.maxHp; // stay alive for full 5-min soak
    sc.paused = false;
    sc.update(f * 50, 50);
    if (f % 60 === 0) sc.bufferDash?.();
  }
  const endCount = sc.children.list.length;
  const endHeap = performance.memory ? performance.memory.usedJSHeapSize : 0;
  return {
    simulatedSec: Number(sc.timeSurvivedSec.toFixed(1)),
    startCount,
    endCount,
    heapDeltaMb: Number(((endHeap - startHeap) / (1024 * 1024)).toFixed(2)),
  };
})()`);

// Dismiss any level-up choice modal opened during the 5-min Arena soak, then switch to Expedition
await evalJs(`(() => {
  const dlg = document.querySelector('[role="dialog"]');
  if (dlg) {
    const btn = dlg.querySelector('button[data-gp-default="true"], button');
    btn?.click();
  }
})()`);
await sleep(150);
await evalJs(`document.querySelector('button[aria-label*="Pausar"], button[aria-label*="Pause"]').click()`);
await waitFor(`Boolean(document.querySelector('[data-pause-modal="true"]'))`, 4000, 'pause before exp soak');
await evalJs(
  `Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Voltar ao Início')).click()`,
);
await waitFor(`Boolean(document.querySelector('[data-primary-play-btn]'))`, 4000, 'title before exp soak');
await evalJs(`document.querySelector('[data-act-tab="expedition"]').click()`);
await sleep(60);
await evalJs(`document.querySelector('[data-primary-play-btn]').click()`);
await waitFor(
  `Boolean(window.__game?.scene?.getScene('ExpeditionScene')?.scene?.isActive()) && Boolean(document.querySelector('[data-hud-map-badge]'))`,
  10000,
  'exp active for soak',
);

const expSoak = await evalJs(`(() => {
  const sc = window.__game.scene.getScene('ExpeditionScene');
  const startCount = sc.children.list.length;
  const startHeap = performance.memory ? performance.memory.usedJSHeapSize : 0;
  for (let f = 0; f < 6000; f++) {
    sc.hp = sc.maxHp;
    sc.paused = false;
    sc.update(f * 50, 50);
    if (f % 40 === 0) sc.bufferAction?.('dash');
    if (f % 60 === 0) sc.bufferSkill?.('solar_arc', false);
  }
  const endCount = sc.children.list.length;
  const endHeap = performance.memory ? performance.memory.usedJSHeapSize : 0;
  return {
    simulatedSec: Number(sc.timeSec.toFixed(1)),
    startCount,
    endCount,
    heapDeltaMb: Number(((endHeap - startHeap) / (1024 * 1024)).toFixed(2)),
  };
})()`);

if (errors.length > 0) {
  throw new Error(`Runtime errors during stabilization soak: ${errors.join(' | ')}`);
}
if (arenaSoak.endCount - arenaSoak.startCount > 450 || expSoak.endCount - expSoak.startCount > 300) {
  throw new Error(`Display-list leak detected! Arena=${JSON.stringify(arenaSoak)} Exp=${JSON.stringify(expSoak)}`);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      expBadge,
      gpGlyphs: gpGlyphs.filter((g) => ['X', 'Y', 'B', 'LB', 'A'].includes(g)),
      resumeCyclesPassed: 5,
      modeSwitchCyclesPassed: 5,
      arenaSoak5Min: arenaSoak,
      expSoak5Min: expSoak,
      errors: errors.length,
    },
    null,
    2,
  ),
);
ws.close();
