import { describe, expect, test } from 'vitest';
import { MAP_IDS } from '../src/data/mapIds';
import { isMapUnlocked } from '../src/data/maps';
import { getExpedition, EXPEDITION_WORLD_W, EXPEDITION_WORLD_H } from '../src/data/expeditions';
import {
  EXPEDITION_TALENTS,
  TALENT_BRANCHES,
  canAllocateTalent,
  computeTalentBonuses,
  countSpentTalentPoints,
  getUnspentTalentPoints,
  sanitizeAllocatedTalents,
  totalTalentPointsForLevel,
  type AllocatedTalentsMap,
} from '../src/data/expeditionTalents';
import { migrateProfile, isArenaUnlocked } from '../src/services/storage';
import {
  EXIT_GATE_X,
  EXIT_GATE_HALF_W,
  EXIT_PORTAL_Y,
  EXIT_SANCTUARY_TOP_Y,
  HALF_WORLD,
} from '../src/game/arena/shared';
import { computeClusterLayout } from '../src/components/hud/touchLayout';

describe('6-Tier ARPG Campaign Expansion', () => {
  test('every chapter expands to 6 distinct vertical tiers with full parity across all 8 biomes', () => {
    expect(EXPEDITION_WORLD_W).toBeGreaterThanOrEqual(2900);
    expect(EXPEDITION_WORLD_H).toBeGreaterThanOrEqual(9000);

    for (const mapId of MAP_IDS) {
      const exp = getExpedition(mapId);
      expect(exp.tiers, mapId).toHaveLength(6);
      expect(exp.tiers.map((t) => t.index)).toEqual([1, 2, 3, 4, 5, 6]);

      // Every tier sits strictly north of the previous tier (decreasing Y)
      for (let i = 0; i < exp.tiers.length - 1; i++) {
        expect(exp.tiers[i].yMin).toBeGreaterThan(exp.tiers[i + 1].yMax);
        expect(exp.tiers[i].ladderUp, `${mapId} tier ${i + 1} missing ladderUp`).toBeDefined();
      }

      // Maps 5-8 must match Maps 1-4 tactical mob density (>= 45 total required mobs per chapter!)
      const totalReqMobs = exp.tiers.reduce((sum, t) => sum + t.mobs.filter((m) => !m.optional).length, 0);
      expect(totalReqMobs, `${mapId} too sparse (${totalReqMobs})`).toBeGreaterThanOrEqual(45);

      // Tier 3 Mid-Boss and Tier 6 Summit Boss both exist with biome signature
      const midBoss = exp.tiers[2].lieutenant;
      const summitBoss = exp.tiers[5].lieutenant;
      expect(midBoss, `${mapId} missing Tier 3 Mid-Boss`).toBeDefined();
      expect(midBoss?.isMidBoss).toBe(true);
      expect(midBoss?.bossSignature).toBe(mapId);

      expect(summitBoss, `${mapId} missing Tier 6 Summit Boss`).toBeDefined();
      expect(summitBoss?.bossSignature).toBe(mapId);
      expect(summitBoss!.maxHp).toBeGreaterThan(midBoss!.maxHp);

      // Interactive twists: barricades, relays (T2 & T5), optional shrines (T3 & T4), branching ladders
      expect((exp.tiers[0].barricades ?? []).length).toBeGreaterThan(0);
      expect((exp.tiers[1].extraLadders ?? []).length).toBeGreaterThan(0);
      expect(exp.tiers[1].relay).toBeDefined();
      expect(exp.tiers[4].relay).toBeDefined();
      expect(exp.tiers[2].shrine).toBeDefined();
      expect(exp.tiers[3].shrine).toBeDefined();

      // Sealed Northern Exit Sanctuary sits cleanly north of Tier 6
      const es = exp.exitSanctuary;
      expect(es, `${mapId} missing exitSanctuary`).toBeDefined();
      expect(es!.gateY).toBe(exp.tiers[5].yMin);
      expect(es!.portalY).toBeLessThan(es!.gateY);
      expect(es!.vaultChest.isChest).toBe(true);
    }
  });
});

describe('Post-Boss Exit Sanctuary (Act II Arena)', () => {
  test('Arena Exit Sanctuary coordinates sit cleanly above the northern border at center', () => {
    expect(EXIT_GATE_X).toBe(HALF_WORLD);
    expect(EXIT_GATE_HALF_W).toBeGreaterThanOrEqual(150);
    expect(EXIT_SANCTUARY_TOP_Y).toBeLessThan(0);
    expect(EXIT_PORTAL_Y).toBeGreaterThan(EXIT_SANCTUARY_TOP_Y);
    expect(EXIT_PORTAL_Y).toBeLessThan(0);
  });
});

