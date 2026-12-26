export type DailyModId = 'whip' | 'reflect' | 'turbo' | 'glass';

export interface DailyChallenge {
  dateKey: string; // YYYY-MM-DD (UTC)
  code: string; // Short Brazilian display code e.g. 26DEZ
  bosses: [number, number, number];
  modId: DailyModId;
  modTitle: string;
  modDesc: string;
}

const MONTHS_PT = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

const DAILY_MODS: readonly { id: DailyModId; title: string; desc: string }[] = [
  {
    id: 'whip',
    title: 'Chicote Supremo',
    desc: 'Cool ganha Chicote turbinado mais rápido e impacto na parede dobrado!',
  },
  {
    id: 'reflect',
    title: 'Espelho da Verdade',
    desc: 'Wise tem janela de reflexão super longa para devolver rajadas inteiras!',
  },
  {
    id: 'turbo',
    title: 'Escala 6×1 Turbo',
    desc: 'Ritmo 18% mais rápido — reflexo afiado vale medalha de Ouro!',
  },
  {
    id: 'glass',
    title: 'Meia Rasgada',
    desc: 'Só 4 ♥ de vida máxima, mas o poder carrega 50% mais depressa!',
  },
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyChallenge(date: Date = new Date()): DailyChallenge {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const d = date.getUTCDate();
  const dateKey = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const code = `${String(d).padStart(2, '0')}${MONTHS_PT[m]}`;

  let seed = hashSeed('galera-alex-daily-' + dateKey);
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Deterministic Fisher-Yates shuffle of chapters 1..6, take first 3
  const pool = [1, 2, 3, 4, 5, 6];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const mod = DAILY_MODS[Math.floor(nextRand() * DAILY_MODS.length)];

  return {
    dateKey,
    code,
    bosses: [pool[0], pool[1], pool[2]],
    modId: mod.id,
    modTitle: mod.title,
    modDesc: mod.desc,
  };
}

export function dailyMedal(secs: number): { label: string; stars: number } {
  if (secs <= 55) return { label: 'Ouro', stars: 3 };
  if (secs <= 80) return { label: 'Prata', stars: 2 };
  return { label: 'Bronze', stars: 1 };
}
