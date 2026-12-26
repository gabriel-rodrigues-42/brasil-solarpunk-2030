import { beforeAll, describe, expect, it, vi } from 'vitest';
import R from '@dimforge/rapier3d-compat';
import { Game, PERK_COST, parseLaunchQuery } from './engine';
import { cases } from './cases';
import { dailyMedal, getDailyChallenge } from './daily';
import { chapterMusicMood } from './audio';
import { readSave } from './save';
import { buildShareText, cardFilename } from './shareCard';
import { SOCK_SKINS } from './skins';

beforeAll(async () => {
  await R.init();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});

describe('Sprint 6: Alma Brasileira, Áudio Rico & Funil YouTube (v1.0)', () => {
  it('provides custom excuses, roasts, chapter music moods, and skin quips', () => {
    for (let ch = 1; ch <= 6; ch++) {
      const c = cases[ch - 1];
      expect(c.excuse.length).toBeGreaterThan(15);
      expect(c.roasts).toHaveLength(3);
      expect(c.roasts[c.correct]).toContain('DESMENTIDO');
      expect(chapterMusicMood(ch, false, false)).toBe(`ch${ch}`);
      expect(chapterMusicMood(ch, true, false)).toBe('boss');
    }
    expect(chapterMusicMood(0, false, false)).toBe('hub');
    expect(SOCK_SKINS.every((s) => s.quip.length > 10)).toBe(true);
  });

  it('parses YouTube deep-links and boots directly into requested cases or modes', () => {
    expect(parseLaunchQuery('?case=4')).toEqual({ kind: 'case', chapter: 4 });
    expect(parseLaunchQuery('?mode=rush')).toEqual({ kind: 'rush' });
    expect(parseLaunchQuery('?mode=daily')).toEqual({ kind: 'daily' });
    expect(parseLaunchQuery('?mode=arcade')).toEqual({ kind: 'arcade' });
    expect(parseLaunchQuery('?case=99')).toBeNull();

    const g = new Game();
    g.save.muted = true;
    expect(g.applyLaunchQuery('?case=3')).toBe(true);
    expect(g.chapter).toBe(3);
    expect(g.panel).toBe('intro');

    expect(g.applyLaunchQuery('?mode=daily')).toBe(true);
    expect(g.dailyMode).toBe(true);
    expect(g.bossRush).toBe(true);
    expect(g.rushQueue).toHaveLength(3);
    g.world.free();
  });

  it('buys and persists persona perks with yarn and applies them in campaign (disabled in Boss Rush)', () => {
    const g = new Game();
    g.save.muted = true;
    g.save.yarn = PERK_COST * 2;
    expect(g.buyPerk(0)).toBe(true);
    expect(g.buyPerk(0)).toBe(false); // already owned
    expect(g.buyPerk(1)).toBe(true);
    expect(g.save.yarn).toBe(0);
    expect(g.buyPerk(2)).toBe(false); // not enough yarn
    expect(g.hasPerk(0)).toBe(true);
    expect(g.hasPerk(1)).toBe(true);

    // Save persistence round-trip
    const reloaded = readSave(JSON.stringify(g.save));
    expect(reloaded.perks).toEqual([true, true, false]);

    // Boss Rush normalizes perks off
    g.enterBossRush();
    expect(g.hasPerk(0)).toBe(false);
    g.world.free();
  });

  it('runs deterministic seeded Daily Challenge (3 bosses) and builds shareable daily PNG metadata', () => {
    const day = new Date(Date.UTC(2026, 11, 26));
    const a = getDailyChallenge(day);
    const b = getDailyChallenge(day);
    expect(a).toEqual(b);
    expect(a.dateKey).toBe('2026-12-26');
    expect(a.code).toBe('26DEZ');
    expect(new Set(a.bosses).size).toBe(3);

    expect(dailyMedal(48)).toEqual({ label: 'Ouro', stars: 3 });
    expect(dailyMedal(72)).toEqual({ label: 'Prata', stars: 2 });
    expect(dailyMedal(95)).toEqual({ label: 'Bronze', stars: 1 });

    expect(cardFilename(-2)).toBe('alex-desafio-diario.png');
    const txt = buildShareText({
      chapter: -2,
      title: 'Desafio Diário #26DEZ',
      stars: 3,
      maxStars: 3,
      quote: 'Bati o recorde!',
      rushMedal: 'Ouro',
      rushTimeText: '00:48.2',
      dailyCode: '26DEZ',
    });
    expect(txt).toContain('#26DEZ');
    expect(txt).toContain('?mode=daily');

    // Play through all 3 daily bosses to rushWin and persist dailyBest
    const g = new Game();
    g.save.muted = true;
    g.enterDailyChallenge(day);
    for (let i = 0; i < 3; i++) {
      expect(g.chapter).toBe(a.bosses[i]);
      g.rushTime += 16;
      const boss = g.boss!;
      g.damage(boss, boss.hp + 10, 0, 'ult');
    }
    expect(g.panel).toBe('rushWin');
    expect(g.rushNewRecord).toBe(true);
    expect(g.save.dailyDate).toBe('2026-12-26');
    expect(g.save.dailyBest).toBeGreaterThan(0);
    g.world.free();
  });
});
