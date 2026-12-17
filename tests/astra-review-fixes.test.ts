import { test, vi } from 'vitest';
import assert from 'node:assert/strict';

// Phaser needs a real browser; these tests only touch plain game logic.
vi.mock('phaser', () => ({ default: {} }));

import { ProjectileSystem } from '../src/game/arena/systems/ProjectileSystem';
import { MAP_IDS } from '../src/data/mapIds';
import { allyPool } from '../src/data/allies';
import { allyCapFor } from '../src/data/rewards';
import { GEAR_CATALOG, getLootPoolForMap } from '../src/data/gear';
import { EXPEDITION_BLESSINGS_BY_ID } from '../src/data/expeditionBlessings';
import { migrateProfile } from '../src/services/storage';
import { MAPS } from '../src/data/maps';
import { getExpedition } from '../src/data/expeditions';

test('Astra P0 #1: Piercing chain lightning multi-kill does not crash when enemies array shrinks mid-loop', () => {
  const mkEnemy = (id: number, x: number, y: number, hp: number) => ({
    id,
    kind: 'lobbyist',
    hp,
    radius: 16,
    isBoss: false,
    isElite: false,
    exposedSec: 0,
    vxKnock: 0,
    vyKnock: 0,
    shootAnimTimerMs: 0,
    sprite: { x, y, destroy() {} },
  });

  const enemies = [mkEnemy(1, 100, 100, 10), mkEnemy(2, 120, 100, 5), mkEnemy(3, 130, 100, 5)];
  let chainBolts = 0;
  let shockwaves = 0;
  const mockScene = {
    enemies,
    props: [],
    buildings: [],
    allies: [],
    player: { x: 0, y: 100 },
    dmgSource: 'escudo_prisma',
    fire: { isBurning: () => false, extinguishAround() {} },
    bossSig: { blocksShot: () => false },
    textures: { exists: () => false },
    mapDef: { enemyNames: {} },
    fx: {
      spawnLightningBolt: () => {
        chainBolts++;
      },
      triggerShockwave: () => {
        shockwaves++;
      },
      spawnDebrisBurst() {},
      spawnRing() {},
    },
    enemySys: {
      damageEnemy(e: (typeof enemies)[number], idx: number, dmg: number) {
        assert.equal(enemies[idx], e, 'live index must match enemy entity');
        e.hp -= dmg;
        if (e.hp <= 0) enemies.splice(idx, 1);
      },
    },
    projectiles: [
      {
        sprite: { x: 100, y: 100, rotation: 0, destroy() {} },
        vx: 100,
        vy: 0,
        damage: 40,
        radius: 12,
        lifeMs: 500,
        pierceLeft: 4,
        explosiveRadius: 0,
        fromEnemy: false,
        hitIds: new Set(),
        trailTimer: 0,
        chainLightning: true,
        exposesEnemies: true,
        source: 'escudo_prisma',
      },
    ],
  };

  // Partial scene: only what ProjectileSystem touches.
  const sys = new ProjectileSystem(mockScene as unknown as ConstructorParameters<typeof ProjectileSystem>[0]);
  assert.doesNotThrow(() => sys.updateProjectiles(16, 0.016));
  assert.equal(enemies.length, 0, 'all 3 low-HP enemies should be cleanly defeated');
  assert.ok(chainBolts >= 2, `expected chain lightning bolts to fire, got ${chainBolts}`);

  // Also test explosive + chain lightning together (evolved Arco Hidrossolar)
  mockScene.enemies.push(mkEnemy(10, 200, 200, 100), mkEnemy(11, 240, 200, 100));
  mockScene.projectiles.push({
    sprite: { x: 200, y: 200, rotation: 0, destroy() {} },
    vx: 100,
    vy: 0,
    damage: 50,
    radius: 12,
    lifeMs: 500,
    pierceLeft: 2,
    explosiveRadius: 64,
    fromEnemy: false,
    hitIds: new Set(),
    trailTimer: 0,
    chainLightning: true,
    exposesEnemies: true,
    source: 'arco_hidrossolar',
  });
  const boltsBefore = chainBolts;
  assert.doesNotThrow(() => sys.updateProjectiles(16, 0.016));
  assert.equal(shockwaves, 1, 'explosive shockwave must trigger');
  assert.ok(chainBolts > boltsBefore, 'chain lightning must ALSO fire on explosive+chain shots');
});

test('Astra P1 #1: All 4 Maps 5–8 reward allies are reachable within the 10-ally cap', () => {
  const allCleared = [...MAP_IDS];
  const cap = allyCapFor(allCleared);
  const pool = allyPool(allCleared);
  const reachable = new Set<string>(pool.slice(0, cap).map((a) => a.id));
  for (const id of [
    'eng_cisterna',
    'biologa_campo',
    'eng_cooperado',
    'cientista_aberta',
    'brigadista',
    'boto',
    'rede',
  ]) {
    assert.ok(reachable.has(id), `Reward ally ${id} must be within first ${cap} recruits`);
  }
});

test('Astra P1 #5: Every single one of the 48 gear items is acquirable (starter gauntlet or map loot pool)', () => {
  const acquirable = new Set(['tool_manopla_base']);
  for (const mapId of MAP_IDS) {
    for (const g of getLootPoolForMap(mapId)) acquirable.add(g.id);
  }
  for (const g of GEAR_CATALOG) {
    assert.ok(acquirable.has(g.id), `Gear item ${g.id} (${g.mapOrigin}) is unreachable in any loot pool`);
  }
});

test('Astra P1 #2/#8/#10 & storage: blessings define real multipliers, shrine mobs are optional, victory bonuses match copy, 7 crowns persist', () => {
  assert.ok((EXPEDITION_BLESSINGS_BY_ID.finisher_fury.stats?.finisherMult ?? 1) > 1);
  assert.ok((EXPEDITION_BLESSINGS_BY_ID.stagger_breaker.stats?.staggerMult ?? 1) > 1);

  // Optional side-clearing shrine mobs exist on Tier 2 & Tier 3 of every expedition
  for (const mapId of MAP_IDS) {
    const exp = getExpedition(mapId);
    assert.ok(
      exp.tiers[1].mobs.some((m) => m.optional),
      `${mapId} Tier 2 missing optional shrine mobs`,
    );
    assert.ok(
      exp.tiers[2].mobs.some((m) => m.optional),
      `${mapId} Tier 3 missing optional shrine mobs`,
    );
  }

  // Victory score bonus matches Maps 5–8 advertised rewards
  assert.equal(MAPS.caatinga.victoryScoreBonus, 3500);
  assert.equal(MAPS.pantanal.victoryScoreBonus, 4000);
  assert.equal(MAPS.atlantica.victoryScoreBonus, 4500);
  assert.equal(MAPS.araucaria.victoryScoreBonus, 6000);

  // Profile round-trip preserves 7 Hard Mandate crowns (not clamped to 3)
  const migrated = migrateProfile({ mapCrowns: { araucaria: 7, caatinga: 5 } });
  assert.equal(migrated.mapCrowns.araucaria, 7);
  assert.equal(migrated.mapCrowns.caatinga, 5);
});
