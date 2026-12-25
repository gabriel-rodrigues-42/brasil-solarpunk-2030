import type { LocalizedText } from '../i18n/translations';

export type TalentBranchId = 'blade' | 'transparency' | 'mutirao';

export type ExpeditionTalentId =
  // Branch 1: Lâmina Solar (Offense & Combo)
  | 'blade_combo'
  | 'blade_arc_wave'
  | 'blade_crit_surge'
  | 'blade_alvorada_nova'
  // Branch 2: Transparência (Skills, Chains & Stagger)
  | 'trans_haste'
  | 'trans_lance_chain'
  | 'trans_stagger_execute'
  | 'trans_alvorada_prism'
  // Branch 3: Mutirão (Survival, Mobility & Spoils)
  | 'mut_vitality'
  | 'mut_slam_vortex'
  | 'mut_ole_counter'
  | 'mut_treasure_aura';

export type AllocatedTalentsMap = Partial<Record<ExpeditionTalentId, number>>;

export interface ExpeditionTalentDef {
  id: ExpeditionTalentId;
  branch: TalentBranchId;
  /** Tier row inside branch (0 = starter, 1 = mid, 2 = deep, 3 = capstone). */
  row: 0 | 1 | 2 | 3;
  maxRank: number;
  /** Minimum points already spent in this branch to unlock rank 1. */
  branchPointsReq: number;
  name: LocalizedText;
  desc: LocalizedText;
  accentHex: string;
}

export const TALENT_BRANCHES: readonly {
  id: TalentBranchId;
  name: LocalizedText;
  subtitle: LocalizedText;
  colorClass: string;
  badgeClass: string;
}[] = [
  {
    id: 'blade',
    name: { pt: 'Lâmina Solar', en: 'Solar Blade' },
    subtitle: { pt: 'Combo, Corte & Crítico', en: 'Combo, Cleave & Crit' },
    colorClass: 'border-amber-500 bg-amber-50/90',
    badgeClass: 'bg-amber-400 text-[#0d261e]',
  },
  {
    id: 'transparency',
    name: { pt: 'Transparência', en: 'Transparency' },
    subtitle: { pt: 'Lança, Recarga & Postura', en: 'Lance, Haste & Stagger' },
    colorClass: 'border-sky-500 bg-sky-50/90',
    badgeClass: 'bg-sky-400 text-[#0d261e]',
  },
  {
    id: 'mutirao',
    name: { pt: 'Mutirão', en: 'Mutirão' },
    subtitle: { pt: 'Vida, Olé & Tesouros', en: 'Vitality, Olé & Spoils' },
    colorClass: 'border-emerald-500 bg-emerald-50/90',
    badgeClass: 'bg-emerald-400 text-[#0d261e]',
  },
];

