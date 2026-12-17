import { describe, expect, test } from 'vitest';
import { ALL_ALLIES } from '../src/data/allies';
import { COSMETICS } from '../src/data/cosmetics';
import { DAILY_TWISTS } from '../src/data/dailyChallenge';
import { EXPEDITION_BLESSINGS } from '../src/data/expeditionBlessings';
import { GEAR_BY_ID, GEAR_CATALOG, GEAR_SLOTS } from '../src/data/gear';
import { LAWS } from '../src/data/laws';
import { MAP_IDS, VALID_MAP_ID_SET } from '../src/data/mapIds';
import { MAPS, getMap } from '../src/data/maps';
import { MEDALS } from '../src/data/medals';
import { META_UPGRADES } from '../src/data/metaUpgrades';
import { PACTS } from '../src/data/pacts';
import { PASSIVES } from '../src/data/passives';
import { PROLOGUES, getPrologue } from '../src/data/prologues';
import { RELICS } from '../src/data/relics';
import { STARTER_WEAPONS } from '../src/data/rewards';
import { WEAPONS } from '../src/data/weapons';
import { SONGS } from '../src/services/music/songs';
import { VALID_COSMETICS } from '../worker/validation';

const duplicates = (ids: readonly string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

describe('catalog ids are unique', () => {
  test.each([
    ['maps', Object.values(MAPS).map((m) => m.id)],
    ['gear', GEAR_CATALOG.map((g) => g.id)],
    ['cosmetics', COSMETICS.map((c) => c.id)],
    ['weapons', WEAPONS.map((w) => w.id)],
    ['starter weapons', STARTER_WEAPONS.map((w) => w.id)],
    ['passives', PASSIVES.map((p) => p.id)],
    ['laws', LAWS.map((l) => l.id)],
    ['relics', RELICS.map((r) => r.id)],
    ['pacts', PACTS.map((p) => p.id)],
    ['allies', ALL_ALLIES.map((a) => a.id)],
    ['medals', MEDALS.map((m) => m.id)],
    ['meta upgrades', META_UPGRADES.map((m) => m.id)],
    ['expedition blessings', EXPEDITION_BLESSINGS.map((b) => b.id)],
    ['daily twists', DAILY_TWISTS.map((t) => t.id)],
  ] as const)('%s', (_name, ids) => {
    expect(ids.length).toBeGreaterThan(0);
    expect(duplicates(ids)).toEqual([]);
  });
});

describe('maps', () => {
  test('MAPS is keyed by exactly the canonical MAP_IDS, each entry carrying its own id', () => {
    expect(Object.keys(MAPS).sort()).toEqual([...MAP_IDS].sort());
    for (const id of MAP_IDS) expect(MAPS[id].id).toBe(id);
  });

  test('every map has a soundtrack', () => {
    for (const id of MAP_IDS) expect(SONGS[MAPS[id].music], `${id} → ${MAPS[id].music}`).toBeDefined();
  });

  test('getMap / VALID_MAP_ID_SET do not accept Object.prototype keys', () => {
    for (const key of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(VALID_MAP_ID_SET.has(key)).toBe(false);
      expect(getMap(key).id).toBe('goiania');
    }
    expect(getMap(undefined).id).toBe('goiania');
    expect(getMap('river').id).toBe('river');
  });
});

describe('story prologues (Act I → Act II comic)', () => {
  test('every map has a prologue keyed by its own id', () => {
    expect(Object.keys(PROLOGUES).sort()).toEqual([...MAP_IDS].sort());
    for (const id of MAP_IDS) expect(getPrologue(id).mapId).toBe(id);
  });

  test.each(MAP_IDS)('%s: three panels (triumph → threat → call), bilingual text', (id) => {
    const p = getPrologue(id);
    expect(p.title.pt.trim()).not.toBe('');
    expect(p.title.en.trim()).not.toBe('');
    expect(p.panels.map((panel) => panel.mood)).toEqual(['triumph', 'threat', 'call']);
    for (const panel of p.panels) {
      expect(panel.caption.pt.trim()).not.toBe('');
      expect(panel.caption.en.trim()).not.toBe('');
      if (panel.speech) {
        expect(panel.speech.pt.trim()).not.toBe('');
        expect(panel.speech.en.trim()).not.toBe('');
      }
      expect(panel.focus).toMatch(/^\d{1,3}% \d{1,3}%$/);
    }
  });
});

describe('gear', () => {
  test('lookup table matches the catalog', () => {
    expect(Object.keys(GEAR_BY_ID)).toHaveLength(GEAR_CATALOG.length);
  });

  test('every item has a known slot and a valid origin', () => {
    for (const g of GEAR_CATALOG) {
      expect(GEAR_SLOTS, g.id).toContain(g.slot);
      expect(g.mapOrigin === 'starter' || VALID_MAP_ID_SET.has(g.mapOrigin), g.id).toBe(true);
    }
  });

  test('the starter gauntlet exists and is a tool', () => {
    expect(GEAR_BY_ID.tool_manopla_base?.slot).toBe('tool');
  });
});

test('Worker cosmetic whitelist matches the game catalog', () => {
  expect([...VALID_COSMETICS].sort()).toEqual(COSMETICS.map((c) => c.id).sort());
});
