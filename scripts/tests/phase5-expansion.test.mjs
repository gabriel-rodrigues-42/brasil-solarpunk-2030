import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import module from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Resolve extensionless TypeScript relative imports (e.g., '../services/assetUrl') under Node's native test runner
module.registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[a-z]+$/i.test(specifier) && context.parentURL) {
      const base = path.dirname(fileURLToPath(context.parentURL));
      const tsPath = path.resolve(base, `${specifier}.ts`);
      if (fs.existsSync(tsPath)) {
        return { url: pathToFileURL(tsPath).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const { MAP_IDS, isValidMapId } = await import('../../src/data/mapIds.ts');
const { MAP_REGISTRY } = await import('../../src/data/mapRegistry.ts');
const { WEAPONS, WEAPONS_BY_ID } = await import('../../src/data/weapons.ts');
const { PASSIVES, PASSIVES_BY_ID } = await import('../../src/data/passives.ts');
const { LAWS, LAWS_BY_ID } = await import('../../src/data/laws.ts');
const { RELICS } = await import('../../src/data/relics.ts');
const { PACTS } = await import('../../src/data/pacts.ts');
const { ALL_ALLIES, allyPool } = await import('../../src/data/allies.ts');
const { GEAR_CATALOG, GEAR_BY_ID, GEAR_SLOTS, computeExpeditionStats } = await import('../../src/data/gear.ts');
const { EXPEDITION_BLESSINGS } = await import('../../src/data/expeditionBlessings.ts');
const { MEDALS, MEDALS_BY_ID } = await import('../../src/data/medals.ts');
const { STARTER_WEAPONS, MAP_REWARDS, allyCapFor, passiveSlotsFor, damageBonusFor } = await import('../../src/data/rewards.ts');

test('Phase 5: 8 canonical Brazilian biome maps registered with WebP cards on disk', () => {
  assert.equal(MAP_IDS.length, 8);
  assert.deepEqual([...MAP_IDS], [
    'goiania',
    'river',
    'fire',
    'congress',
    'caatinga',
    'pantanal',
    'atlantica',
    'araucaria',
  ]);
  for (const id of MAP_IDS) {
    assert.ok(MAP_REGISTRY.has(id), `MAP_REGISTRY missing ${id}`);
    assert.ok(isValidMapId(id), `${id} should be valid`);
    assert.ok(MAP_REWARDS[id], `MAP_REWARDS missing ${id}`);
    const cardPath = path.resolve(process.cwd(), `public/assets/maps/${id}/map_card_${id}.webp`);
    assert.ok(fs.existsSync(cardPath), `Missing map card WebP: ${cardPath}`);
    const bytes = fs.statSync(cardPath).size;
    assert.ok(bytes > 5_000 && bytes < 80_000, `Unexpected card size for ${id}: ${bytes} bytes`);
  }
});

test('Phase 5: Core content rosters doubled across every axis with full referential integrity', () => {
  assert.ok(WEAPONS.length >= 18, `Expected >=18 weapons, got ${WEAPONS.length}`);
  assert.ok(PASSIVES.length >= 12, `Expected >=12 passives, got ${PASSIVES.length}`);
  assert.ok(LAWS.length >= 32, `Expected >=32 laws, got ${LAWS.length}`);
  assert.ok(RELICS.length >= 16, `Expected >=16 relics, got ${RELICS.length}`);
  assert.ok(PACTS.length >= 7, `Expected >=7 pacts, got ${PACTS.length}`);
  assert.ok(ALL_ALLIES.length >= 14, `Expected >=14 allies, got ${ALL_ALLIES.length}`);
  assert.ok(GEAR_CATALOG.length >= 48, `Expected >=48 gear items, got ${GEAR_CATALOG.length}`);
  assert.ok(EXPEDITION_BLESSINGS.length >= 20, `Expected >=20 blessings, got ${EXPEDITION_BLESSINGS.length}`);
  assert.ok(MEDALS.length >= 36, `Expected >=36 medals, got ${MEDALS.length}`);
  assert.ok(STARTER_WEAPONS.length >= 8, `Expected >=8 starter weapons, got ${STARTER_WEAPONS.length}`);

  // Every weapon evolution points to a real law & real passive
  for (const w of WEAPONS) {
    if (w.evolution) {
      assert.ok(LAWS_BY_ID[w.evolution.requiredLaw], `${w.id} missing law ${w.evolution.requiredLaw}`);
      assert.ok(PASSIVES_BY_ID[w.evolution.pairedPassive], `${w.id} missing passive ${w.evolution.pairedPassive}`);
    }
    if (w.unlockedBy) {
      assert.ok(isValidMapId(w.unlockedBy), `${w.id} invalid unlockedBy ${w.unlockedBy}`);
    }
  }

  // Every law's mapId & evolutionWeaponId are valid
  for (const l of LAWS) {
    if (l.mapId) assert.ok(isValidMapId(l.mapId), `${l.id} invalid mapId ${l.mapId}`);
    if (l.evolutionWeaponId) assert.ok(WEAPONS_BY_ID[l.evolutionWeaponId], `${l.id} invalid evolutionWeaponId ${l.evolutionWeaponId}`);
  }

  // Every map has boss & clear medals
  for (const id of MAP_IDS) {
    assert.ok(MEDALS_BY_ID[`boss_${id}`], `Missing boss_${id} medal`);
    assert.ok(MEDALS_BY_ID[`clear_${id}`], `Missing clear_${id} medal`);
  }
});

test('Phase 5: All 8 biomes have complete 4-piece gear sets & ladder progression scales cleanly', () => {
  for (const id of MAP_IDS) {
    const pieces = GEAR_CATALOG.filter((g) => g.mapOrigin === id);
    const slots = new Set(pieces.map((p) => p.slot));
    for (const slot of GEAR_SLOTS) {
      assert.ok(slots.has(slot), `Biome ${id} missing gear slot ${slot}`);
    }
    // Equip a full 4pc biome set and confirm set bonus activates
    const equipped = Object.fromEntries(
      GEAR_SLOTS.map((slot) => [slot, pieces.find((p) => p.slot === slot).id]),
    );
    const owned = Object.values(equipped).map((gid) => ({ id: gid, level: 1, obtainedAt: '2026-12-16' }));
    const stats = computeExpeditionStats(equipped, owned, 1);
    assert.deepEqual(stats.activeSetBonus, { setMap: id, count: 4 }, `4pc set bonus failed for ${id}`);
  }

  // Clearing all 8 maps unlocks all 14 allies, 10 ally cap, 6 passive slots, +30% damage
  const allCleared = [...MAP_IDS];
  assert.equal(allyPool(allCleared).length, 14);
  assert.equal(allyCapFor(allCleared), 10);
  assert.equal(passiveSlotsFor(allCleared), 6);
  assert.ok(Math.abs(damageBonusFor(allCleared) - 1.3) < 1e-9);
  assert.ok(GEAR_BY_ID.tool_arco_continental, 'Map 8 final gear missing');
});
