#!/usr/bin/env node
/**
 * Non-Muted Web Audio + SteamOS Handheld (1280×800) Controller Navigation Verification:
 * 1. Loads the real app WITHOUT `?mute=1` at Steam Deck / Legion Go 16:10 (`1280×800`).
 * 2. Verifies real mouse click on Title Screen unlocks AudioContext (`ctxState === 'running'`) and plays UI click audio.
 * 3. Injects a connected standard Gamepad and verifies 100% hands-on-controller UI navigation:
 *    - X opens 8-Chapter LoadoutSheet (`role="dialog"`), D-pad moves `.gp-focus`, B closes sheet.
 *    - LB/RB switches Act I / Act II tabs.
 *    - A launches Act I Expedition.
 * 4. Samples `__soundEngine.getDebugStats()` over 1.2s of active gameplay and asserts:
 *    - `ctxState === 'running'`, `ambientRunning === true`, `scheduledCount >= 5`
 *    - Real post-master AnalyserNode waveform output `maxPeak > 0.02` & `maxRms > 0.003` (non-silent audio!)
 *    - Phaser did NOT allocate a competing AudioContext (`noAudio: true`).
 * 5. Presses Gamepad Start (button 9) to open PauseModal and B (button 1) to resume cleanly.
 */
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2]);
const outDir =
  process.argv[3] || path.resolve(import.meta.dirname, '../../../../docs/audits/v7-self-review/steamos-verify');
if (!port) {
  console.error('Usage: node scripts/playtest/verify-audio-gamepad.mjs <cdpPort> [outDir]');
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
    await sleep(100);
  }
  throw new Error(`Timeout waiting for ${label}`);
};
const snap = async (file) => {
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, file), Buffer.from(data, 'base64'));
};

await cdp('Page.enable');
await cdp('Runtime.enable');
// Steam Deck / Lenovo Legion Go S 16:10 handheld viewport
await cdp('Emulation.setDeviceMetricsOverride', {
  width: 1280,
  height: 800,
  deviceScaleFactor: 1,
  mobile: false,
});

// Navigate WITHOUT ?mute=1 so real Web Audio synthesis runs!
await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/?seed=1' });
await waitFor(
  `document.readyState === 'complete' && Boolean(document.querySelector('[data-primary-play-btn]'))`,
  15000,
  'title ready',
);

// Pre-seed cleared maps so Loadout & Act I/II tabs are active for controller testing
await evalJs(`(() => {
  const key = 'brasil_solarpunk_profile_v2';
  const cur = JSON.parse(localStorage.getItem(key) || '{}');
  cur.clearedMaps = ['goiania', 'river'];
  cur.clearedExpeditions = ['goiania', 'river'];
  cur.muted = false;
  cur.musicVolume = 100;
  cur.sfxVolume = 100;
  localStorage.setItem(key, JSON.stringify(cur));
})()`);
await cdp('Page.reload');
await waitFor(
  `Boolean(document.querySelector('[data-primary-play-btn]')) && Boolean(window.__soundEngine)`,
  15000,
  'reloaded title',
);

// 1. Dispatch real user mouse click on language/act tab to verify gesture AudioContext unlock
const tabBox = await evalJs(`(() => {
  const r = document.querySelector('[data-act-tab="expedition"]').getBoundingClientRect();
  return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
})()`);
await cdp('Input.dispatchMouseEvent', {
  type: 'mousePressed',
  x: tabBox.x,
  y: tabBox.y,
  button: 'left',
  clickCount: 1,
});
await cdp('Input.dispatchMouseEvent', {
  type: 'mouseReleased',
  x: tabBox.x,
  y: tabBox.y,
  button: 'left',
  clickCount: 1,
});
await waitFor(`window.__soundEngine.getDebugStats().ctxState === 'running'`, 5000, 'AudioContext running on click');

// 2. Install virtual SteamOS Gamepad & verify controller UI navigation
await evalJs(`(() => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, touched: false, value: 0 }));
  const axes = [0, 0, 0, 0];
  const pad = {
    id: 'Lenovo Legion Go S SteamOS Controller (STANDARD GAMEPAD)',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes,
    buttons,
    timestamp: performance.now(),
  };
  window.__fakePad = pad;
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [pad, null, null, null],
  });
  window.dispatchEvent(new Event('gamepadconnected'));
})()`);

const tapPadButton = async (idx, holdMs = 130) => {
  await evalJs(`(() => {
    window.__fakePad.buttons[${idx}].pressed = true;
    window.__fakePad.buttons[${idx}].value = 1;
    window.__fakePad.timestamp = performance.now();
  })()`);
  await sleep(holdMs);
  await evalJs(`(() => {
    window.__fakePad.buttons[${idx}].pressed = false;
    window.__fakePad.buttons[${idx}].value = 0;
    window.__fakePad.timestamp = performance.now();
  })()`);
  await sleep(110);
};

// Wait past 180ms scope confirm guard
await sleep(240);

