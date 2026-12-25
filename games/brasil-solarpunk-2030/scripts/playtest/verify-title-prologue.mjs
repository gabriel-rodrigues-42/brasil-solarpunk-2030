#!/usr/bin/env node
/**
 * v0.9 Clean Title + Story Prologue gate (needs `npm run dev` on :5173):
 * 1. Fresh player, phone portrait: title shows ONLY logo + [JOGAR] + [Menu]; no Act tabs / pills on screen.
 * 2. Menu sheet holds Armory, Chapters, Daily, Proposals, Help, History + settings.
 * 3. After Act I is cleared on Map 1: Chapters offers the ARPG/Roguelite picker; JOGAR plays the
 *    3-panel prologue once (Next ×2 → Start Act II) and then the Arena actually starts; the prologue
 *    is remembered (seenPrologues) and never shown again.
 * 4. Desktop 1280×800 and phone landscape 844×390 screenshots.
 * Usage: node scripts/playtest/verify-title-prologue.mjs <cdpPort> [outDir]
 */
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2]);
const outDir =
  process.argv[3] || path.resolve(import.meta.dirname, '../../../../docs/audits/v7-self-review/v090-verify');
fs.mkdirSync(outDir, { recursive: true });
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true });
  ws.addEventListener('error', rej, { once: true });
});
let seq = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) p.rej(new Error(m.error.message));
    else p.res(m.result);
  } else if (m.method === 'Runtime.exceptionThrown')
    errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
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
    if (await evalJs(expr)) return;
    await sleep(80);
  }
  throw new Error(`Timeout: ${label}`);
};
const snap = async (f) => {
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, f), Buffer.from(data, 'base64'));
};
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: Boolean(ok), detail });
};
const phone = () =>
  cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
const KEY = 'brasil_solarpunk_profile_v2';
const setProfile = (patch) =>
  evalJs(`(() => { localStorage.setItem('${KEY}', JSON.stringify(${JSON.stringify(patch)})); })()`);
const getProfile = () => evalJs(`JSON.parse(localStorage.getItem('${KEY}') || '{}')`);
const titleReady = `Boolean(document.querySelector('[data-primary-play-btn]'))`;

await cdp('Page.enable');
await cdp('Runtime.enable');
await phone();
await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/?seed=1' });
await waitFor(`document.readyState === 'complete'`, 20000, 'load');
await setProfile({ lang: 'pt', muted: true });
await cdp('Page.reload');
await waitFor(titleReady, 20000, 'title');
await sleep(900);
await snap('00_title_phone_fresh.png');
const fresh = await evalJs(`(() => ({
  buttons: [...document.querySelectorAll('button')].filter(b => b.getClientRects().length).map(b => (b.getAttribute('aria-label') || b.innerText).replace(/\\s+/g,' ').trim()),
  actTabs: document.querySelectorAll('[data-act-tab]').length,
  play: document.querySelector('[data-primary-play-btn]').innerText.replace(/\\s+/g,' '),
}))()`);
check(
  'fresh title shows only Play + Menu',
  fresh.buttons.length === 2 && fresh.actTabs === 0,
  JSON.stringify(fresh.buttons),
);
check('fresh Play starts Map 1 Act I', /mapa 1 • ato i • expedição/i.test(fresh.play), fresh.play);

await evalJs(`document.querySelector('[data-title-menu-btn]').click()`);
await waitFor(`Boolean(document.querySelector('[role="dialog"]'))`, 4000, 'menu');
await sleep(500);
await snap('01_menu_phone.png');
const menuText = await evalJs(`document.querySelector('[role="dialog"]').innerText`);
check(
  'menu has Armory/Chapters/Daily/Help/History/Settings',
  ['Arsenal', 'Capítulos', 'Desafio do Dia', 'Como Jogar', 'Histórico', 'Configurações'].every((w) =>
    menuText.includes(w),
  ),
);
await evalJs(`document.querySelector('[data-loadout-pill]').click()`);
await sleep(500);
check('fresh Chapters hides mode picker', !(await evalJs(`Boolean(document.querySelector('[data-mode-picker]'))`)));
await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
await sleep(300);
check(
  'closing Chapters returns to Menu',
  await evalJs(`document.querySelector('[role="dialog"]')?.innerText.includes('Configurações')`),
);
await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
await sleep(300);
check('Esc closes Menu', !(await evalJs(`Boolean(document.querySelector('[role="dialog"]'))`)));

