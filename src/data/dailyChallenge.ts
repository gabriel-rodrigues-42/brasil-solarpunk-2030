import type { LocalizedText } from '../i18n/translations';
import type { MapId } from './maps';
import type { StarterWeaponId } from './rewards';
import type { WeaponId } from './weapons';

/**
 * Daily Challenge ("Desafio do Dia") — deterministic from America/Sao_Paulo (UTC-3) calendar day.
 * Pure module with zero DOM/Vite/Phaser runtime dependencies so the Cloudflare Worker can import it
 * directly to validate daily submissions against the day's expected map & rules.
 */

export const DAILY_TIMEZONE = 'America/Sao_Paulo';
export const DAILY_DURATION_SEC = 300; // 5:00 run
export const DAILY_DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Generous anti-cheat cap for a 5-minute daily run (no pacts, baseline meta).
 * Measured Map 1 baseline bot hits 64,248 pts at 3:00 (~115k–145k extrapolated to 5:00 with
 * final boss + 100% bonus). A skilled human holding ×2.0 combo with civic_windfall/early_bosses
 * could reach ~170k–200k; 250k gives ~2× bot headroom while blocking spoofed scores.
 */
export const MAX_DAILY_SCORE = 250_000;

export const DAILY_MAP_IDS: readonly MapId[] = [
  'goiania',
  'river',
  'fire',
  'congress',
  'caatinga',
  'pantanal',
  'atlantica',
  'araucaria',
];
export const DAILY_STARTER_IDS: readonly StarterWeaponId[] = [
  'solar_pulse',
  'transparency_beam',
  'dumont_blades',
  'ciclovia_solar',
  'catavento_cerrado',
  'rede_mangue',
  'escudo_prisma',
  'coro_popular',
];

/** Energy / beam-type weapon pool for the `beam_only` twist. */
export const BEAM_ONLY_WEAPONS: readonly WeaponId[] = [
  'solar_pulse',
  'transparency_beam',
  'photovoltaic_cannon',
  'civic_nova',
  'escudo_prisma',
  'arco_hidrossolar',
];

export type DailyTwistId =
  | 'double_events'
  | 'beam_only'
  | 'fast_tide'
  | 'fast_enemies'
  | 'civic_windfall'
  | 'no_heal'
  | 'early_bosses'
  | 'glass_cannon';

export interface DailyTwistDef {
  id: DailyTwistId;
  icon: string;
  name: LocalizedText;
  shortLabel: LocalizedText;
  description: LocalizedText;
  /** Restrict twist to specific map(s) if set. */
  onlyMaps?: readonly MapId[];
  /** Restrict twist to compatible starter weapon(s) if set. */
  onlyStarters?: readonly StarterWeaponId[];
  /** Twists that should not be paired together on the same day. */
  incompatibleWith?: readonly DailyTwistId[];
}