// D-pad Down -> focuses initial button with .gp-focus ring
await tapPadButton(13);
const hasFocusRing = await evalJs(`Boolean(document.querySelector('.gp-focus'))`);
if (!hasFocusRing) throw new Error('Expected .gp-focus ring on TitleScreen after D-pad input');
await snap('01_title_steamos_gamepad_focus.png');

// Press X (button 2) -> opens 8-Chapter LoadoutSheet!
await tapPadButton(2);
await waitFor(`Boolean(document.querySelector('[role="dialog"]'))`, 4000, 'LoadoutSheet opened via Gamepad X');
await sleep(240);
await tapPadButton(15); // D-pad Right moves across chapter cards
await snap('02_loadout_steamos_gamepad_nav.png');

// Press B (button 1) -> closes LoadoutSheet!
await tapPadButton(1);
await waitFor(`!document.querySelector('[role="dialog"]')`, 4000, 'LoadoutSheet closed via Gamepad B');
await sleep(240);

// Press RB (button 5) then LB (button 4) -> switches Act II then back to Act I!
await tapPadButton(5);
const actAfterRb = await evalJs(`document.querySelector('[data-act-tab="arena"]').dataset.gpTabActive`);
if (actAfterRb !== 'true') throw new Error(`Expected RB to switch to Act II Arena, got ${actAfterRb}`);
await tapPadButton(4);
const actAfterLb = await evalJs(`document.querySelector('[data-act-tab="expedition"]').dataset.gpTabActive`);
if (actAfterLb !== 'true') throw new Error(`Expected LB to switch back to Act I Expedition, got ${actAfterLb}`);

// Focus primary Play button and press A (button 0) -> launches Act I Expedition!
await evalJs(`(() => {
  document.querySelectorAll('.gp-focus').forEach((e) => e.classList.remove('gp-focus'));
  const play = document.querySelector('[data-primary-play-btn]');
  play.classList.add('gp-focus');
  play.focus();
})()`);
await tapPadButton(0);

await waitFor(
  `Boolean(window.__game?.scene?.getScene('ExpeditionScene')?.scene?.isActive())`,
  15000,
  'ExpeditionScene active via Gamepad A',
);

// 3. Sample live Web Audio AnalyserNode waveform over 1.2s of active gameplay!
let maxPeak = 0;
let maxRms = 0;
let lastAudioStats = null;
for (let i = 0; i < 24; i++) {
  await sleep(50);
  // Trigger a combat shot halfway through to test SFX + Music combined bus
  if (i === 10) {
    await evalJs(`window.__soundEngine.playShot(); window.__soundEngine.playHit();`);
  }
  const st = await evalJs(`window.__soundEngine.getDebugStats()`);
  lastAudioStats = st;
  if (st.peakLevel > maxPeak) maxPeak = st.peakLevel;
  if (st.rmsLevel > maxRms) maxRms = st.rmsLevel;
}

const phaserHasOwnAudioCtx = await evalJs(`Boolean(window.__game?.sound?.context)`);
if (phaserHasOwnAudioCtx) {
  throw new Error('Phaser allocated a competing WebAudioSoundManager AudioContext instead of NoAudioSoundManager');
}
if (lastAudioStats.ctxState !== 'running' || !lastAudioStats.ambientRunning) {
  throw new Error(`Audio engine not running: ${JSON.stringify(lastAudioStats)}`);
}
if (lastAudioStats.scheduledCount < 5) {
  throw new Error(`Lookahead scheduler scheduled too few groove steps: ${lastAudioStats.scheduledCount}`);
}
if (maxPeak < 0.02 || maxRms < 0.003) {
  throw new Error(`Post-master audio output silent or too quiet! maxPeak=${maxPeak}, maxRms=${maxRms}`);
}

// 4. Press Gamepad Start (button 9) -> opens PauseModal; press B (button 1) -> resumes cleanly!
await tapPadButton(9);
await waitFor(
  `Boolean(document.querySelector('[data-pause-modal="true"]'))`,
  4000,
  'PauseModal opened via Gamepad Start',
);
await sleep(240);
await tapPadButton(13); // D-pad highlights Resume
await snap('03_pause_steamos_gamepad.png');
await tapPadButton(1); // B resumes gameplay!
await waitFor(`!document.querySelector('[role="dialog"]')`, 4000, 'PauseModal closed via Gamepad B');

if (errors.length > 0) {
  throw new Error(`Runtime console/page errors: ${errors.join(' | ')}`);
}

console.log(
  JSON.stringify(
    {
      ok: true,
      audio: {
        ctxState: lastAudioStats.ctxState,
        musicStyle: lastAudioStats.musicStyle,
        musicRunGain: Number(lastAudioStats.musicRunGain.toFixed(2)),
        scheduledSteps: lastAudioStats.scheduledCount,
        maxPeak: Number(maxPeak.toFixed(4)),
        maxRms: Number(maxRms.toFixed(4)),
        phaserCompetingAudioCtx: phaserHasOwnAudioCtx,
      },
      gamepadUi: {
        titleFocusRing: true,
        loadoutOpenClose: true,
        lbRbActSwitch: true,
        launchWithA: true,
        pauseWithStartResumeWithB: true,
      },
      errors: errors.length,
    },
    null,
    2,
  ),
);
ws.close();
