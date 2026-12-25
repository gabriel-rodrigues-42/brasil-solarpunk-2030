import R from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Game, type Point } from './engine';
import { cases } from './cases';
import { readSave } from './save';
import { inside, zones } from './hazards';
beforeAll(async () => {
  await R.init();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});
function play() {
  const g = new Game();
  g.save.muted = true;
  return g;
}
function approach(g: Game, target: Point) {
  for (let f = 0; f < 220; f++) {
    const x = target.x - g.pos.x,
      z = target.z - g.pos.z;
    if (Math.hypot(x, z) < 0.7) return;
    g.tick(1 / 60, x, z);
  }
  throw Error('unreachable ' + JSON.stringify(target));
}
describe('campaign', () => {
  it('plays all six cases in order with Rapier movement, weapons and boss fights', () => {
    const g = play();
    for (let id = 1; id <= 6; id++) {
      expect(g.next).toBe(id);
      g.enter(id);
      expect(g.panel).toBe('intro');
      g.close();
      for (let stage = 1; stage <= 4; stage++) {
        expect(g.stage).toBe(stage);
        g.equip(2);
        g.fire();
        g.equip(1);
        for (let f = 0; f < 2400 && g.playing && g.enemies.length; f++) {
          if (g.charge >= 100) g.ultimate();
          g.fire();
          let dx = Math.cos(f / 40);
          let dz = -Math.sin(f / 40);
          if (g.danger.some((z) => inside(g.pos, z))) {
            const safe = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
              [1, 1],
              [-1, -1],
            ].find(([cx, cz]) => {
              const p = { x: Math.max(-7.5, Math.min(7.5, g.pos.x + cx * 2.6)), z: Math.max(-5.5, Math.min(5.5, g.pos.z + cz * 2.6)) };
              return !g.danger.some((z) => inside(p, z));
            });
            if (safe) [dx, dz] = safe;
            if (g.delay < 0.25) g.jump();
          }
          g.tick(1 / 60, dx, dz);
        }
        expect(g.enemies.length, 'case ' + id + ', stage ' + stage + ' ' + g.panel).toBe(0);
        if (stage === 4) break;
        for (const c of [...g.coins]) approach(g, c);
        const m = g.markers[0];
        approach(g, m);
        g.equip(0);
        g.use();
        expect(g.playing).toBe(true);expect(g.role).toBe(m.role);
        g.equip(m.role);
        g.use();
        if (stage === 2) {
          expect(g.panel).toBe('repair');
          g.collect();
        }
        expect(g.panel).toBe('clue');
        g.close();
        if (stage === 3) {
          const correct = cases[id - 1].correct;
          expect(g.panel).toBe('deduce');
          if (id === 1) {
            g.answer((correct + 1) % 3, correct);
            expect(g.panel).toBe('deduce');
          }
          g.answer(correct, correct);
        }
      }
      expect(g.panel).toBe('verdict');
      expect(g.save.stars[id - 1]).toBe(id === 1 ? 2 : 3);
    }
    expect(g.save.yarn).toBeGreaterThanOrEqual(66);
    g.close();
    expect(g.chapter).toBe(0);
    g.world.free();
  });
  it('keeps progress through a loss, freezes during pause and limits purchases', () => {
    const g = play();
    g.enter(1);
    g.tick(0.1, 1, 1);
    expect(g.time).toBe(0);
    g.close();
    g.close();
    g.tick(0.1, 1, 1);
    expect(g.time).toBe(0);
    g.close();
    for (let i = 0; i < 6000 && g.playing; i++) g.tick(1 / 60, 0, 0);
    expect(g.panel).toBe('lost');
    expect(g.save.stars[0]).toBe(0);
    g.close();
    g.buy(0);
    expect(g.save.upgrades[0]).toBe(0);
    g.save.yarn = 15;
    g.buy(0);
    g.buy(0);
    g.buy(0);
    expect(g.save.yarn).toBe(3);
    expect(g.save.upgrades[0]).toBe(2);
    g.world.free();
  });
  it('handles damaged saves and never allows an out-of-range case', () => {
    expect(readSave('{').stars).toEqual([0, 0, 0, 0, 0, 0]);
    expect(readSave('{"chapter":8,"stars":[5],"upgrades":[-2]}').chapter).toBe(0);
  });
  it('keeps the arcade separate from the adventure economy', () => {
    const g = play();
    g.enter(0, true);
    approach(g, g.coins[0]);
    for (let i = 0; i < 1801; i++) g.tick(1 / 60, 0, 0);
    expect(g.panel).toBe('score');
    expect(g.save.best).toBeGreaterThan(0);
    expect(g.save.yarn).toBe(0);
    g.world.free();
  });
  it('always leaves safe ground for each hazard pattern', () => {
    for (let i = 1; i <= 6; i++)
      for (let turn = 0; turn < 6; turn++) {
        const areas = zones(i, { x: 2, z: 3 }, turn);
        expect(areas.length).toBeGreaterThan(0);
        expect(
          [
            { x: 6, z: 5 },
            { x: -5, z: -5 },
            { x: 1, z: -2 },
            { x: -4, z: 2 },
          ].some((p) => !areas.some((a) => inside(p, a))),
        ).toBe(true);
      }
  });
});
