import type { LocalizedText } from '../i18n/translations';

export type EnemyKind = 'lobbyist' | 'mercenary' | 'disinfo_bot' | 'influencer' | 'enforcer' | 'boss_baron' | 'camp';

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
  influencer: {
    // Phase 2+: keeps its distance and pulses a shield (−40% damage taken) onto nearby enemies.
    kind: 'influencer',
    textureKey: 'enemy_influencer',
    name: { pt: 'Influencer Pago', en: 'Paid Influencer' },
    baseHp: 54,
    baseSpeed: 74,
    contactDamage: 8,
    xpValue: 26,
    scoreValue: 70,
    radius: 15,
    shoots: false,
  },
  enforcer: {
    // Phase 3+: riot shield blocks ~75% of frontal projectile damage. AOE/trail/bombs hit in full.
    kind: 'enforcer',
    textureKey: 'enemy_enforcer',
    name: { pt: 'Tropa de Choque', en: 'Riot Enforcer' },
    baseHp: 120,
    baseSpeed: 60,
    contactDamage: 18,
    xpValue: 30,
    scoreValue: 80,
    radius: 19,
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
  camp: {
    // Map 3: an illegal mining camp. A stationary structure: weapons wear it down; it never moves or touches.
    kind: 'camp',
    textureKey: 'fire_camp',
    name: { pt: 'Garimpo Ilegal', en: 'Illegal Mining Camp' },
    baseHp: 1500,
    baseSpeed: 0,
    contactDamage: 0,
    xpValue: 60,
    scoreValue: 400,
    radius: 58,
    shoots: false,
  },
};
