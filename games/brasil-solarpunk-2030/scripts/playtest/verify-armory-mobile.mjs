#!/usr/bin/env node
/**
 * Mobile Armory scroll gate: on a 390x844 touch phone the inventory must be a real scroll surface
 * (not a ~20px strip), tabs stay pinned on top and the Equip/Upgrade bar stays pinned and visible.
 * Usage: node scripts/playtest/verify-armory-mobile.mjs <cdpPort> [outDir]  (needs `npm run dev` on :5173)
 */
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2]);
const outDir =
  process.argv[3] || path.resolve(import.meta.dirname, '../../../../docs/audits/v7-self-review/armory-mobile-verify');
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

await cdp('Page.enable');
await cdp('Runtime.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/?seed=1&mute=1' });
await waitFor(`Boolean(document.querySelector('[data-primary-play-btn]'))`, 20000, 'title');
await evalJs(`(() => { const k='brasil_solarpunk_profile_v2'; const c=JSON.parse(localStorage.getItem(k)||'{}');
  c.lang='pt'; c.solarShards=1192;
  const ids=['tool_manopla_base','visor_cerrado_solar','mantle_mutirao_verde','emblem_semente_ipe','visor_congresso_ouro','mantle_floresta_viva'];
  c.ownedGear=ids.map(id=>({id,level:1,obtainedAt:'test'}));
  c.equippedGear={visor:'visor_cerrado_solar',tool:'tool_manopla_base'}; localStorage.setItem(k,JSON.stringify(c)); })()`);
await cdp('Page.reload');
await waitFor(`Boolean(document.querySelector('[data-title-menu-btn]'))`, 20000, 'menu btn');
await evalJs(`document.querySelector('[data-title-menu-btn]').click()`);
await waitFor(`Boolean(document.querySelector('[data-gear-btn]'))`, 5000, 'gear btn');
await evalJs(`document.querySelector('[data-gear-btn]').click()`);
await waitFor(`document.body.innerText.includes('ARSENAL DO HERÓI')`, 5000, 'armory');
await sleep(600);
await snap('00_armory_top.png');

const measure = `(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const sc = [...dlg.querySelectorAll('*')].find(el => { const o=getComputedStyle(el).overflowY; return (o==='auto'||o==='scroll') && el.scrollHeight > el.clientHeight + 8; });
  const r = sc.getBoundingClientRect();
  const btns = [...dlg.querySelectorAll('button')].filter(b => /Equipar|Equipado|Bloqueado/.test(b.innerText));
  const eq = btns[0].getBoundingClientRect();
  const tabs = dlg.querySelector('[role="tab"]').getBoundingClientRect();
  return { scrollH: Math.round(r.height), scrollTop: Math.round(sc.scrollTop), maxScroll: sc.scrollHeight - sc.clientHeight,
    equipVisible: eq.top >= 0 && eq.bottom <= innerHeight, equipBottom: Math.round(eq.bottom), tabsTop: Math.round(tabs.top), vh: innerHeight };
})()`;
const before = await evalJs(measure);
// Real touch swipe from the middle of the screen (where the hero used to be a dead zone)
const swipe = async (fromY, dy, steps = 12) => {
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: fromY }] });
  for (let i = 1; i <= steps; i++) {
    await cdp('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 195, y: fromY + (dy * i) / steps }],
    });
    await sleep(16);
  }
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};
await swipe(600, -420);
await sleep(400);
const after = await evalJs(measure);
await snap('01_armory_scrolled.png');
for (let i = 0; i < 8; i++) await swipe(650, -450, 6);
await sleep(400);
const bottom = await evalJs(measure);
await snap('02_armory_bottom.png');

const result = { before, after, bottom, errors };
console.log(JSON.stringify(result, null, 2));
const ok =
  before.scrollH > 500 &&
  after.scrollTop > 200 &&
  before.equipVisible &&
  after.equipVisible &&
  bottom.equipVisible &&
  after.tabsTop >= 0 &&
  after.tabsTop < 120 &&
  errors.length === 0;
console.log(ok ? 'PASS' : 'FAIL');
ws.close();
process.exit(ok ? 0 : 1);
