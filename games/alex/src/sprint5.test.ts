import { beforeAll, describe, expect, it, vi } from 'vitest';
import R from '@dimforge/rapier3d-compat';
import { Game } from './engine';

beforeAll(async () => {
  await R.init();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});

describe('Sprint 5: Meia Elástica & Chefes Reativos', () => {
  it('executes Cool 3-hit elastic combo and triggers Wall-Slam bonus + stun near arena edge', () => {
    const g = new Game();
    g.save.muted = true;
    g.enter(1);
    g.close();
    g.equip(0);

    const foe = g.enemies[0];
    foe.hp = 30;
    foe.max = 30;
    // Place foe near east wall and Alex just west of it facing east
    foe.x = 7.2;
    foe.z = 0;
    foe.body.setTranslation({ x: 7.2, y: 0, z: 0 }, true);
    g.pos = { x: 5.8, z: 0 };
    g.player.setTranslation({ x: 5.8, y: 0, z: 0 }, true);

    g.fire();
    expect(g.combo).toBe(1);
    g.cool = 0;
    g.fire();
    expect(g.combo).toBe(2);
    g.cool = 0;
    g.fire();
    expect(g.combo).toBe(3); // Chicote de Meia!
    expect(foe.knockTimer).toBeGreaterThan(0);

    // Step physics until knocked foe hits east wall (x >= 7.55)
    for (let i = 0; i < 20 && !g.popups.some((p) => p.text === 'NA PAREDE!'); i++) {
      g.tick(1 / 60, 0, 0);
    }
    expect(g.popups.some((p) => p.text === 'NA PAREDE!')).toBe(true);
    expect(foe.stun).toBeGreaterThan(0);
    g.world.free();
  });

  it('buffers attack/jump inputs and allows dash-canceling out of swing recovery', () => {
    const g = new Game();
    g.save.muted = true;
    g.enter(1);
    g.close();
    g.equip(0);

    g.cool = 0.05;
    g.fire(); // buffered!
    expect(g.attackBuffer).toBeGreaterThan(0);
    for (let i = 0; i < 5; i++) g.tick(1 / 60, 0, 0);
    expect(g.combo).toBe(1); // fired automatically when cooldown elapsed

    // Dash-cancel clears lunge & pending swing and trims recovery
    g.lunge = 0.14;
    g.pendingSwing = true;
    g.cool = 0.35;
    g.cooldown = 0;
    g.jump();
    expect(g.dash).toBe(1);
    expect(g.lunge).toBe(0);
    expect(g.pendingSwing).toBe(false);
    expect(g.cool).toBeLessThanOrEqual(0.08);
    g.world.free();
  });

  it('applies persona synergies (Engineer turret mark -> Cool bonus; Wise reflect -> dash reset + empowered whip)', () => {
    const g = new Game();
    g.save.muted = true;
    g.enter(1);
    g.close();
    const foe = g.enemies[0];
    foe.hp = 30;
    foe.max = 30;

    // 1) Turret marks enemy; Cool consumes mark for bonus damage
    g.damage(foe, 1, 4, 'turret');
    expect(foe.marked).toBeGreaterThan(0);
    const hpBeforeCool = foe.hp;
    g.damage(foe, 3, 10, 'cool');
    expect(foe.marked).toBe(0);
    expect(foe.hp).toBe(hpBeforeCool - 5); // 3 base + 2 marked bonus
    expect(g.popups.some((p) => p.text === 'ALVO MARCADO!')).toBe(true);

    // 2) Wise perfect reflect resets jump cooldown and empowers Cool whip
    g.hitStop = 0;
    g.equip(1);
    g.cooldown = 0.8;
    g.reflect = 0.2;
    g.reflectCharges = 2;
    g.barrier = 0;
    g.shoot({ x: g.pos.x, z: g.pos.z + 0.1 }, 0, 1, false);
    g.tick(1 / 60, 0, 0);
    expect(g.cooldown).toBe(0);
    expect(g.empoweredWhip).toBeGreaterThan(0);

    // Next Cool attack becomes instant Combo 3 empowered whip!
    g.equip(0);
    g.cool = 0;
    g.combo = 0;
    g.fire();
    expect(g.combo).toBe(3);
    expect(g.empoweredWhip).toBe(0);
    g.world.free();
  });

  it('wears down cover props under enemy fire, stuns bosses on shield break, triggers boss rush, and normalizes Boss Rush', () => {
    const g = new Game();
    g.save.muted = true;
    g.save.upgrades = [2, 2, 2];
    g.enterBossRush();

    // Normalized Boss Rush: upgrades clamped to 1 and no heart crates!
    expect(g.atkUpgrade).toBe(1);
    expect(g.hpUpgrade).toBe(1);
    expect(g.dashUpgrade).toBe(1);
    expect(g.max).toBe(7);
    expect(g.props.every((p) => p.drop !== 'heart')).toBe(true);

    // Cover prop takes 6 enemy hits and crumbles
    const solid = g.props.find((p) => !p.breakable)!;
    expect(solid.hp).toBe(6);
    for (let i = 0; i < 6; i++) {
      g.shoot({ x: solid.x, z: solid.z - 0.1 }, 0, 1, false);
      g.tick(1 / 60, 0, 0);
    }
    expect(g.props.some((p) => p.id === solid.id)).toBe(false);
    expect(g.popups.some((p) => p.text === 'COBERTURA CAIU!')).toBe(true);

    // Boss shield break applies stun, and turn 3 triggers telegraphed rush windup
    const boss = g.boss!;
    boss.shield = 2;
    g.damage(boss, 2, 6, 'reflect');
    expect(boss.shield).toBe(0);
    expect(boss.stun).toBeGreaterThan(0.5);

    boss.stun = 0;
    boss.turn = 3;
    boss.cool = 0;
    g.updateEnemy(boss, 0.05);
    expect(boss.rushWindup).toBeGreaterThan(0.5);
    g.world.free();
  });
});
