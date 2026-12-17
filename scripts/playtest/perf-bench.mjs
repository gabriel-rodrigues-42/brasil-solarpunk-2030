#!/usr/bin/env node
/**
 * Repeatable CPU/memory benchmark for the Phaser game loop (dev server only: needs window.__game).
 *
 * Usage: node scripts/playtest/perf-bench.mjs <cdpPort> <outDir> [label]
 *   env PLAYTEST_URL   dev server origin (default http://127.0.0.1:5173)
 *   env SCENARIOS      comma list (default: arena-desktop,arena-phone,expedition-desktop,expedition-phone)
 *   env BENCH_SEC      measured wall seconds per scenario (default 40, after a 6 s warm-up)
 *   env QUALITY        graphicsQuality saved in the profile before boot: auto | high | low (default high)
 *   env PROFILE=1      also record a CDP CPU profile per scenario (<outDir>/<label>_<scenario>.cpuprofile)
 *
 * Scenarios are seeded (?seed=7) and scripted, so before/after runs are comparable:
 *  - arena: Goiânia, threat fast-forwarded to 6:00 (≈100 live enemies), hero kept alive, circle-strafing.
 *  - expedition: Congresso chapter, the hero visits each terrace for a quarter of the run and walks into
 *    the nearest living enemy (auto-attacks, skills and dashes fire), kept alive.
 * Headless SwiftShader fps is NOT representative: the numbers that matter are the main-thread CPU cost of
 * each game.step (update + render submission), long frames, heap and object/draw-call counts.
 * Phone = 390×844 CSS px at DPR 3 (the game renders a DPR-scaled backbuffer, capped by getRenderDpr).
 */
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2]);
const outDir = process.argv[3] || 'playtest-out/perf';
const label = process.argv[4] || 'run';
if (!port) {
  console.error('Usage: node scripts/playtest/perf-bench.mjs <cdpPort> <outDir> [label]');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const ORIGIN = process.env.PLAYTEST_URL ?? 'http://127.0.0.1:5173';
const BENCH_SEC = Number(process.env.BENCH_SEC ?? 40);
const WARMUP_SEC = 6;
const QUALITY = process.env.QUALITY ?? 'high';
const SCENARIOS = (process.env.SCENARIOS ?? 'arena-desktop,arena-phone,expedition-desktop,expedition-phone')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const VIEWPORTS = {
  desktop: { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false },
  phone: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const pageTarget = targets.find((t) => t.type === 'page');
if (!pageTarget) throw new Error(`No page target on CDP port ${port}`);
const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});