export const DAILY_TWISTS: readonly DailyTwistDef[] = [
  {
    id: 'double_events',
    icon: '🎪',
    name: { pt: 'Agenda Lotada', en: 'Packed Schedule' },
    shortLabel: { pt: 'Eventos 2×', en: '2× Events' },
    description: {
      pt: 'Eventos de meio de partida aparecem em dobro (até 4 por corrida).',
      en: 'Mid-run pop-up events appear twice as often (up to 4 per run).',
    },
  },
  {
    id: 'beam_only',
    icon: '🔦',
    name: { pt: 'Arsenal de Luz', en: 'Light & Beam Arsenal' },
    shortLabel: { pt: 'Só energia', en: 'Beams only' },
    description: {
      pt: 'Ofertas de armas oferecem apenas raios e pulsos de energia.',
      en: 'Weapon level-ups only offer beam, bolt, and pulse energy weapons.',
    },
    onlyStarters: ['solar_pulse', 'transparency_beam', 'escudo_prisma'],
  },
  {
    id: 'fast_tide',
    icon: '🌊',
    name: { pt: 'Maré Relâmpago', en: 'Flash Tide' },
    shortLabel: { pt: 'Maré 2×', en: '2× Tide' },
    description: {
      pt: 'A maré de Maré Alta sobe e cicla 2× mais rápido.',
      en: 'The flood tide in Maré Alta cycles twice as fast.',
    },
    onlyMaps: ['river', 'pantanal'],
  },
  {
    id: 'fast_enemies',
    icon: '💨',
    name: { pt: 'Lobby Acelerado', en: 'Swift Lobby' },
    shortLabel: { pt: 'Inim. +20% vel.', en: 'Foes +20% spd' },
    description: {
      pt: 'Todos os inimigos e chefes se movem 20% mais rápido.',
      en: 'All enemies and bosses move 20% faster.',
    },
  },
  {
    id: 'civic_windfall',
    icon: '📜',
    name: { pt: 'Caixa Cívico Cheio', en: 'Civic Windfall' },
    shortLabel: { pt: 'Início +130 ✦', en: 'Start +130 ✦' },
    description: {
      pt: 'Comece a corrida com 130 ✦ de Gratidão (suficiente para 3 leis logo cedo).',
      en: 'Start the run with 130 ✦ Gratitude (enough for 3 early laws).',
    },
  },
  {
    id: 'no_heal',
    icon: '🚫',
    name: { pt: 'Sem Cura na Loja', en: 'No Heal Skill' },
    shortLabel: { pt: 'Sem cura (1)', en: 'No Heal (1)' },
    description: {
      pt: 'O botão de Cura (1) fica desativado — sobreviva consertando problemas!',
      en: 'The Heal skill (1) is disabled — sustain yourself by fixing civic problems!',
    },
    incompatibleWith: ['glass_cannon'],
  },
  {
    id: 'early_bosses',
    icon: '👑',
    name: { pt: 'Chefes Antecipados', en: 'Early Bosses' },
    shortLabel: { pt: 'Chefes cedo', en: 'Early bosses' },
    description: {
      pt: 'Chefes chegam 35% mais cedo e com intervalos menores.',
      en: 'Bosses arrive 35% earlier with shorter gaps between them.',
    },
  },
  {
    id: 'glass_cannon',
    icon: '⚡',
    name: { pt: 'Ritmo Frenético', en: 'Turbo Tempo' },
    shortLabel: { pt: '+25% dano • −25% HP', en: '+25% dmg • −25% HP' },
    description: {
      pt: '+25% de dano e +15% de cadência, mas comece com −25% de Vida Máxima.',
      en: '+25% weapon damage and +15% fire rate, but start with −25% Max HP.',
    },
    incompatibleWith: ['no_heal'],
  },
];

export const DAILY_TWISTS_BY_ID: Record<DailyTwistId, DailyTwistDef> = Object.fromEntries(
  DAILY_TWISTS.map((t) => [t.id, t]),
) as Record<DailyTwistId, DailyTwistDef>;

export interface DailyChallengeDef {
  dayKey: string;
  seed: number;
  mapId: MapId;
  startingWeapon: StarterWeaponId;
  twists: DailyTwistId[];
  durationSec: number;
}

function hashStr32(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface SaoPauloParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dayKey: string;
}

/** Calendar date & clock in America/Sao_Paulo (UTC-3). */
export function getSaoPauloParts(now: Date = new Date()): SaoPauloParts {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: DAILY_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const rec: Record<string, string> = {};
    for (const p of parts) rec[p.type] = p.value;
    const year = Number(rec.year);
    const month = Number(rec.month);
    const day = Number(rec.day);
    const hour = Number(rec.hour) % 24;
    const minute = Number(rec.minute);
    const second = Number(rec.second);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      const y = String(year).padStart(4, '0');
      const m = String(month).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      return { year, month, day, hour, minute, second, dayKey: `${y}-${m}-${d}` };
    }
  } catch {
    // Fallback to fixed UTC-3 offset if Intl timeZone is unavailable
  }
  const sp = new Date(now.getTime() - 3 * 3600_000);
  const year = sp.getUTCFullYear();
  const month = sp.getUTCMonth() + 1;
  const day = sp.getUTCDate();
  const hour = sp.getUTCHours();
  const minute = sp.getUTCMinutes();
  const second = sp.getUTCSeconds();
  const dayKey = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, hour, minute, second, dayKey };
}

