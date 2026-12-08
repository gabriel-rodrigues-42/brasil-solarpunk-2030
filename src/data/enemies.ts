import type { LocalizedText } from '../i18n/translations';

export type EnemyKind = 'lobbyist' | 'mercenary' | 'disinfo_bot' | 'boss_baron';

export interface EnemyDef {
  kind: EnemyKind;
  textureKey: string;
  name: LocalizedText;
  baseHp: number;
  baseSpeed: number;
  contactDamage: number;
  xpValue: number;
  scoreValue: number;
  radius: number;
  shoots: boolean;
  shootCooldownMs?: number;
  isBoss?: boolean;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  lobbyist: {
    kind: 'lobbyist',
    textureKey: 'enemy_lobbyist',
    name: { pt: 'Lobista', en: 'Lobbyist' },
    baseHp: 38,
    baseSpeed: 84,
    contactDamage: 10,
    xpValue: 12,
    scoreValue: 25,
    radius: 15,
    shoots: false,
  },
  mercenary: {
    kind: 'mercenary',
    textureKey: 'enemy_mercenary',
    name: { pt: 'Mercenário', en: 'Mercenary' },
    baseHp: 68,
    baseSpeed: 68,
    contactDamage: 15,
    xpValue: 22,
    scoreValue: 55,
    radius: 17,
    shoots: true,
    shootCooldownMs: 2500,
  },
  disinfo_bot: {
    kind: 'disinfo_bot',
    textureKey: 'enemy_bot',
    name: { pt: 'Bot de Fake News', en: 'Disinfo Bot' },
    baseHp: 28,
    baseSpeed: 128,
    contactDamage: 9,
    xpValue: 15,
    scoreValue: 35,
    radius: 13,
    shoots: false,
  },
  boss_baron: {
    kind: 'boss_baron',
    textureKey: 'enemy_boss',
    name: { pt: 'Mega-Lobista & Chefe Mercenário', en: 'Mega-Lobbyist & Mercenary Boss' },
    baseHp: 850,
    baseSpeed: 64,
    contactDamage: 24,
    xpValue: 160,
    scoreValue: 650,
    radius: 34,
    shoots: true,
    shootCooldownMs: 1800,
    isBoss: true,
  },
};