export const EXPEDITION_TALENTS: readonly ExpeditionTalentDef[] = [
  // ── Branch 1: Lâmina Solar ────────────────────────────────────────────────
  {
    id: 'blade_combo',
    branch: 'blade',
    row: 0,
    maxRank: 3,
    branchPointsReq: 0,
    name: { pt: 'Ritmo Solar', en: 'Solar Rhythm' },
    desc: {
      pt: '+12% dano no combo básico e +8% velocidade de golpe por nível.',
      en: '+12% basic combo damage and +8% attack cadence per rank.',
    },
    accentHex: '#f59e0b',
  },
  {
    id: 'blade_arc_wave',
    branch: 'blade',
    row: 1,
    maxRank: 3,
    branchPointsReq: 1,
    name: { pt: 'Onda de Corte', en: 'Cleave Wave' },
    desc: {
      pt: 'Corte Solar lança uma onda dourada (+95 px alcance, +16% dano/nv.) que estilhaça barricadas.',
      en: 'Solar Arc launches a golden wave (+95 px reach, +16% dmg/rank) that shatters barricades.',
    },
    accentHex: '#f59e0b',
  },
  {
    id: 'blade_crit_surge',
    branch: 'blade',
    row: 2,
    maxRank: 3,
    branchPointsReq: 3,
    name: { pt: 'Brilho Crítico', en: 'Solar Precision' },
    desc: {
      pt: '+6% chance de crítico e +12% dano crítico por nível; críticos carregam a Alvorada.',
      en: '+6% crit chance & +12% crit damage per rank; crits charge Alvorada.',
    },
    accentHex: '#f59e0b',
  },
  {
    id: 'blade_alvorada_nova',
    branch: 'blade',
    row: 3,
    maxRank: 1,
    branchPointsReq: 5,
    name: { pt: 'Alvorada Radiante', en: 'Radiant Dawn' },
    desc: {
      pt: 'Alvorada Solar (R) dispara 3 ondas solares e concede +30% ATK e Aceleração por 6 s!',
      en: 'Alvorada Solar (R) fires triple solar waves and grants +30% ATK & Haste for 6 s!',
    },
    accentHex: '#eab308',
  },

  // ── Branch 2: Transparência ───────────────────────────────────────────────
  {
    id: 'trans_haste',
    branch: 'transparency',
    row: 0,
    maxRank: 3,
    branchPointsReq: 0,
    name: { pt: 'Mente Clara', en: 'Clear Focus' },
    desc: {
      pt: '+8% Aceleração de habilidades e +15% Pressão de Postura por nível.',
      en: '+8% Skill Haste and +15% Stagger Pressure per rank.',
    },
    accentHex: '#0ea5e9',
  },
  {
    id: 'trans_lance_chain',
    branch: 'transparency',
    row: 1,
    maxRank: 3,
    branchPointsReq: 1,
    name: { pt: 'Lança em Cadeia', en: 'Chain Lance' },
    desc: {
      pt: 'Lança Clara salta em raio para até 1+nv. inimigos próximos (60% dano + Exposto).',
      en: 'Clear Lance arcs to up to 1+rank nearby foes (60% dmg + Exposed).',
    },
    accentHex: '#0ea5e9',
  },
  {
    id: 'trans_stagger_execute',
    branch: 'transparency',
    row: 2,
    maxRank: 3,
    branchPointsReq: 3,
    name: { pt: 'Quebra-Sigilo', en: 'Guard Shatter' },
    desc: {
      pt: '+15% dano/nv. contra alvos Expostos ou Atordoados; quebrar postura reduz recargas em 30%.',
      en: '+15% dmg/rank vs Exposed or Staggered foes; stagger breaks refund 30% cooldowns.',
    },
    accentHex: '#0ea5e9',
  },
  {
    id: 'trans_alvorada_prism',
    branch: 'transparency',
    row: 3,
    maxRank: 1,
    branchPointsReq: 5,
    name: { pt: 'Prisma do Mutirão', en: 'Prismatic Dawn' },
    desc: {
      pt: 'Alvorada Solar (R) expõe todos os alvos, atordoa Elites e dispara 6 raios teleguiados!',
      en: 'Alvorada Solar (R) exposes all foes, staggers Elites, and fires 6 homing beams!',
    },
    accentHex: '#0284c7',
  },

  // ── Branch 3: Mutirão ─────────────────────────────────────────────────────
  {
    id: 'mut_vitality',
    branch: 'mutirao',
    row: 0,
    maxRank: 3,
    branchPointsReq: 0,
    name: { pt: 'Raízes Fortes', en: 'Deep Roots' },
    desc: {
      pt: '+30 HP máximo, +3 Armadura e +10% cura do Frasco Solar por nível.',
      en: '+30 Max HP, +3 Armor, and +10% Solar Flask healing per rank.',
    },
    accentHex: '#10b981',
  },
  {
    id: 'mut_slam_vortex',
    branch: 'mutirao',
    row: 1,
    maxRank: 3,
    branchPointsReq: 1,
    name: { pt: 'Impacto Magnético', en: 'Vortex Slam' },
    desc: {
      pt: 'Impacto Cívico puxa inimigos para o centro, amplia +24 px/nv. e cura +4% HP extra/nv.',
      en: 'Civic Slam pulls foes inward, widens +24 px/rank, and heals +4% extra HP/rank.',
    },
    accentHex: '#10b981',
  },
  {
    id: 'mut_ole_counter',
    branch: 'mutirao',
    row: 2,
    maxRank: 3,
    branchPointsReq: 3,
    name: { pt: 'Mestre do Olé', en: 'Olé Mastery' },
    desc: {
      pt: 'Esquiva OLÉ! gera +10/+16/+22 carga de Alvorada e libera onda de contra-ataque.',
      en: 'OLÉ! dodges grant +10/+16/+22 Alvorada charge and emit a counter shockwave.',
    },
    accentHex: '#10b981',
  },
  {
    id: 'mut_treasure_aura',
    branch: 'mutirao',
    row: 3,
    maxRank: 1,
    branchPointsReq: 5,
    name: { pt: 'Colheita Dourada', en: 'Golden Harvest' },
    desc: {
      pt: '+35% Fragmentos e XP de baús/nós, +1 carga máxima no Frasco (4/4) e +10% velocidade!',
      en: '+35% Shards & XP from chests/nodes, +1 max Flask charge (4/4), and +10% move speed!',
    },
    accentHex: '#059669',
  },
];

export const EXPEDITION_TALENTS_BY_ID: Record<ExpeditionTalentId, ExpeditionTalentDef> = Object.fromEntries(
  EXPEDITION_TALENTS.map((t) => [t.id, t]),
) as Record<ExpeditionTalentId, ExpeditionTalentDef>;

export function isExpeditionTalentId(id: string): id is ExpeditionTalentId {
  return id in EXPEDITION_TALENTS_BY_ID;
}

/** Total talent points earned by a hero at `heroLevel` (1 point per level-up starting at Lv.2). */
export function totalTalentPointsForLevel(heroLevel: number): number {
  return Math.max(0, Math.floor(heroLevel) - 1);
}

/** Total talent points currently spent across all branches. */
export function countSpentTalentPoints(allocated: AllocatedTalentsMap): number {
  let sum = 0;
  for (const def of EXPEDITION_TALENTS) {
    sum += Math.max(0, Math.min(def.maxRank, Math.floor(allocated[def.id] ?? 0)));
  }
  return sum;
}

