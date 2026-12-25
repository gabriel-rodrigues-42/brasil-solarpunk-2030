import { describe, expect, test, vi } from 'vitest';
import { MAP_IDS } from '../src/data/mapIds';
import { PROFILE_SCHEMA_VERSION, loadProfile, migrateProfile, saveProfile } from '../src/services/storage';
import { memoryStorage } from './helpers/memoryStorage';

const STORAGE_KEY = 'brasil_solarpunk_profile_v2';

describe('migrateProfile: garbage input', () => {
  test.each([null, undefined, 0, 42, '', 'profile', true])('%j → fresh default profile', (raw) => {
    const p = migrateProfile(raw);
    expect(p.schemaVersion).toBe(PROFILE_SCHEMA_VERSION);
    expect(p.lang).toBe('pt');
    expect(p.worldZoom).toBe(1);
    expect(p.hudScale).toBe(1);
    expect(p.hudHand).toBe('right');
    expect(p.hudOpacity).toBe(1);
    expect(p.seenPrologues).toEqual([]);
    expect(p.clearedMaps).toEqual([]);
    expect(p.selectedMap).toBe('goiania');
    expect(p.ownedGear).toEqual([{ id: 'tool_manopla_base', level: 1, obtainedAt: 'starter' }]);
    expect(p.equippedGear).toEqual({ tool: 'tool_manopla_base' });
  });

  test('fresh profiles never share mutable state', () => {
    const a = migrateProfile(null);
    a.seenPrologues.push('goiania');
    a.ownedGear.push({ id: 'x', level: 1, obtainedAt: 'x' });
    a.metaLevels.solar_clinic = 9;
    const b = migrateProfile(null);
    expect(b.seenPrologues).toEqual([]);
    expect(b.ownedGear).toHaveLength(1);
    expect(b.metaLevels.solar_clinic).toBe(0);
  });

  test('wrongly typed fields fall back to defaults', () => {
    const p = migrateProfile({
      musicVolume: 'loud',
      sfxVolume: Number.NaN,
      worldZoom: '1.2',
      hudScale: null,
      hudHand: 'middle',
      hudOpacity: Infinity,
      seenPrologues: 'goiania',
      clearedExpeditions: { goiania: true },
      solarShards: -Infinity,
      expeditionLevel: 'max',
      dailyNicknameSeed: Number.NaN,
    });
    expect(p.musicVolume).toBe(100);
    expect(p.sfxVolume).toBe(100);
    expect(p.worldZoom).toBe(1);
    expect(p.hudScale).toBe(1);
    expect(p.hudHand).toBe('right');
    expect(p.hudOpacity).toBe(1);
    expect(p.seenPrologues).toEqual([]);
    expect(p.clearedExpeditions).toEqual([]);
    expect(p.solarShards).toBe(15);
    expect(p.expeditionLevel).toBe(1);
    expect(p.dailyNicknameSeed).toBe(0);
  });
});

describe('migrateProfile: display settings are clamped', () => {
  test.each([
    ['worldZoom', 0.1, 0.8],
    ['worldZoom', 5, 1.4],
    ['worldZoom', 1.234, 1.23],
    ['hudScale', -3, 0.8],
    ['hudScale', 99, 1.4],
    ['hudScale', 1.1, 1.1],
    ['hudOpacity', 0, 0.5],
    ['hudOpacity', 2, 1],
    ['hudOpacity', 0.756, 0.76],
  ] as const)('%s %d → %d', (field, input, expected) => {
    expect(migrateProfile({ [field]: input })[field]).toBe(expected);
  });

  test('hudHand only accepts "left", everything else is "right"', () => {
    expect(migrateProfile({ hudHand: 'left' }).hudHand).toBe('left');
    expect(migrateProfile({ hudHand: 'right' }).hudHand).toBe('right');
    expect(migrateProfile({ hudHand: 'LEFT' }).hudHand).toBe('right');
  });

  test('volumes are rounded and clamped to 0–100', () => {
    const p = migrateProfile({ musicVolume: 150, sfxVolume: -5 });
    expect(p.musicVolume).toBe(100);
    expect(p.sfxVolume).toBe(0);
    expect(migrateProfile({ musicVolume: 42.6 }).musicVolume).toBe(43);
  });
});

describe('migrateProfile: map id lists', () => {
  test('seenPrologues drops unknown ids, non-strings and duplicates (keeps order)', () => {
    const p = migrateProfile({ seenPrologues: ['river', 'atlantis', 7, null, 'goiania', 'river', '__proto__'] });
    expect(p.seenPrologues).toEqual(['river', 'goiania']);
  });

  test('clearedExpeditions is filtered the same way', () => {
    const p = migrateProfile({ clearedExpeditions: ['fire', 'fire', 'mordor', 'caatinga'] });
    expect(p.clearedExpeditions).toEqual(['fire', 'caatinga']);
  });

  test('all canonical maps survive a round trip', () => {
    const p = migrateProfile({ seenPrologues: [...MAP_IDS], clearedMaps: [...MAP_IDS] });
    expect(p.seenPrologues).toEqual([...MAP_IDS]);
    expect(p.clearedMaps).toEqual([...MAP_IDS]);
  });

  test('selectedMap falls back to goiania when it is locked or unknown', () => {
    expect(migrateProfile({ selectedMap: 'araucaria' }).selectedMap).toBe('goiania');
    expect(migrateProfile({ selectedMap: 'nowhere' }).selectedMap).toBe('goiania');
  });

  test('map crowns are floored and capped at 7; zero/negative crowns are dropped', () => {
    const p = migrateProfile({ mapCrowns: { goiania: 9.7, river: 0, fire: -2, nowhere: 3 } });
    expect(p.mapCrowns).toEqual({ goiania: 7 });
  });
});

describe('migrateProfile: gear', () => {
  test('starter gauntlet is always owned and equipped; unknown gear is dropped', () => {
    const p = migrateProfile({ ownedGear: [{ id: 'not_real_gear', level: 3 }, 'junk', null], equippedGear: {} });
    expect(p.ownedGear.map((g) => g.id)).toEqual(['tool_manopla_base']);
    expect(p.equippedGear.tool).toBe('tool_manopla_base');
  });

  test('equipped gear must be owned', () => {
    const p = migrateProfile({ equippedGear: { tool: 'tool_arco_continental' } });
    expect(p.equippedGear.tool).toBe('tool_manopla_base');
  });
});

describe('loadProfile / saveProfile', () => {
  test('round-trips through localStorage', () => {
    vi.stubGlobal('localStorage', memoryStorage());
    vi.stubGlobal('window', {});
    const p = migrateProfile({ lang: 'en', hudScale: 1.2, seenPrologues: ['goiania'] });
    saveProfile(p);
    const loaded = loadProfile();
    expect(loaded.lang).toBe('en');
    expect(loaded.hudScale).toBe(1.2);
    expect(loaded.seenPrologues).toEqual(['goiania']);
  });

  test('corrupt JSON in storage → fresh profile instead of a crash', () => {
    vi.stubGlobal('localStorage', memoryStorage({ [STORAGE_KEY]: '{not json' }));
    vi.stubGlobal('window', {});
    expect(loadProfile().selectedMap).toBe('goiania');
  });

  test('throwing localStorage → fresh profile', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('SecurityError');
      },
    });
    vi.stubGlobal('window', {});
    expect(loadProfile().lang).toBe('pt');
  });
});