describe('ARPG Talent Tree & Persistence', () => {
  test('catalog has 3 branches × 4 talents with valid prerequisites', () => {
    expect(TALENT_BRANCHES).toHaveLength(3);
    expect(EXPEDITION_TALENTS).toHaveLength(12);
    for (const branch of TALENT_BRANCHES) {
      const items = EXPEDITION_TALENTS.filter((t) => t.branch === branch.id);
      expect(items).toHaveLength(4);
      expect(items.map((t) => t.row).sort()).toEqual([0, 1, 2, 3]);
    }
  });

  test('enforces Hero Level talent budget, branch prerequisites, and computes real bonuses', () => {
    expect(totalTalentPointsForLevel(1)).toBe(0);
    expect(totalTalentPointsForLevel(6)).toBe(5);

    const empty: AllocatedTalentsMap = {};
    expect(canAllocateTalent(1, empty, 'blade_combo')).toBe(false);
    expect(canAllocateTalent(2, empty, 'blade_combo')).toBe(true);
    expect(canAllocateTalent(2, empty, 'blade_arc_wave')).toBe(false); // needs 1 pt in branch first

    const built: AllocatedTalentsMap = {
      blade_combo: 2,
      blade_arc_wave: 2,
      blade_crit_surge: 1,
      blade_alvorada_nova: 1,
      mut_treasure_aura: 1, // invalid without 5 pts in mutirao!
    };
    const sanitized = sanitizeAllocatedTalents(built, 8);
    expect(sanitized.blade_alvorada_nova).toBe(1);
    expect(sanitized.mut_treasure_aura).toBeUndefined();
    expect(countSpentTalentPoints(sanitized)).toBe(6);
    expect(getUnspentTalentPoints(8, sanitized)).toBe(1);

    const bonuses = computeTalentBonuses(sanitized);
    expect(bonuses.alvoradaNova).toBe(true);
    expect(bonuses.basicDmgMult).toBeCloseTo(1.24, 5);
    expect(bonuses.solarArcWaveRank).toBe(2);
    expect(bonuses.critUltCharge).toBeGreaterThan(0);
  });

  test('PlayerProfile migration persists and sanitizes expeditionTalents', () => {
    const migrated = migrateProfile({
      expeditionLevel: 7,
      expeditionTalents: {
        mut_vitality: 3,
        mut_slam_vortex: 2,
        mut_treasure_aura: 1,
        bogus_id: 99,
      },
    });
    expect(migrated.expeditionLevel).toBe(7);
    expect(migrated.expeditionTalents).toEqual({
      mut_vitality: 3,
      mut_slam_vortex: 2,
      mut_treasure_aura: 1,
    });
  });
});

describe('Dual-Track Campaign Unlocks', () => {
  test('clearing Map N Act I unlocks BOTH Map N Act II AND Map N+1 Act I', () => {
    const profile = migrateProfile({
      clearedMaps: [],
      clearedExpeditions: ['goiania'],
      selectedMap: 'river',
    });
    expect(isArenaUnlocked('goiania', profile)).toBe(true);
    expect(isMapUnlocked('river', profile.clearedMaps, profile.clearedExpeditions)).toBe(true);
    expect(isMapUnlocked('fire', profile.clearedMaps, profile.clearedExpeditions)).toBe(false);
    expect(profile.selectedMap).toBe('river');
  });
});

describe('Mobile Touch Action Cluster (with Alvorada Ultimate extraOuter)', () => {
  test('never overlaps any buttons in portrait or landscape on mobile viewports', () => {
    for (const [vw, vh] of [
      [390, 844],
      [844, 390],
      [375, 667],
    ] as const) {
      for (const hand of ['right', 'left'] as const) {
        const L = computeClusterLayout(vw, vh, 1, hand, true);
        const nodes = [
          { name: 'dash', pt: L.dash, r: L.dashHit / 2 },
          { name: 'arc0', pt: L.arc[0], r: L.skillHit / 2 },
          { name: 'arc1', pt: L.arc[1], r: L.skillHit / 2 },
          { name: 'arc2', pt: L.arc[2], r: L.skillHit / 2 },
          { name: 'outer', pt: L.outer, r: L.skillHit / 2 },
          { name: 'extraOuter', pt: L.extraOuter, r: L.skillHit / 2 },
        ];
        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const d = Math.hypot(nodes[i].pt.x - nodes[j].pt.x, nodes[i].pt.y - nodes[j].pt.y);
            expect(d, `${vw}x${vh} ${hand}: ${nodes[i].name} vs ${nodes[j].name}`).toBeGreaterThanOrEqual(
              nodes[i].r + nodes[j].r,
            );
          }
        }
      }
    }
  });
});
