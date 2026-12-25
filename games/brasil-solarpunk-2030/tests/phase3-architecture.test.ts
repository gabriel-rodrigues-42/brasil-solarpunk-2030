import { test } from 'vitest';
import assert from 'node:assert/strict';
import { MAP_IDS, isValidMapId } from '../src/data/mapIds';
import {
  MAP_REGISTRY,
  MapPackageRegistry,
  expeditionToSectorGraph,
  getBossTriggerDistrictThresholds,
} from '../src/data/mapRegistry';
import { MechanicRegistry, type ActiveMechanicInstance } from '../src/game/shared/mechanics/MapMechanicPlugin';
import { evaluateEffects, validateEffectSpecs, type EffectSpec } from '../src/game/shared/effects/EffectEngine';

test('MAP_IDS: exports all 8 canonical maps and rejects unknown ids', () => {
  assert.deepEqual(
    [...MAP_IDS],
    ['goiania', 'river', 'fire', 'congress', 'caatinga', 'pantanal', 'atlantica', 'araucaria'],
  );
  assert.equal(isValidMapId('goiania'), true);
  assert.equal(isValidMapId('araucaria'), true);
  assert.equal(isValidMapId('atlantis'), false);
  assert.equal(isValidMapId(42), false);
});

test('MAP_REGISTRY: loads all 4 core maps and supports adding a new map package without scene edits', async () => {
  for (const id of MAP_IDS) {
    assert.equal(MAP_REGISTRY.has(id), true, `Missing ${id} in MAP_REGISTRY`);
    const pkg = await MAP_REGISTRY.load(id);
    assert.equal(pkg.id, id);
    assert.equal(pkg.districtCount, 4);
  }

  // Isolated registry proves a dummy 5th map can be added purely via data registration
  const reg = new MapPackageRegistry();
  reg.register('test_sertao', async () => ({
    id: 'test_sertao',
    order: 5,
    worldSize: 3600,
    districtCount: 6,
    mechanics: ['drought_heat', 'wind_gust'],
  }));
  const loaded = await reg.load('test_sertao');
  assert.equal(loaded.worldSize, 3600);
  assert.equal(loaded.districtCount, 6);
  assert.deepEqual(loaded.mechanics, ['drought_heat', 'wind_gust']);
});

test('getBossTriggerDistrictThresholds: preserves [1,3,4] for 4 districts and scales cleanly for 6 & 8', () => {
  assert.deepEqual(getBossTriggerDistrictThresholds(4), [1, 3, 4]);
  assert.deepEqual(getBossTriggerDistrictThresholds(6), [2, 4, 6]);
  assert.deepEqual(getBossTriggerDistrictThresholds(8), [2, 5, 8]);
});

test('expeditionToSectorGraph: adapts a 4-tier expedition into 4 sectors + 3 ladder links', () => {
  const mockExp = {
    mapId: 'goiania',
    worldWidth: 1480,
    worldHeight: 4400,
    tiers: [
      {
        index: 1,
        name: { pt: 'T1', en: 'T1' },
        storyBeat: { pt: 'S1', en: 'S1' },
        yMin: 3340,
        yMax: 4300,
        campPos: { x: 740, y: 4200 },
        ladderUp: { id: 'l1', x: 740, bottomY: 3360, topY: 3170 },
        landmarks: [],
        hazards: [],
        nodes: [],
        mobs: [],
      },
      {
        index: 2,
        name: { pt: 'T2', en: 'T2' },
        storyBeat: { pt: 'S2', en: 'S2' },
        yMin: 2230,
        yMax: 3190,
        campPos: { x: 740, y: 3100 },
        ladderUp: { id: 'l2', x: 740, bottomY: 2250, topY: 2060 },
        landmarks: [],
        hazards: [],
        nodes: [],
        mobs: [],
      },
      {
        index: 3,
        name: { pt: 'T3', en: 'T3' },
        storyBeat: { pt: 'S3', en: 'S3' },
        yMin: 1120,
        yMax: 2080,
        campPos: { x: 740, y: 1990 },
        ladderUp: { id: 'l3', x: 740, bottomY: 1140, topY: 950 },
        landmarks: [],
        hazards: [],
        nodes: [],
        mobs: [],
      },
      {
        index: 4,
        name: { pt: 'T4', en: 'T4' },
        storyBeat: { pt: 'S4', en: 'S4' },
        yMin: 150,
        yMax: 970,
        campPos: { x: 740, y: 900 },
        landmarks: [],
        hazards: [],
        nodes: [],
        mobs: [],
        lieutenant: { name: { pt: 'Boss', en: 'Boss' } },
      },
    ],
  };

  const graph = expeditionToSectorGraph(mockExp as unknown as Parameters<typeof expeditionToSectorGraph>[0]);
  assert.equal(graph.sectors.length, 4);
  assert.equal(graph.links.length, 3);
  assert.equal(graph.sectors[0].role, 'camp');
  assert.equal(graph.sectors[3].role, 'summit');
  assert.equal(graph.sectors[3].hasLieutenant, true);
  assert.equal(graph.links[0].from, 'goiania_t1');
  assert.equal(graph.links[0].to, 'goiania_t2');
});

test('MechanicRegistry: mounts, updates, queries move modifiers, and destroys cleanly', () => {
  const reg = new MechanicRegistry();
  let destroyed = false;
  reg.register<{ elapsed: number }>({
    id: 'test_wind',
    create: () => ({ elapsed: 0 }),
    update: (s, dt) => {
      s.elapsed += dt;
    },
    modifyMove: () => ({ speedMult: 1.25, forceX: 40 }),
    destroy: () => {
      destroyed = true;
    },
  });

  const active = reg.mount(['test_wind', 'nonexistent_id'], { mapId: 'caatinga' }) as ActiveMechanicInstance<{
    elapsed: number;
  }>[];
  assert.equal(active.length, 1);
  active[0].plugin.update(active[0].state, 0.5);
  assert.equal(active[0].state.elapsed, 0.5);
  assert.deepEqual(active[0].plugin.modifyMove?.(active[0].state, 0, 0, true), { speedMult: 1.25, forceX: 40 });
  reg.unmountAll(active);
  assert.equal(destroyed, true);
  assert.equal(active.length, 0);
});

test('EffectEngine: validates specs and evaluates conditional modifiers accurately', () => {
  const validSpecs: EffectSpec[] = [
    { id: 'solar_cleave', trigger: 'on_skill', condition: 'always', effect: 'damage_mult', value: 0.2 },
    { id: 'exposed_bonus', trigger: 'on_hit', condition: 'target_exposed', effect: 'damage_mult', value: 0.3 },
    { id: 'ole_refund', trigger: 'on_ole', effect: 'skill_cd_refund_pct', value: 25 },
  ];
  assert.deepEqual(validateEffectSpecs(validSpecs), []);

  // Deliberately invalid: cast past the type system to exercise the runtime validator.
  const badSpecs = [
    { id: 'broken', trigger: 'on_moon_phase', condition: 'bad_cond', effect: 'fly_away', value: Number.NaN },
  ] as unknown as EffectSpec[];
  const errs = validateEffectSpecs(badSpecs);
  assert.equal(errs.length, 4);

  const hitExposed = evaluateEffects(validSpecs, 'on_hit', { targetExposed: true });
  assert.equal(hitExposed.damage_mult, 0.3);
  const hitNormal = evaluateEffects(validSpecs, 'on_hit', { targetExposed: false });
  assert.equal(hitNormal.damage_mult, undefined);
});