// ---- Act I cleared on Map 1 → prologue path
await setProfile({ lang: 'pt', muted: true, clearedExpeditions: ['goiania'], selectedMap: 'goiania' });
await cdp('Page.reload');
await waitFor(titleReady, 20000, 'title 2');
await sleep(700);
const play2 = await evalJs(`document.querySelector('[data-primary-play-btn]').innerText.replace(/\\s+/g,' ')`);
check('after Act I, Play offers Map 1 Act II', /ato ii/i.test(play2), play2);
await evalJs(`document.querySelector('[data-title-menu-btn]').click()`);
await sleep(300);
await evalJs(`document.querySelector('[data-loadout-pill]').click()`);
await sleep(500);
check('Chapters shows mode picker after Act I', await evalJs(`Boolean(document.querySelector('[data-mode-picker]'))`));
await evalJs(`document.querySelector('[data-mode-picker]').scrollIntoView({ block: 'center' })`);
await sleep(200);
await snap('02_chapters_mode_picker_phone.png');
await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
await sleep(200);
await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
await sleep(300);

await evalJs(`document.querySelector('[data-primary-play-btn]').click()`);
await waitFor(`Boolean(document.querySelector('[data-story-prologue]'))`, 5000, 'prologue');
await sleep(700);
await snap('03_prologue_p1_phone.png');
await evalJs(`document.querySelector('[data-story-next]').click()`);
await sleep(700);
await snap('04_prologue_p2_phone.png');
await evalJs(`document.querySelector('[data-story-next]').click()`);
await sleep(700);
await snap('05_prologue_p3_phone.png');
check(
  'last panel says Start Act II',
  /Começar Ato II/.test(await evalJs(`document.querySelector('[data-story-next]').innerText`)),
);
await evalJs(`document.querySelector('[data-story-next]').click()`);
await waitFor(`!document.querySelector('[data-story-prologue]')`, 4000, 'prologue closed');
await waitFor(`Boolean(window.__game?.scene?.isActive?.('ArenaScene'))`, 30000, 'ArenaScene active');
check('Arena started after prologue', true);
const prof = await getProfile();
check('prologue remembered', (prof.seenPrologues || []).includes('goiania'), JSON.stringify(prof.seenPrologues));
await sleep(1500);
await snap('06_arena_after_prologue_phone.png');

// Prologue must not replay
await cdp('Page.reload');
await waitFor(titleReady, 20000, 'title 3');
await sleep(500);
await evalJs(`document.querySelector('[data-primary-play-btn]').click()`);
await sleep(1200);
check('prologue not shown twice', !(await evalJs(`Boolean(document.querySelector('[data-story-prologue]'))`)));

// ---- Desktop + landscape + desktop prologue
await setProfile({
  lang: 'pt',
  muted: true,
  clearedExpeditions: ['goiania', 'river'],
  clearedMaps: ['goiania'],
  selectedMap: 'river',
});
await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await cdp('Page.reload');
await waitFor(titleReady, 20000, 'title desk');
await sleep(900);
await snap('07_title_desktop.png');
await evalJs(`document.querySelector('[data-title-menu-btn]').click()`);
await sleep(500);
await snap('08_menu_desktop.png');
await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
await sleep(300);
await evalJs(`document.querySelector('[data-primary-play-btn]').click()`);
await waitFor(`Boolean(document.querySelector('[data-story-prologue]'))`, 5000, 'prologue desk');
await sleep(700);
await snap('09_prologue_p1_desktop.png');
await evalJs(`document.querySelector('[data-story-next]').click()`);
await sleep(600);
await snap('10_prologue_p2_desktop.png');
await evalJs(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
await waitFor(`Boolean(window.__game?.scene?.isActive?.('ArenaScene'))`, 30000, 'Arena after skip');
check('Esc skips prologue into Arena', true);

await cdp('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
await setProfile({ lang: 'pt', muted: true });
await cdp('Page.reload');
await waitFor(titleReady, 20000, 'title land');
await sleep(900);
await snap('11_title_phone_landscape.png');

const bad = checks.filter((c) => !c.ok);
console.log(JSON.stringify({ checks, errors }, null, 2));
console.log(bad.length === 0 && errors.length === 0 ? 'PASS' : 'FAIL');
ws.close();
process.exit(bad.length === 0 && errors.length === 0 ? 0 : 1);
