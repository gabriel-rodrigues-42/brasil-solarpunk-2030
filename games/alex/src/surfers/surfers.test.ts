import { describe, expect, it, vi } from 'vitest';
import { readSave } from '../save';
import { parseLaunchQuery } from '../engine';
import { buildShareText, cardFilename } from '../shareCard';
import { SURFERS_MAPS, getSurfersMap, surfersMedal } from './maps';
import { LANE_WIDTH, SurfersRun, TRAIN_HEIGHT } from './surfersEngine';

describe('Alex Surfers — maps & shared save', () => {
  it('defines 3 distinct playable maps with increasing goals and speeds', () => {
    expect(SURFERS_MAPS).toHaveLength(3);
    expect(SURFERS_MAPS.map((m) => m.name)).toEqual([
      'Obra Infinita',
      'Avenida Alagada',
      'Expresso Brasília 2030',
    ]);
    expect(SURFERS_MAPS[0].goalDist).toBeLessThan(SURFERS_MAPS[1].goalDist);
    expect(SURFERS_MAPS[1].goalDist).toBeLessThan(SURFERS_MAPS[2].goalDist);
    expect(getSurfersMap(99).id).toBe(2);
    expect(getSurfersMap(-5).id).toBe(0);
  });

  it('preserves backward compatibility on readSave for older saves without surfers fields', () => {
    const legacy = JSON.stringify({
      stars: [3, 2, 0, 0, 0, 0],
      yarn: 42,
      skin: 1,
      upgrades: [1, 2, 0],
    });
    const parsed = readSave(legacy);
    expect(parsed.yarn).toBe(42);
    expect(parsed.surfersBest).toEqual([0, 0, 0]);
    expect(parsed.surfersDist).toEqual([0, 0, 0]);
    expect(parsed.surfersUpgrades).toEqual([0, 0, 0]);
  });

  it('validates and clamps surfers save fields cleanly', () => {
    const raw = JSON.stringify({
      surfersBest: [1450, -5, 99999999],
      surfersDist: [512, 700, 1200],
      surfersUpgrades: [2, 1, 5],
    });
    const parsed = readSave(raw);
    expect(parsed.surfersBest).toEqual([1450, 0, 0]);
    expect(parsed.surfersDist).toEqual([512, 700, 1200]);
    expect(parsed.surfersUpgrades).toEqual([2, 1, 0]);
  });

  it('parses ?mode=surfers and ?mode=surfers&map=1..3 deep-links', () => {
    expect(parseLaunchQuery('?mode=surfers')).toEqual({ kind: 'surfers', mapId: 0 });
    expect(parseLaunchQuery('?mode=surfers&map=2')).toEqual({ kind: 'surfers', mapId: 1 });
    expect(parseLaunchQuery('?mode=surfers&map=3')).toEqual({ kind: 'surfers', mapId: 2 });
    expect(parseLaunchQuery('?mode=surfers&map=99')).toEqual({ kind: 'surfers', mapId: 0 });
  });

  it('formats Surfers share card filename and share text', () => {
    expect(cardFilename(-3)).toBe('alex-surfers-recorde.png');
    const txt = buildShareText({
      chapter: -3,
      title: 'Avenida Alagada',
      stars: 2,
      maxStars: 3,
      quote: 'Mandou bem!',
      surfersDist: 720,
      surfersScore: 3450,
      surfersSmashed: 6,
      surfersMapId: 1,
    });
    expect(txt).toContain('720m');
    expect(txt).toContain('3450 pts');
    expect(txt).toContain('6 barricadas');
    expect(txt).toContain('?mode=surfers&map=2');
  });

  it('computes surfers medals accurately', () => {
    expect(surfersMedal(200, 500)).toEqual({ label: 'Bronze', stars: 1 });
    expect(surfersMedal(500, 500)).toEqual({ label: 'Prata', stars: 2 });
    expect(surfersMedal(920, 500)).toEqual({ label: 'Ouro', stars: 3 });
  });
});

