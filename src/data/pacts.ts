import type { LocalizedText } from '../i18n/translations';

/**
 * Hard-mode combinable difficulty pacts ("Mandato Difícil", v6.4).
 * Unlocked per map once that map is cleared. Each active pact adds +25% to score & gratitude
 * (additive: 1 = +25%, 2 = +50%, 3 = +75%). Clearing with 1/2/3 pacts awards ★/★★/★★★.
 */
export type PactId = 'fast_enemies' | 'tough_bosses' | 'no_revive_hazards';

export interface PactDef {
  id: PactId;
  icon: string;
  shortLabel: LocalizedText;
  name: LocalizedText;
  description: LocalizedText;
}

export const PACTS: readonly PactDef[] = [
  {
    id: 'fast_enemies',
    icon: '💨',
    shortLabel: { pt: 'Inim. +25% vel.', en: 'Foes +25% spd' },
    name: { pt: 'Lobby Acelerado', en: 'Accelerated Lobby' },
    description: { pt: 'Inimigos se movem 25% mais rápido.', en: 'Enemies move 25% faster.' },
  },
  {
    id: 'tough_bosses',
    icon: '💀',
    shortLabel: { pt: 'Chefes +50% HP', en: 'Bosses +50% HP' },
    name: { pt: 'Chefes Blindados', en: 'Armoured Bosses' },
    description: { pt: 'Chefes têm +50% de vida máxima.', en: 'Bosses have +50% max HP.' },
  },
  {
    id: 'no_revive_hazards',
    icon: '⚠️',
    shortLabel: { pt: 'Sem rev. • +25% risco', en: 'No rev. • +25% hazard' },
    name: { pt: 'Sem Reviver & Risco +25%', en: 'No Revive & Hazards +25%' },
    description: {
      pt: 'Desativa o reviver grátis e acelera maré, fogo e viradas em +25%.',
      en: 'Disables free revive and speeds up tide, wildfire, and vote flips by +25%.',
    },
  },
];

export const PACTS_BY_ID: Record<PactId, PactDef> = Object.fromEntries(
  PACTS.map((p) => [p.id, p]),
) as Record<PactId, PactDef>;

export const isPactId = (id: unknown): id is PactId => typeof id === 'string' && id in PACTS_BY_ID;

export function sanitizePacts(raw: unknown): PactId[] {
  if (!Array.isArray(raw)) return [];
  const out: PactId[] = [];
  for (const item of raw) {
    if (isPactId(item) && !out.includes(item)) out.push(item);
  }
  return out;
}

/** Additive reward multiplier: +25% per active pact (0→1.0, 1→1.25, 2→1.5, 3→1.75). */
export function pactRewardMult(pacts: readonly PactId[]): number {
  return 1 + pacts.length * 0.25;
}

export function pactBonusPct(pacts: readonly PactId[]): number {
  return pacts.length * 25;
}

export function crownsText(crowns: number): string {
  const n = Math.max(0, Math.min(3, Math.floor(crowns)));
  return n > 0 ? '★'.repeat(n) : '';
}
