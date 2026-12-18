import { describe, expect, it } from 'vitest';
import {
  ARENA_PERK_CAPS,
  GEAR_CATALOG,
  MAX_GEAR_LEVEL,
  computeArenaGearPerks,
  getLootPoolForMap,
  rollArenaGearDrop,
  type EquippedGearMap,
  type OwnedGearItem,
} from '../src/data/gear';

describe('Arena Gear integration', () => {
  it('scales Arena gear perks with upgrade level and enforces raised ARENA_PERK_CAPS', () => {
    expect(ARENA_PERK_CAPS).toEqual({
      bonusMaxHp: 40,
      damageBonusPct: 20,
      dashCdReductionPct: 20,
      startGratitude: 30,
      magnetBonusPct: 20,
    });

    const solarTool = GEAR_CATALOG.find((g) => g.slot === 'tool' && g.rarity === 'solar')!;
    const solarMantle = GEAR_CATALOG.find((g) => g.slot === 'mantle' && g.rarity === 'solar')!;
    const solarVisor = GEAR_CATALOG.find((g) => g.slot === 'visor' && g.rarity === 'solar')!;
    const solarEmblem = GEAR_CATALOG.find((g) => g.slot === 'emblem' && g.rarity === 'solar')!;

    const equipped: EquippedGearMap = {
      tool: solarTool.id,
      mantle: solarMantle.id,
      visor: solarVisor.id,
      emblem: solarEmblem.id,
    };

    const lv1Owned: OwnedGearItem[] = [solarTool, solarMantle, solarVisor, solarEmblem].map((g) => ({
      id: g.id,
      level: 1,
      obtainedAt: '2026-01-01',
    }));
    const lv5Owned: OwnedGearItem[] = lv1Owned.map((o) => ({ ...o, level: MAX_GEAR_LEVEL }));

    const p1 = computeArenaGearPerks(equipped, lv1Owned);
    const p5 = computeArenaGearPerks(equipped, lv5Owned);

    expect(p5.bonusMaxHp).toBeGreaterThan(p1.bonusMaxHp);
    expect(p5.damageBonusPct).toBeGreaterThan(p1.damageBonusPct);
    expect(p5.dashCdReductionPct).toBeGreaterThan(p1.dashCdReductionPct);
    expect(p5.startGratitude).toBeGreaterThan(p1.startGratitude);
    expect(p5.magnetBonusPct).toBeGreaterThan(p1.magnetBonusPct);

    expect(p5.bonusMaxHp).toBeLessThanOrEqual(ARENA_PERK_CAPS.bonusMaxHp);
    expect(p5.damageBonusPct).toBeLessThanOrEqual(ARENA_PERK_CAPS.damageBonusPct);
    expect(p5.dashCdReductionPct).toBeLessThanOrEqual(ARENA_PERK_CAPS.dashCdReductionPct);
    expect(p5.startGratitude).toBeLessThanOrEqual(ARENA_PERK_CAPS.startGratitude);
    expect(p5.magnetBonusPct).toBeLessThanOrEqual(ARENA_PERK_CAPS.magnetBonusPct);
  });

  it('rollArenaGearDrop prefers unowned map items, then any unowned item, then map duplicate', () => {
    const goianiaPool = getLootPoolForMap('goiania');
    const firstDrop = rollArenaGearDrop('goiania', new Set(['tool_manopla_base']), () => 0);
    expect(goianiaPool.some((g) => g.id === firstDrop.id)).toBe(true);
    expect(firstDrop.id).not.toBe('tool_manopla_base');

    // When all Goiania pool items are owned, falls back to another unowned item from catalog.
    const ownedGoiania = new Set(['tool_manopla_base', ...goianiaPool.map((g) => g.id)]);
    const fallbackDrop = rollArenaGearDrop('goiania', ownedGoiania, () => 0);
    expect(ownedGoiania.has(fallbackDrop.id)).toBe(false);

    // When every item in the catalog is owned, returns a valid item from the map's pool.
    const allOwned = new Set(GEAR_CATALOG.map((g) => g.id));
    const dupDrop = rollArenaGearDrop('river', allOwned, () => 0);
    expect(getLootPoolForMap('river').some((g) => g.id === dupDrop.id)).toBe(true);
  });
});