describe('Alex Surfers — core runner physics, throwables & accessories', () => {
  it('switches lanes cleanly within [-1, 0, 1] and lerps x position', () => {
    const run = new SurfersRun(0, [0, 0, 0], 0, {}, 101);
    expect(run.lane).toBe(0);
    expect(run.moveLeft()).toBe(true);
    expect(run.lane).toBe(-1);
    expect(run.moveLeft()).toBe(false);
    expect(run.moveRight()).toBe(true);
    expect(run.moveRight()).toBe(true);
    expect(run.lane).toBe(1);
    for (let i = 0; i < 30; i++) run.tick(1 / 60);
    expect(run.x).toBeGreaterThan(LANE_WIDTH * 0.9);
  });

  it('jumps, rolls, and fast-falls cleanly', () => {
    const run = new SurfersRun(0, [0, 0, 0], 0, {}, 102);
    run.obstacles = [];
    expect(run.jump()).toBe(true);
    run.tick(1 / 60);
    expect(run.y).toBeGreaterThan(0);
    expect(run.grounded).toBe(false);
    // Roll mid-air triggers fast fall
    run.roll();
    expect(run.rollTimer).toBeGreaterThan(0);
    expect(run.vy).toBeLessThanOrEqual(-24);
    for (let i = 0; i < 30; i++) run.tick(1 / 60);
    expect(run.grounded).toBe(true);
    expect(run.y).toBe(0);
  });

  it('throws a projectile to smash a barricade ahead and awards yarn + combo', () => {
    const run = new SurfersRun(0, [0, 0, 2], 0, {}, 103);
    expect(run.ammo).toBe(5); // 3 base + 2 upgrade
    run.obstacles = [
      {
        id: 999,
        kind: 'barricade',
        lane: 0,
        z: -12,
        length: 1.4,
        height: 1.75,
        bottomY: 0,
      },
    ];
    expect(run.hasBarricadeAhead).toBe(true);
    expect(run.throwItem()).toBe(true);
    expect(run.ammo).toBe(4);

    for (let i = 0; i < 30; i++) run.tick(1 / 60);

    expect(run.smashed).toBe(1);
    expect(run.smashCombo).toBe(1);
    expect(run.yarn).toBeGreaterThanOrEqual(2);
    expect(run.obstacles.find((o) => o.id === 999)).toBeUndefined();
  });

  it('lets Alex roll safely under an overhead beam without crashing', () => {
    const onFinish = vi.fn();
    const run = new SurfersRun(1, [0, 0, 0], 0, { onFinish }, 104);
    run.obstacles = [
      {
        id: 500,
        kind: 'overhead',
        lane: 0,
        z: -3,
        length: 1.2,
        height: 3.1,
        bottomY: 1.18,
      },
    ];
    run.roll();
    for (let i = 0; i < 25; i++) run.tick(1 / 60);
    expect(run.over).toBe(false);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('supports riding atop a train roof via its boarding ramp', () => {
    const run = new SurfersRun(2, [0, 0, 0], 0, {}, 105);
    run.obstacles = [
      {
        id: 600,
        kind: 'train',
        lane: 0,
        z: -10,
        length: 12,
        height: TRAIN_HEIGHT,
        bottomY: 0,
        hasRamp: true,
        rampLength: 4.6,
      },
    ];
    let peakY = 0;
    for (let i = 0; i < 45; i++) {
      run.tick(1 / 60);
      peakY = Math.max(peakY, run.y);
    }
    expect(run.over).toBe(false);
    expect(peakY).toBeGreaterThan(TRAIN_HEIGHT * 0.85);
  });

  it('pulls yarn from other lanes when Magnet is active', () => {
    const run = new SurfersRun(0, [2, 0, 0], 0, {}, 106);
    run.obstacles = [];
    run.items = [
      { id: 1, kind: 'magnet', lane: 0, x: 0, y: 0.9, z: -0.5 },
      { id: 2, kind: 'yarn', lane: 1, x: LANE_WIDTH, y: 0.9, z: -6 },
      { id: 3, kind: 'yarn', lane: -1, x: -LANE_WIDTH, y: 0.9, z: -8 },
    ];
    for (let i = 0; i < 40; i++) run.tick(1 / 60);
    expect(run.magnetTimer).toBeGreaterThan(10); // upgraded magnetMax = 14s
    expect(run.yarn).toBe(2);
  });

  it('absorbs 1 lethal crash when Hoverboard (Tábua de Passar) is active and keeps running', () => {
    const onFinish = vi.fn();
    const run = new SurfersRun(0, [0, 2, 0], 0, { onFinish }, 107);
    run.boardTimer = run.boardMax;
    expect(run.boardMax).toBe(22); // 14 + 2*4
    run.obstacles = [
      {
        id: 700,
        kind: 'barricade',
        lane: 0,
        z: -1.5,
        length: 1.4,
        height: 1.75,
        bottomY: 0,
      },
    ];
    for (let i = 0; i < 15; i++) run.tick(1 / 60);
    expect(run.over).toBe(false);
    expect(run.boardTimer).toBe(0);
    expect(run.invulnTimer).toBeGreaterThan(1.0);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('ends run, produces summary, and invokes onFinish on unprotected head-on crash', () => {
    const onFinish = vi.fn();
    const run = new SurfersRun(1, [0, 0, 0], 10, { onFinish }, 108);
    run.obstacles = [
      {
        id: 800,
        kind: 'barricade',
        lane: 0,
        z: -1.2,
        length: 1.4,
        height: 1.75,
        bottomY: 0,
      },
    ];
    for (let i = 0; i < 15; i++) run.tick(1 / 60);
    expect(run.over).toBe(true);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(run.summary?.mapId).toBe(1);
  });

  it('gives 2.5s safe opening runway with no obstacle immediately in front of Alex', () => {
    const run = new SurfersRun(0, [0, 0, 0], 0, {}, 201);
    const closestZ = Math.max(...run.obstacles.map((o) => o.z));
    expect(closestZ).toBeLessThanOrEqual(-45);
  });

  it('forgives 1st low hurdle stumble (Boss closes in) and catches Alex on 2nd consecutive stumble', () => {
    const onFinish = vi.fn();
    const run = new SurfersRun(0, [0, 0, 0], 0, { onFinish }, 202);
    run.obstacles = [
      { id: 901, kind: 'low', lane: 0, z: -1.2, length: 1.0, height: 1.05, bottomY: 0 },
    ];
    for (let i = 0; i < 12; i++) run.tick(1 / 60);
    expect(run.over).toBe(false);
    expect(run.stumbled).toBe(true);
    expect(run.chaserTimer).toBeGreaterThan(5);
    expect(onFinish).not.toHaveBeenCalled();

    // Wait out brief stumble invulnerability then hit a 2nd low hurdle while Boss is right behind!
    run.invulnTimer = 0;
    run.obstacles = [
      { id: 902, kind: 'low', lane: 0, z: -1.2, length: 1.0, height: 1.05, bottomY: 0 },
    ];
    for (let i = 0; i < 12; i++) run.tick(1 / 60);
    expect(run.over).toBe(true);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('buffers a lane shift when grazing near the end of an adjacent train and shifts once clear', () => {
    const run = new SurfersRun(0, [0, 0, 0], 0, {}, 203);
    // Train occupies lane 1, rear edge near z = 3.5 (within 3.4m of clearing!)
    run.obstacles = [
      { id: 903, kind: 'train', lane: 1, z: 3.8, length: 12, height: TRAIN_HEIGHT, bottomY: 0 },
    ];
    // Immediate call buffers rather than failing forever
    run.moveRight();
    for (let i = 0; i < 18; i++) run.tick(1 / 60);
    expect(run.lane).toBe(1);
    expect(run.over).toBe(false);
  });

  it('advances oncoming moving trains faster than stationary track speed', () => {
    const run = new SurfersRun(2, [0, 0, 0], 0, {}, 204);
    run.obstacles = [
      { id: 904, kind: 'train', lane: -1, z: -60, length: 12, height: TRAIN_HEIGHT, bottomY: 0 },
      { id: 905, kind: 'train', lane: 1, z: -60, length: 12, height: TRAIN_HEIGHT, bottomY: 0, movingSpeed: 12 },
    ];
    for (let i = 0; i < 30; i++) run.tick(1 / 60);
    const stat = run.obstacles.find((o) => o.id === 904)!;
    const mov = run.obstacles.find((o) => o.id === 905)!;
    expect(mov.z).toBeGreaterThan(stat.z + 4);
  });
});
