import { beforeAll, describe, expect, it } from 'vitest';
import R from '@dimforge/rapier3d-compat';
import { Game, arcadeMedal, formatRushTime, rushMedal } from './engine';
import { readSave } from './save';
import { SOCK_SKINS, isSkinUnlocked, totalStars } from './skins';

beforeAll(async () => {
  await R.init();
});

describe('Sprint 3: Skins, Boss Rush & helpers', () => {
  it('enforces star thresholds for 3D sock skins and sanitizes tampered saves', () => {
    expect(SOCK_SKINS).toHaveLength(5);
    expect(totalStars([3, 3, 0, 0, 0, 0])).toBe(6);
    expect(isSkinUnlocked(0, [0, 0, 0, 0, 0, 0])).toBe(true);
    expect(isSkinUnlocked(1, [2, 0, 0, 0, 0, 0])).toBe(false);
    expect(isSkinUnlocked(1, [3, 0, 0, 0, 0, 0])).toBe(true);
    expect(isSkinUnlocked(2, [3, 3, 0, 0, 0, 0])).toBe(true);
    expect(isSkinUnlocked(3, [3, 3, 3, 3, 0, 0])).toBe(true);
    expect(isSkinUnlocked(4, [3, 3, 3, 3, 3, 2])).toBe(false);
    expect(isSkinUnlocked(4, [3, 3, 3, 3, 3, 3])).toBe(true);

    // Tampered save requesting locked skin 4 with only 3 stars resets to skin 0
    const sanitized = readSave(JSON.stringify({ stars: [3, 0, 0, 0, 0, 0], skin: 4, rushBest: 985 }));
    expect(sanitized.skin).toBe(0);
    expect(sanitized.rushBest).toBe(985);

    // Valid unlocked skin is preserved
    const valid = readSave(JSON.stringify({ stars: [3, 3, 0, 0, 0, 0], skin: 2 }));
    expect(valid.skin).toBe(2);

    const g = new Game();
    g.save.stars = [3, 0, 0, 0, 0, 0];
    expect(g.equipSkin(4)).toBe(false);
    expect(g.save.skin).toBe(0);
    expect(g.equipSkin(1)).toBe(true);
    expect(g.save.skin).toBe(1);
  });

  it('formats Boss Rush stopwatch and awards time/arcade medals accurately', () => {
    expect(formatRushTime(0)).toBe('00:00.0');
    expect(formatRushTime(65.49)).toBe('01:05.4');
    expect(formatRushTime(125.9)).toBe('02:05.9');

    expect(rushMedal(95)).toEqual({ label: 'Ouro', stars: 3 });
    expect(rushMedal(130)).toEqual({ label: 'Prata', stars: 2 });
    expect(rushMedal(180)).toEqual({ label: 'Bronze', stars: 1 });

    expect(arcadeMedal(5)).toBe('');
    expect(arcadeMedal(12)).toBe('Bronze');
    expect(arcadeMedal(22)).toBe('Prata');
    expect(arcadeMedal(34)).toBe('Ouro');
  });

  it('plays through Boss Rush 1->6, heals between bosses, records rushBest, and leaves campaign untouched', () => {
    const g = new Game();
    g.save.stars = [0, 0, 0, 0, 0, 0];
    g.save.checkpoints = [null, null, null, null, null, null];
    g.save.rushBest = 0;

    g.enterBossRush();
    expect(g.bossRush).toBe(true);
    expect(g.panel).toBe('play');
    expect(g.rushIndex).toBe(1);
    expect(g.chapter).toBe(1);
    expect(g.boss).toBeTruthy();

    for (let idx = 1; idx <= 6; idx++) {
      expect(g.rushIndex).toBe(idx);
      expect(g.chapter).toBe(idx);
      const boss = g.boss;
      expect(boss).toBeTruthy();
      g.hp = 2; // simulate damage taken during fight
      g.tick(0.05, 0, 0); // advances rushTime
      g.rushTime += 15; // ~15s per boss => ~90s total (Ouro)
      g.damage(boss!, boss!.hp + 10, 0, 'ult');

      if (idx < 6) {
        expect(g.rushIndex).toBe(idx + 1);
        expect(g.chapter).toBe(idx + 1);
        expect(g.boss).toBeTruthy();
        expect(g.hp).toBeGreaterThan(2); // healed between bosses
      } else {
        expect(g.panel).toBe('rushWin');
        expect(g.rushNewRecord).toBe(true);
        expect(g.save.rushBest).toBeGreaterThan(0);
        expect(rushMedal(g.rushTime).label).toBe('Ouro');
      }
    }

    // Campaign progression remains untouched
    expect(g.save.stars).toEqual([0, 0, 0, 0, 0, 0]);
    expect(g.save.checkpoints.every((c) => c === null)).toBe(true);
  });
});