export function countBranchPoints(allocated: AllocatedTalentsMap, branch: TalentBranchId): number {
  let sum = 0;
  for (const def of EXPEDITION_TALENTS) {
    if (def.branch !== branch) continue;
    sum += Math.max(0, Math.min(def.maxRank, Math.floor(allocated[def.id] ?? 0)));
  }
  return sum;
}

export function getUnspentTalentPoints(heroLevel: number, allocated: AllocatedTalentsMap): number {
  return Math.max(0, totalTalentPointsForLevel(heroLevel) - countSpentTalentPoints(allocated));
}

export function canAllocateTalent(
  heroLevel: number,
  allocated: AllocatedTalentsMap,
  talentId: ExpeditionTalentId,
): boolean {
  const def = EXPEDITION_TALENTS_BY_ID[talentId];
  if (!def) return false;
  if (getUnspentTalentPoints(heroLevel, allocated) <= 0) return false;
  const cur = Math.max(0, Math.floor(allocated[talentId] ?? 0));
  if (cur >= def.maxRank) return false;
  return countBranchPoints(allocated, def.branch) >= def.branchPointsReq;
}

export function sanitizeAllocatedTalents(raw: unknown, heroLevel: number): AllocatedTalentsMap {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: AllocatedTalentsMap = {};
  const budget = totalTalentPointsForLevel(heroLevel);
  let spent = 0;

  // Validate branch-by-branch in row order so prerequisites are always honored
  for (const branch of TALENT_BRANCHES) {
    const branchDefs = EXPEDITION_TALENTS.filter((t) => t.branch === branch.id).sort((a, b) => a.row - b.row);
    let branchSpent = 0;
    for (const def of branchDefs) {
      const val = obj[def.id];
      if (typeof val !== 'number' || !Number.isFinite(val)) continue;
      const desired = Math.max(0, Math.min(def.maxRank, Math.floor(val)));
      if (desired <= 0) continue;
      if (branchSpent < def.branchPointsReq) continue;
      const grant = Math.min(desired, budget - spent);
      if (grant > 0) {
        out[def.id] = grant;
        branchSpent += grant;
        spent += grant;
      }
    }
  }
  return out;
}

export interface ComputedTalentBonuses {
  maxHpBonus: number;
  armorBonus: number;
  critPctBonus: number;
  critDmgMult: number;
  hastePctBonus: number;
  speedPctBonus: number;
  gatherPctBonus: number;
  staggerMult: number;
  basicDmgMult: number;
  basicSpeedMult: number;
  solarArcWaveRank: number;
  lanceChainRank: number;
  staggerExecuteMult: number;
  staggerCdRefund: number;
  slamVortexRank: number;
  flaskHealMult: number;
  extraFlaskCharges: number;
  oleCounterRank: number;
  critUltCharge: number;
  alvoradaNova: boolean;
  alvoradaPrism: boolean;
  xpBonusPct: number;
}

export function computeTalentBonuses(allocated: AllocatedTalentsMap): ComputedTalentBonuses {
  const r = (id: ExpeditionTalentId) => {
    const def = EXPEDITION_TALENTS_BY_ID[id];
    return Math.max(0, Math.min(def.maxRank, Math.floor(allocated[id] ?? 0)));
  };

  const rCombo = r('blade_combo');
  const rArcWave = r('blade_arc_wave');
  const rCrit = r('blade_crit_surge');
  const rNova = r('blade_alvorada_nova');

  const rHaste = r('trans_haste');
  const rChain = r('trans_lance_chain');
  const rExec = r('trans_stagger_execute');
  const rPrism = r('trans_alvorada_prism');

  const rVit = r('mut_vitality');
  const rVortex = r('mut_slam_vortex');
  const rOle = r('mut_ole_counter');
  const rHarvest = r('mut_treasure_aura');

  return {
    maxHpBonus: rVit * 30,
    armorBonus: rVit * 3,
    critPctBonus: rCrit * 6,
    critDmgMult: 1.65 + rCrit * 0.12,
    hastePctBonus: rHaste * 8,
    speedPctBonus: rHarvest > 0 ? 10 : 0,
    gatherPctBonus: rHarvest > 0 ? 35 : 0,
    staggerMult: 1 + rHaste * 0.15,
    basicDmgMult: 1 + rCombo * 0.12,
    basicSpeedMult: 1 + rCombo * 0.08,
    solarArcWaveRank: rArcWave,
    lanceChainRank: rChain,
    staggerExecuteMult: 1 + rExec * 0.15,
    staggerCdRefund: rExec > 0 ? 0.3 : 0,
    slamVortexRank: rVortex,
    flaskHealMult: 1 + rVit * 0.1,
    extraFlaskCharges: rHarvest > 0 ? 1 : 0,
    oleCounterRank: rOle,
    critUltCharge: rCrit > 0 ? 2 + rCrit : 0,
    alvoradaNova: rNova > 0,
    alvoradaPrism: rPrism > 0,
    xpBonusPct: rHarvest > 0 ? 25 : 0,
  };
}
