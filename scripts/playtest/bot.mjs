// Modes: bot = walk to nearest civic hotspot, kite when low HP, dash, buy heal/ally/law/Mutirão;
//        kite = bot + circle-strafe away from bosses; idle = never move (difficulty floor).
// Logs HUD state every 15 s of game time to stdout and <outDir>/<mode>_log.json, with screenshots.
// Silent headless playtest bot. node bot.mjs <port> <outdir> <mode: bot|idle> <maxSec>
import fs from 'fs';
const [port, out, mode, maxSecArg] = process.argv.slice(2);
const maxSec = Number(maxSecArg || 420);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(
      m.params.args
        .map((a) => a.value ?? a.description)
        .join(' ')
        .slice(0, 300),
    );
});
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expr) =>
  (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
const shot = async (name) => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(`${out}/${mode}_${name}.png`, Buffer.from(r.result.data, 'base64'));
};
const KEYS = {
  w: ['KeyW', 87],
  a: ['KeyA', 65],
  s: ['KeyS', 83],
  d: ['KeyD', 68],
  ' ': ['Space', 32],
  1: ['Digit1', 49],
  2: ['Digit2', 50],
  3: ['Digit3', 51],
  4: ['Digit4', 52],
};
const key = (k, type) =>
  send('Input.dispatchKeyEvent', {
    type,
    key: k,
    code: KEYS[k][0],
    windowsVirtualKeyCode: KEYS[k][1],
    nativeVirtualKeyCode: KEYS[k][1],
  });
const tap = async (k) => {
  await key(k, 'keyDown');
  await key(k, 'keyUp');
};
const held = new Set();
const setHeld = async (want) => {
  for (const k of ['w', 'a', 's', 'd']) {
    if (want.has(k) && !held.has(k)) {
      await key(k, 'keyDown');
      held.add(k);
    }
    if (!want.has(k) && held.has(k)) {
      await key(k, 'keyUp');
      held.delete(k);
    }
  }
};

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: 430,
  height: 932,
  deviceScaleFactor: Number(process.env.DPR || 1),
  mobile: Boolean(process.env.DPR),
});
await send('Page.navigate', {
  url: `${process.env.PLAYTEST_URL ?? 'http://localhost:5173'}/?mute=1${process.env.SEED ? `&seed=${process.env.SEED}` : ''}${process.env.MAP ? `&map=${process.env.MAP}` : ''}${process.env.CLEARED ? `&cleared=${process.env.CLEARED}` : ''}`,
});
// Cold Vite dev servers (CI) can take a while: wait up to 60 s for the PLAY button, then for the run to start.
const PLAY = `[...document.querySelectorAll('button')].find(b => /JOGAR|PLAY/i.test(b.textContent))`;
for (let i = 0; i < 120 && !(await ev(`Boolean(${PLAY})`)); i++) await sleep(500);
await ev(`${PLAY}?.click()`);
for (let i = 0; i < 60 && !(await ev(`Boolean(window.__game?.scene.getScene('ArenaScene')?.running)`)); i++)
  await sleep(500);