/** Today's YYYY-MM-DD key in America/Sao_Paulo (UTC-3). */
export function getDailyDayKey(now: Date = new Date()): string {
  return getSaoPauloParts(now).dayKey;
}

/** Previous calendar day YYYY-MM-DD relative to a dayKey (or today in America/Sao_Paulo). */
export function getPreviousDayKey(dayKey?: string): string {
  const base = dayKey && DAILY_DAY_RE.test(dayKey) ? dayKey : getDailyDayKey();
  const [y, m, d] = base.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  return prev.toISOString().slice(0, 10);
}

/** Seconds until the next daily rollover at 00:00 America/Sao_Paulo. */
export function getSecondsUntilNextDaily(now: Date = new Date()): number {
  const { hour, minute, second } = getSaoPauloParts(now);
  const elapsed = hour * 3600 + minute * 60 + second;
  return Math.max(1, 86_400 - elapsed);
}

export function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatDayLabel(dayKey: string, lang: 'pt' | 'en'): string {
  if (!DAILY_DAY_RE.test(dayKey)) return dayKey;
  const [y, m, d] = dayKey.split('-');
  return lang === 'pt' ? `${d}/${m}/${y}` : `${y}-${m}-${d}`;
}

/**
 * Deterministically derives the Daily Challenge for a given YYYY-MM-DD dayKey.
 * Everyone playing on the same São Paulo day gets the exact same map, starter, twists, and seed.
 */
export function getDailyChallengeForDay(dayKey: string): DailyChallengeDef {
  const seed = hashStr32(`solarpunk-daily-v1:${dayKey}`);
  const rng = mulberry32(seed);

  // Use day number modulo + hash mixing so maps rotate well across consecutive days
  const [y, m, d] = DAILY_DAY_RE.test(dayKey) ? dayKey.split('-').map(Number) : [2026, 12, 9];
  const dayNum = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const mapIdx = ((dayNum % DAILY_MAP_IDS.length) + DAILY_MAP_IDS.length) % DAILY_MAP_IDS.length;
  const mapId = DAILY_MAP_IDS[mapIdx];

  const startingWeapon = DAILY_STARTER_IDS[Math.floor(rng() * DAILY_STARTER_IDS.length)];

  // Eligible twists for this map & starter
  const eligible = DAILY_TWISTS.filter((tw) => {
    if (tw.onlyMaps && !tw.onlyMaps.includes(mapId)) return false;
    if (tw.onlyStarters && !tw.onlyStarters.includes(startingWeapon)) return false;
    return true;
  });

  // Pick 1 or 2 twists deterministically (~65% chance of 2 twists, 35% of 1 twist)
  const twistCount = rng() < 0.65 ? 2 : 1;
  const chosen: DailyTwistId[] = [];
  const pool = [...eligible];

  while (chosen.length < twistCount && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    const pick = pool.splice(idx, 1)[0];
    const conflicts = chosen.some(
      (prev) =>
        pick.incompatibleWith?.includes(prev) || DAILY_TWISTS_BY_ID[prev].incompatibleWith?.includes(pick.id),
    );
    if (!conflicts) chosen.push(pick.id);
  }

  return {
    dayKey,
    seed,
    mapId,
    startingWeapon,
    twists: chosen,
    durationSec: DAILY_DURATION_SEC,
  };
}

export function getTodayDailyChallenge(now: Date = new Date()): DailyChallengeDef {
  return getDailyChallengeForDay(getDailyDayKey(now));
}