let seq = 0;
const pending = new Map();
let errors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { res, rej } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) rej(new Error(msg.error.message));
    else res(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    errors.push((d.exception?.description || d.text || 'exception').slice(0, 300));
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    errors.push(
      msg.params.args
        .map((a) => a.value ?? a.description)
        .join(' ')
        .slice(0, 300),
    );
  }
});
const cdp = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evalJs = async (expression) => {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result?.value;
};
const waitFor = async (expr, timeoutMs, what) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await evalJs(`Boolean(${expr})`).catch(() => false)) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${what}`);
};

const KEYS = { w: ['KeyW', 87], a: ['KeyA', 65], s: ['KeyS', 83], d: ['KeyD', 68], ' ': ['Space', 32] };
const held = new Set();
const key = (k, type) =>
  cdp('Input.dispatchKeyEvent', {
    type,
    key: k,
    code: KEYS[k][0],
    windowsVirtualKeyCode: KEYS[k][1],
    nativeVirtualKeyCode: KEYS[k][1],
  });
const setHeld = async (want) => {
  for (const k of ['w', 'a', 's', 'd']) {
    if (want.has(k) && !held.has(k)) {
      await key(k, 'keyDown');
      held.add(k);
    } else if (!want.has(k) && held.has(k)) {
      await key(k, 'keyUp');
      held.delete(k);
    }
  }
};
const steerToward = (dx, dy) => {
  const want = new Set();
  if (dx > 12) want.add('d');
  if (dx < -12) want.add('a');
  if (dy > 12) want.add('s');
  if (dy < -12) want.add('w');
  return setHeld(want);
};

// Counts WebGL draw calls (all contexts) before any page script runs; reset by the step wrapper per frame.
const DRAW_COUNTER = `(() => {
  window.__perfDraws = 0;
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const orig = C.prototype[fn];
      if (!orig) continue;
      C.prototype[fn] = function (...args) { window.__perfDraws++; return orig.apply(this, args); };
    }
  }
})();`;

// Wraps the TimeStep callback (game.step bound at boot) to time update vs render per frame.
const INSTALL_STEP_PROBE = `(() => {
  const g = window.__game;
  if (g.__perfProbe) return true;
  const probe = { step: [], update: [], render: [], draws: [], recording: false, preRenderAt: 0 };
  g.events.on('prerender', () => { probe.preRenderAt = performance.now(); });
  const loop = g.loop;
  const original = loop.callback;
  loop.callback = (time, delta) => {
    const t0 = performance.now();
    probe.preRenderAt = 0;
    window.__perfDraws = 0;
    original(time, delta);
    if (!probe.recording) return;
    const t1 = performance.now();
    probe.step.push(t1 - t0);
    if (probe.preRenderAt) {
      probe.update.push(probe.preRenderAt - t0);
      probe.render.push(t1 - probe.preRenderAt);
    }
    probe.draws.push(window.__perfDraws);
  };
  g.__perfProbe = probe;
  return true;
})()`;

// Engine-wide object/texture/tween/particle counts across running scenes.
const SNAPSHOT = `(() => {
  const g = window.__game;
  const out = { objects: 0, displayList: 0, graphics: 0, texts: 0, emitters: 0, particles: 0, tweens: 0, timers: 0,
    textures: 0, textureMB: 0, canvasTextures: 0, heapMB: 0, backbuffer: g.scale.width + 'x' + g.scale.height,
    renderDpr: g.registry.get('renderDpr'), quality: g.registry.get('graphicsQualityEffective') ?? null,
    resizeListeners: g.scale.listenerCount('resize') };
  const visit = (o) => {
    out.objects++;
    if (o.type === 'Graphics') out.graphics++;
    else if (o.type === 'Text') out.texts++;
    else if (o.type === 'ParticleEmitter') { out.emitters++; out.particles += o.getAliveParticleCount?.() ?? 0; }
    if (o.list) for (const c of o.list) visit(c);
  };
  for (const s of g.scene.getScenes(true)) {
    out.displayList += s.children.list.length;
    for (const o of s.children.list) visit(o);
    out.tweens += s.tweens?.getTweens?.().length ?? 0;
    out.timers += s.time?.getAllEvents?.().length ?? 0;
  }
  let bytes = 0;
  for (const k of g.textures.getTextureKeys()) {
    const t = g.textures.get(k);
    out.textures++;
    for (const src of t.source ?? []) {
      bytes += (src.width || 0) * (src.height || 0) * 4;
      if (src.isCanvas) out.canvasTextures++;
    }
  }
  out.textureMB = +(bytes / 1048576).toFixed(1);
  out.heapMB = performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : 0;
  return out;
})()`;

function stats(arr) {
  if (!arr.length) return { n: 0 };
  const s = [...arr].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  return {
    n: arr.length,
    mean: +mean.toFixed(2),
    p50: +q(0.5).toFixed(2),
    p95: +q(0.95).toFixed(2),
    p99: +q(0.99).toFixed(2),
    max: +s[s.length - 1].toFixed(2),
  };
}

function summarizeProfile(profile, topN = 25) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const self = new Map();
  const dt = profile.timeDeltas;
  for (let i = 0; i < profile.samples.length; i++) {
    const n = byId.get(profile.samples[i]);
    const cf = n.callFrame;
    const k = `${cf.functionName || '(anon)'} ${cf.url.split('/').slice(-2).join('/').split('?')[0]}:${cf.lineNumber + 1}`;
    self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0));
  }
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  return [...self.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([k, us]) => `${((us / total) * 100).toFixed(1).padStart(5)}%  ${k}`);
}

async function bootGame(viewport) {
  await cdp('Emulation.setDeviceMetricsOverride', viewport);
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: viewport.mobile, maxTouchPoints: 5 });
  await cdp('Page.navigate', { url: `${ORIGIN}/?mute=1` });
  await waitFor(
    `location.href.startsWith(${JSON.stringify(ORIGIN)}) && document.readyState === 'complete'`,
    30000,
    'page load',
  );
  // Seeded profile: auto-upgrade on (no choice dialogs), first-run helpers done, forced graphics quality.
  await evalJs(`(() => {
    const key = 'brasil_solarpunk_profile_v2';
    const cur = JSON.parse(localStorage.getItem(key) || '{}');
    Object.assign(cur, { autoUpgrade: true, runsStarted: 9, lang: 'pt', graphicsQuality: ${JSON.stringify(QUALITY)} });
    localStorage.setItem(key, JSON.stringify(cur));
    return true;
  })()`);
}

async function startArena() {
  await cdp('Page.navigate', { url: `${ORIGIN}/?mute=1&seed=7&map=goiania` });
  const PLAY = `[...document.querySelectorAll('button')].find((b) => /JOGAR|PLAY/i.test(b.textContent))`;
  await waitFor(PLAY, 60000, 'PLAY button');
  await evalJs(`${PLAY}?.click()`);
  await waitFor(`window.__game?.scene.getScene('ArenaScene')?.running`, 60000, 'ArenaScene running');
  await evalJs(INSTALL_STEP_PROBE);
  await evalJs(`(() => { const s = window.__game.scene.getScene('ArenaScene'); s.threatSec = 360; return true; })()`);
}

async function startExpedition() {
  await startArena();
  await evalJs(`(() => {
    const g = window.__game;
    g.registry.set('pendingExpeditionConfig', {
      mapId: 'congress', lang: 'pt', cosmetic: 'default', reduceShake: false,
      equippedGear: { tool: 'tool_manopla_base' }, ownedGear: [{ id: 'tool_manopla_base', level: 1, obtainedAt: 'starter' }],
      heroLevel: 6, heroXp: 0, playerKey: 'perf-bench', nicknameSeed: 1, heroic: false,
    });
    g.scene.stop('ArenaScene');
    g.scene.start('ExpeditionScene');
    return true;
  })()`);
  await waitFor(`window.__game.scene.getScene('ExpeditionScene')?.running`, 60000, 'ExpeditionScene running');
}

// One scripted tick of the arena driver: keep alive, dismiss modals, circle-strafe around the map centre.
async function driveArena(tSec) {
  const st = await evalJs(`(() => {
    const s = window.__game.scene.getScene('ArenaScene');
    if (!s?.player) return null;
    s.hp = s.maxHp;
    if (s.threatSec < 360) s.threatSec = 360;
    const btns = [...document.querySelectorAll('button')];
    const pick = (re) => { const b = btns.find((x) => re.test(x.textContent)); if (b) { b.click(); return true; } return false; };
    pick(/^\\s*(Aprovar|Pass)\\s*$/) || pick(/Sair da feira|Leave fair/) || pick(/Auto daqui pra frente|Auto from now on/) ||
      pick(/Reviver|Revive/) || pick(/Prorroga|Overtime|Modo Infinito|Endless/);
    const b = s.cameras.main.getBounds();
    return { px: s.player.x, py: s.player.y, cx: b.centerX, cy: b.centerY, enemies: s.enemies.length, gameSec: s.timeSurvivedSec, paused: s.paused };
  })()`);
  if (!st) return null;
  const ang = tSec * 0.6;
  const tx = st.cx + Math.cos(ang) * 420;
  const ty = st.cy + Math.sin(ang) * 420;
  await steerToward(tx - st.px, ty - st.py);
  return st;
}

// Expedition driver: each quarter of the run sits on the next terrace, walking into the nearest live enemy.
async function driveExpedition(tSec, totalSec) {
  const tier = Math.min(4, 1 + Math.floor((tSec / totalSec) * 4));
  const st = await evalJs(`(() => {
    const s = window.__game.scene.getScene('ExpeditionScene');
    if (!s?.running) return null;
    s.hp = s.maxHp;
    if (s.paused) { const b = document.querySelector('[role="dialog"] button'); b?.click(); s.paused = false; }
    if (s.currentTier !== ${tier}) {
      const t = s.expDef.tiers[${tier} - 1];
      s.currentTier = ${tier};
      s.checkpointTier = ${tier};
      s.px = t.campPos.x; s.py = t.campPos.y - 40;
      s.cameras.main.centerOn(s.px, s.py - 68);
    }
    let best = null; let bestD = Infinity;
    for (const e of s.encounters.enemies) {
      if (e.tierIndex !== s.currentTier || e.hp <= 0) continue;
      const d = Math.hypot(e.x - s.px, e.y - s.py);
      if (d < bestD) { bestD = d; best = e; }
    }
    return { px: s.px, py: s.py, tx: best ? best.x : s.px, ty: best ? best.y + 60 : s.py, enemies: s.encounters.enemies.length, gameSec: s.timeSec, paused: s.paused };
  })()`);
  if (!st) return null;
  await steerToward(st.tx - st.px, st.ty - st.py);
  if (Math.floor(tSec * 2) % 5 === 0) {
    await key(' ', 'keyDown');
    await key(' ', 'keyUp');
  }
  return st;
}

async function runScenario(name) {
  const [mode, device] = name.split('-');
  const viewport = VIEWPORTS[device];
  errors = [];
  await bootGame(viewport);
  if (mode === 'arena') await startArena();
  else await startExpedition();
  const drive = mode === 'arena' ? (t) => driveArena(t) : (t) => driveExpedition(t, WARMUP_SEC + BENCH_SEC);

  const t0 = Date.now();
  let recording = false;
  const snapshots = [];
  let lastSnap = 0;
  let maxEnemies = 0;
  let profiling = false;
  let gameSecStart = null;
  let gameSecEnd = null;
  let pausedPolls = 0;
  while ((Date.now() - t0) / 1000 < WARMUP_SEC + BENCH_SEC) {
    const tSec = (Date.now() - t0) / 1000;
    if (!recording && tSec >= WARMUP_SEC) {
      recording = true;
      await cdp('HeapProfiler.collectGarbage').catch(() => {});
      await evalJs(
        `(() => { const p = window.__game.__perfProbe; p.step.length = p.update.length = p.render.length = p.draws.length = 0; p.recording = true; return true; })()`,
      );
      if (process.env.PROFILE) {
        await cdp('Profiler.enable');
        await cdp('Profiler.setSamplingInterval', { interval: 200 });
        await cdp('Profiler.start');
        profiling = true;
      }
    }
    const st = await drive(tSec);
    if (st) {
      maxEnemies = Math.max(maxEnemies, st.enemies);
      if (recording) {
        gameSecStart ??= st.gameSec;
        gameSecEnd = st.gameSec;
        if (st.paused) pausedPolls++;
      }
    }
    if (recording && tSec - lastSnap >= 5) {
      lastSnap = tSec;
      snapshots.push(await evalJs(SNAPSHOT));
    }
    await sleep(200);
  }
  await setHeld(new Set());
  if (profiling) {
    const { profile } = await cdp('Profiler.stop');
    fs.writeFileSync(path.join(outDir, `${label}_${name}.cpuprofile`), JSON.stringify(profile));
    fs.writeFileSync(path.join(outDir, `${label}_${name}_top.txt`), summarizeProfile(profile, 60).join('\n') + '\n');
  }
  const probe = await evalJs(`(() => { const p = window.__game.__perfProbe; p.recording = false;
    return { step: p.step, update: p.update, render: p.render, draws: p.draws }; })()`);
  await cdp('HeapProfiler.collectGarbage').catch(() => {});
  const finalSnap = await evalJs(SNAPSHOT);
  const peak = (k) => Math.max(...snapshots.map((s) => s[k]), finalSnap[k]);
  return {
    scenario: name,
    frames: probe.step.length,
    stepMs: stats(probe.step),
    updateMs: stats(probe.update),
    renderMs: stats(probe.render),
    longFrames33: probe.step.filter((v) => v > 33).length,
    longFrames16: probe.step.filter((v) => v > 16.7).length,
    drawCalls: stats(probe.draws),
    maxEnemies,
    gameSecAdvanced: +((gameSecEnd ?? 0) - (gameSecStart ?? 0)).toFixed(1),
    pausedPolls,
    peak: {
      heapMB: peak('heapMB'),
      objects: peak('objects'),
      displayList: peak('displayList'),
      graphics: peak('graphics'),
      texts: peak('texts'),
      emitters: peak('emitters'),
      particles: peak('particles'),
      tweens: peak('tweens'),
      timers: peak('timers'),
    },
    afterGc: finalSnap,
    errors: errors.slice(0, 10),
  };
}

await cdp('Runtime.enable');
await cdp('Page.enable');
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: DRAW_COUNTER });

const results = [];
for (const name of SCENARIOS) {
  process.stdout.write(`${label} ${name} … `);
  try {
    const r = await runScenario(name);
    results.push(r);
    console.log(
      `step p50 ${r.stepMs.p50} p95 ${r.stepMs.p95} p99 ${r.stepMs.p99} ms, >33ms ${r.longFrames33}/${r.frames}, ` +
        `draws p50 ${r.drawCalls.p50}, objects ${r.peak.objects}, heap ${r.peak.heapMB} MB, errors ${r.errors.length}`,
    );
  } catch (err) {
    console.log(`FAILED: ${err.message}`);
    results.push({ scenario: name, failed: err.message, errors });
  }
}
await cdp('Emulation.clearDeviceMetricsOverride');
const file = path.join(outDir, `${label}.json`);
fs.writeFileSync(file, JSON.stringify({ label, quality: QUALITY, benchSec: BENCH_SEC, results }, null, 1));
console.log(`wrote ${file}`);
ws.close();