const STATE = `(() => {
  const g = window.__game; if (!g) return null;
  const s = g.scene.getScene('ArenaScene');
  const p = s.player;
  const dp = s.districtProgress || {};
  return {
    t: Math.round(s.timeSurvivedSec), threat: Math.round(s.threatSec ?? 0), running: s.running, paused: s.paused,
    hp: Math.round(s.hp), maxHp: s.maxHp, lvl: s.level, solar: +s.solarpunkPct.toFixed(1),
    grat: s.gratitude, score: Math.round(s.score), fixed: s.problemsFixed, kills: s.enemiesDefeated,
    districts: Object.values(dp).filter((d) => d.completed).length, bossIdx: s.nextBossStageIdx,
    boss: s.enemies.some((e) => e.isBoss), lock: s.bossArenaLock ? Math.ceil(s.bossArenaLock.timerMs / 1000) : null, enemies: s.enemies.length, allies: s.allies.length,
    laws: s.passedLaws.length, weapons: JSON.stringify(s.weaponLevels), passives: JSON.stringify(s.passiveLevels ?? {}), cause: s.lastDamageSourceEn, fps: Math.round(g.loop.actualFps),
    px: p.x, py: p.y,
    dmg: JSON.stringify(Object.fromEntries(Object.entries(s.damageBySource ?? {}).map(([k, v]) => [k, Math.round(v)]))), evolved: s.evolvedWeapons ? s.evolvedWeapons.size : 0, chests: s.chestsOpened ?? 0, token: s.reviveToken ?? null,
    hs: s.hotspots.map((h) => [h.x, h.y]),
    ch: s.pickups.filter((p) => p.kind === 'chest').map((p) => [p.sprite.x, p.sprite.y]),
    en: s.enemies.filter((e) => e.kind !== 'camp').map((e) => [e.sprite.x, e.sprite.y, e.isBoss ? 1 : 0]),
    // Map 3: live mining camps, the share of the map on fire (now / peak) and whether we stand in fire.
    camps: s.enemies.filter((e) => e.kind === 'camp').map((e) => [e.sprite.x, e.sprite.y]),
    burn: s.fire?.active ? Math.round(s.fire.burnShare * 100) : undefined,
    peakBurn: s.fire?.active ? Math.round(s.fire.peakBurnShare * 100) : undefined,
    inFire: s.fire?.active ? s.fire.isBurning(p.x, p.y) : false,
    // Map 4: caucus zones [x, y, ours?, flip progress] and how many we hold.
    zones: s.vote?.active ? s.vote.zones.map((z) => [z.x, z.y, z.state === 'ours' ? 1 : 0, z.flip]) : [],
    held: s.vote?.active ? s.vote.heldCount : undefined,
  };
})()`;
const log = [];
let lastLog = -99;
let lastShop = 0;
let deadAt = null;
let revives = 0;
let deathCause = null;
const bossEvents = [];
let prevBoss = false;
let prevLock = null;
const t0 = Date.now();
// Wall-clock budget: software-GL CI runners play at ~7 fps, so game time runs ~3-4x slower than real time.
const wallSec = Number(process.env.PLAYTEST_WALL_SEC ?? maxSec + 60);
let reachedSec = 0;
while ((Date.now() - t0) / 1000 < wallSec) {
  // Modals: pick first law/weapon, accept revive once, keep playing on victory
  const modal = await ev(`(() => {
    const btns = [...document.querySelectorAll('button')];
    const txt = document.body.innerText;
    const pick = (re) => { const b = btns.find((x) => re.test(x.textContent)); if (b) { b.click(); return true; } return false; };
    if (/Aprovar|\\bPass\\b/.test(txt) && pick(/^\\s*(Aprovar|Pass)\\s*$/)) return 'law';
    if (pick(/Sair da feira|Leave fair/)) return 'relic_close';
    // New players start with auto-upgrade off (v5.9): turn it on from the first choice dialog.
    if (pick(/Auto daqui pra frente|Auto from now on/)) return 'auto';
    if (pick(/Reviver|Revive/)) return 'revive';
    if (pick(/Prorroga|Overtime|Modo Infinito|Endless/)) return 'victory';
    if (/Jogar Novamente|Play Again|Nova Jornada/i.test(txt) && !window.__game.scene.getScene('ArenaScene').running) return 'gameover';
    return null;
  })()`);
  if (modal === 'revive') revives++;
  const st = await ev(STATE);
  if (!st) {
    await sleep(500);
    continue;
  }
  if (st.token === 'used' && revives === 0) {
    revives = 1;
    bossEvents.push({ t: st.t, event: 'revive_token' });
  }
  if (st.evolved > (globalThis.__evo ?? 0)) {
    globalThis.__evo = st.evolved;
    bossEvents.push({ t: st.t, event: 'evolution', n: st.evolved });
  }
  reachedSec = st.t;
  if (st.boss !== prevBoss) {
    bossEvents.push({
      t: st.t,
      event: st.boss ? 'boss_spawn' : 'boss_down',
      bossIdx: st.bossIdx,
      districts: st.districts,
    });
    prevBoss = st.boss;
  }
  if ((st.lock === null) !== (prevLock === null))
    bossEvents.push({ t: st.t, event: st.lock === null ? 'lock_end' : 'lock_start', secs: st.lock });
  prevLock = st.lock;
  if (st.t - lastLog >= 15) {
    lastLog = st.t;
    const { hs, en, ch, px, py, cause, camps, inFire, zones, ...rest } = st;
    rest.hotspots = hs.length;
    if (st.burn !== undefined) rest.camps = camps.length;
    log.push(rest);
    console.log(JSON.stringify(rest));
    if ([30, 60, 120, 180, 240, 300, 360].some((m) => Math.abs(st.t - m) < 8)) await shot(`t${st.t}`);
  }
  if (!st.running || modal === 'gameover' || st.t >= maxSec) {
    deadAt = st.t;
    deathCause = st.t >= maxSec ? null : st.cause;
    await shot('end');
    break;
  }
  if ((mode === 'bot' || mode === 'kite') && !st.paused) {
    let tx = st.px,
      ty = st.py;
    const near = st.en.filter(([x, y]) => Math.hypot(x - st.px, y - st.py) < 150);
    if (st.hs.length) {
      const h = st.hs.reduce((a, b) =>
        Math.hypot(a[0] - st.px, a[1] - st.py) < Math.hypot(b[0] - st.px, b[1] - st.py) ? a : b,
      );
      tx = h[0];
      ty = h[1];
    }
    // Map 3: a live camp closer than the nearest deed gets shut down first (stand off ~170 px so weapons reach it).
    if (st.camps.length) {
      const c = st.camps.reduce((a, b) =>
        Math.hypot(a[0] - st.px, a[1] - st.py) < Math.hypot(b[0] - st.px, b[1] - st.py) ? a : b,
      );
      const dc = Math.hypot(c[0] - st.px, c[1] - st.py);
      if (!st.hs.length || dc < Math.hypot(tx - st.px, ty - st.py) * 0.8) {
        tx = c[0] + ((st.px - c[0]) / Math.max(1, dc)) * 170;
        ty = c[1] + ((st.py - c[1]) / Math.max(1, dc)) * 170;
      }
    }
    // Map 4: defend a zone being flipped, else take the nearest zone we don't hold if it's closer than the deed.
    if (st.zones.length) {
      const dist = (z) => Math.hypot(z[0] - st.px, z[1] - st.py);
      const threatened = st.zones.filter((z) => z[2] === 1 && z[3] > 0.15).sort((a, b) => dist(a) - dist(b))[0];
      const open = st.zones.filter((z) => z[2] === 0).sort((a, b) => dist(a) - dist(b))[0];
      const pick = threatened ?? open;
      if (pick && (!st.hs.length || threatened || dist(pick) < Math.hypot(tx - st.px, ty - st.py) * 1.1)) {
        tx = pick[0];
        ty = pick[1];
      }
    }
    if (st.ch.length && !st.boss) {
      tx = st.ch[0][0];
      ty = st.ch[0][1];
    } // boss chest first
    let dx = tx - st.px,
      dy = ty - st.py;
    if ((!st.hs.length || st.hp < st.maxHp * 0.4) && near.length) {
      // no deed to do, or low HP: kite away from the crowd
      const cx = near.reduce((a, e) => a + e[0], 0) / near.length,
        cy = near.reduce((a, e) => a + e[1], 0) / near.length;
      dx = st.px - cx;
      dy = st.py - cy;
    }
    const bossE = st.en.find((e) => e[2] === 1);
    if (mode === 'kite' && bossE && Math.hypot(bossE[0] - st.px, bossE[1] - st.py) < 280) {
      // keep away from the boss, circle-strafe
      const bx = st.px - bossE[0],
        by = st.py - bossE[1];
      dx = bx - by * 0.8;
      dy = by + bx * 0.8;
    }
    const want = new Set();
    if (Math.hypot(dx, dy) > 20) {
      if (dx > 15) want.add('d');
      if (dx < -15) want.add('a');
      if (dy > 15) want.add('s');
      if (dy < -15) want.add('w');
    }
    await setHeld(want);
    if (near.some(([x, y]) => Math.hypot(x - st.px, y - st.py) < 60)) await tap(' ');
    if (Date.now() - lastShop > 3000) {
      lastShop = Date.now();
      if (st.hp < st.maxHp * 0.55) await tap('1');
      await tap('4');
      await tap('3');
      await tap('2');
    }
  }
  await sleep(150);
}
await setHeld(new Set());
const last = log[log.length - 1] ?? {};
fs.writeFileSync(
  `${out}/${mode}_log.json`,
  JSON.stringify(
    {
      mode,
      deadAt,
      deathCause,
      reachedSec,
      revives,
      evolved: globalThis.__evo ?? 0,
      chests: last.chests,
      errors,
      bossEvents,
      log,
    },
    null,
    1,
  ),
);
console.log(JSON.stringify({ mode, deadAt, reachedSec, revives, bossEvents, errors: errors.slice(0, 5) }));
ws.close();
