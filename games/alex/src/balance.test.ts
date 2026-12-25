import R from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Game, type Role } from './engine';
import { inside } from './hazards';

beforeAll(async () => {
  await R.init();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});

function startBoss(chapter: number, role: Role) {
  const g = new Game();
  g.save.muted = true;
  g.save.checkpoints[chapter - 1] = { clues: 3, boss: true, yarn: 9, charge: 0, wrong: -1 };
  g.enter(chapter);
  g.close();
  g.equip(role);
  expect(g.stage).toBe(4);
  expect(g.boss).toBeTruthy();
  return g;
}

describe('combat balance', () => {
  for (const role of [0, 1, 2] as const) {
    it(`prevents role ${role} from beating bosses by standing still and holding attack`, () => {
      for (let ch = 1; ch <= 6; ch++) {
        const g = startBoss(ch, role);
        for (let f = 0; f < 3600 && g.playing; f++) {
          if (g.charge >= 100) g.ultimate();
          g.fire();
          g.tick(1 / 60, 0, 0);
        }
        expect(g.panel, `role ${role} beat chapter ${ch} while standing still`).toBe('lost');
        g.world.free();
      }
    });
  }

  it('lets Cool close the distance with an elastic lunge', () => {
    const g = startBoss(1, 0);
    const boss = g.boss!;
    g.pos = { x: 0, z: 1.4 };
    g.player.setTranslation({ x: 0, y: 0, z: 1.4 }, true);
    const beforeHp = boss.hp;
    const beforeDist = Math.hypot(boss.x - g.pos.x, boss.z - g.pos.z);
    expect(beforeDist).toBeGreaterThan(3.25);
    expect(beforeDist).toBeLessThan(5.4);

    g.tick(1 / 60, 0, -1);
    g.fire();
    for (let f = 0; f < 15; f++) g.tick(1 / 60, 0, -1);
    expect(boss.hp).toBeLessThan(beforeHp);
    g.world.free();
  });

  it('rewards active dodging across all six bosses with Cool, Wise, and Engenheiro', () => {
    const roles: Role[] = [0, 1, 2, 0, 1, 2];
    for (let ch = 1; ch <= 6; ch++) {
      const role = roles[ch - 1];
      const g = startBoss(ch, role);
      for (let f = 0; f < 4200 && g.playing; f++) {
        const boss = g.boss;
        if (!boss) break;

        // Simple active player steering: escape danger zones first, otherwise strafe/approach
        let dx = Math.cos(f / 34);
        let dz = Math.sin(f / 42);
        if (g.danger.some((z) => inside(g.pos, z))) {
          const candidates = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [-1, 1],
            [1, -1],
            [-1, -1],
          ];
          const safe = candidates.find(([cx, cz]) => {
            const p = { x: Math.max(-7.5, Math.min(7.5, g.pos.x + cx * 2.5)), z: Math.max(-5.5, Math.min(5.5, g.pos.z + cz * 2.5)) };
            return !g.danger.some((z) => inside(p, z));
          });
          if (safe) [dx, dz] = safe;
          if (g.delay < 0.25) g.jump();
        } else if (role === 0) {
          const tx = boss.x - g.pos.x;
          const tz = boss.z - g.pos.z;
          const dist = Math.hypot(tx, tz);
          if (dist > 3.6) {
            dx = tx;
            dz = tz;
          } else {
            dx = -tz;
            dz = tx;
          }
        } else {
          // Keep safe spacing while strafing
          const tx = boss.x - g.pos.x;
          const tz = boss.z - g.pos.z;
          const dist = Math.hypot(tx, tz);
          if (dist < 3.4) {
            dx = -tx;
            dz = -tz;
          } else {
            dx = -tz;
            dz = tx;
          }
        }

        if (g.charge >= 100) g.ultimate();
        if (g.shots.some((s) => !s.ally && Math.hypot(s.x - g.pos.x, s.z - g.pos.z) < 1.8)) {
          g.jump();
        }
        if (role === 2 && g.turret > 1.2) {
          // Engineer drops turret then supports with Wise shots while moving
          g.equip(1);
          g.fire();
          g.equip(2);
        } else {
          g.fire();
        }
        g.tick(1 / 60, dx, dz);
      }
      expect(g.panel, `active play with role ${role} failed chapter ${ch}`).toBe('verdict');
      g.world.free();
    }
  });

  it('blocks enemy projectiles with cover props, shatters breakables for drops, and triggers Troca Esperta & shield breaks', () => {
    const g = new Game();
    g.save.muted = true;
    g.enter(1);
    g.close();
    expect(g.props.length).toBeGreaterThanOrEqual(4);

    // 1) Solid cover blocks an enemy shot aimed straight at it
    const solid = g.props.find((p) => !p.breakable)!;
    g.shoot({ x: solid.x, z: solid.z - 0.1 }, 0, 1, false);
    g.tick(1 / 60, 0, 0);
    expect(g.shots.length).toBe(0);

    // 2) Cool shatters a breakable prop and spawns a drop (heart or coin)
    const fragile = g.props.find((p) => p.breakable)!;
    const beforeProps = g.props.length;
    const beforeDrops = g.coins.length + g.hearts.length;
    g.equip(0);
    g.pos = { x: fragile.x, z: fragile.z + 1.0 };
    g.player.setTranslation({ x: fragile.x, y: 0, z: fragile.z + 1.0 }, true);
    g.fire();
    expect(g.props.length).toBe(beforeProps - 1);
    expect(g.coins.length + g.hearts.length).toBe(beforeDrops + 1);
    expect(g.popups.some((p) => p.text === 'QUEBROU!')).toBe(true);

    // 3) Switching persona grants Troca Esperta bonus damage & callout, and turret/reflect breaks fake-news shield instantly
    const enemy = g.enemies[0];
    enemy.shield = 2;
    const hpBefore = enemy.hp;
    g.equip(1);
    expect(g.swapBonus).toBeGreaterThan(0);
    g.damage(enemy, 2, 6, 'reflect');
    expect(enemy.shield).toBe(0);
    expect(enemy.hp).toBeLessThan(hpBefore);
    expect(g.popups.some((p) => p.text === 'TROCA ESPERTA!')).toBe(true);
    expect(g.popups.some((p) => p.text === 'FONTE CHECADA!')).toBe(true);

    // 4) Music toggle persists independently of global mute
    g.toggleMusic();
    expect(g.save.musicOff).toBe(true);
    expect(g.save.muted).toBe(true);
    g.world.free();
  });
});
