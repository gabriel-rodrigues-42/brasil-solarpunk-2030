import type { LocalizedText } from '../i18n/translations';

/**
 * Hard-mode combinable difficulty pacts ("Mandato Difícil", v7.0 — 7 pacts).
 * Unlocked per map once that map is cleared. Each active pact adds +25% to score & gratitude
 * (additive: up to +175% with all 7 pacts!). Clearing with 1–7 pacts awards ★..★★★+.
 */
export type PactId =
  | 'fast_enemies'
  | 'tough_bosses'
  | 'no_revive_hazards'
  // Phase 5 — 4 new Hard Mandate pacts (3 -> 7)
  | 'elite_swarm'
  | 'austerity_budget'
  | 'fragile_mandate'
  | 'rapid_escalation';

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
      pt: 'Desativa o reviver grátis e acelera riscos ambientais em +25%.',
      en: 'Disables free revive and speeds up environmental hazards by +25%.',
    },
  },
  {
    id: 'elite_swarm',
    icon: '🛡️',
    shortLabel: { pt: 'Hordas +30%', en: 'Swarms +30%' },
    name: { pt: 'Cerco do Cartel', en: 'Cartel Siege' },
    description: {
      pt: 'Inimigos surgem 30% mais rápido em ondas mais densas.',
      en: 'Enemies spawn 30% faster in denser waves.',
    },
  },
  {
    id: 'austerity_budget',
    icon: '💸',
    shortLabel: { pt: 'Leis +35% custo', en: 'Laws +35% cost' },
    name: { pt: 'Teto de Austeridade', en: 'Austerity Cap' },
    description: {
      pt: 'Aprovar Leis custa +35% de Gratidão (✦).',
      en: 'Passing Laws costs +35% more Gratitude (✦).',
    },
  },
  {
    id: 'fragile_mandate',
    icon: '💔',
    shortLabel: { pt: '−25% HP máx.', en: '−25% Max HP' },
    name: { pt: 'Mandato de Vidro', en: 'Glass Mandate' },
    description: {
      pt: 'Gabriel começa com −25% de Vida Máxima.',
      en: 'Gabriel starts with −25% Max HP.',
    },
  },
  {
    id: 'rapid_escalation',
    icon: '⏱️',
    shortLabel: { pt: 'Ameaça +25%', en: 'Threat +25%' },
    name: { pt: 'Crise Acelerada', en: 'Rapid Crisis' },
    description: {
      pt: 'A escalada de ameaça do mapa corre 25% mais depressa.',
      en: 'Map threat escalation climbs 25% faster.',
    },
  },
];

export const PACTS_BY_ID: Record<PactId, PactDef> = Object.fromEntries(PACTS.map((p) => [p.id, p])) as Record<
  PactId,
  PactDef
>;

export const isPactId = (id: unknown): id is PactId => typeof id === 'string' && id in PACTS_BY_ID;

export function sanitizePacts(raw: unknown): PactId[] {
  if (!Array.isArray(raw)) return [];
  const out: PactId[] = [];
  for (const item of raw) {
    if (isPactId(item) && !out.includes(item)) out.push(item);
  }
  return out;
}

/** Additive reward multiplier: +25% per active pact (0→1.0, 1→1.25, ..., 7→2.75). */
export function pactRewardMult(pacts: readonly PactId[]): number {
  return 1 + pacts.length * 0.25;
}

export function pactBonusPct(pacts: readonly PactId[]): number {
  return pacts.length * 25;
}

export function crownsText(crowns: number): string {
  const n = Math.max(0, Math.min(7, Math.floor(crowns)));
  if (n <= 0) return '';
  return n <= 3 ? '★'.repeat(n) : `★★★+${n - 3}`;
}
