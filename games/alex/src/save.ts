// Only bank yarn on a verdict. A retry restores the previous room boundary,
// including the first-answer penalty. Never deserialize physics objects.
import { isSkinUnlocked, type SockSkinId } from './skins';
export type Checkpoint = { clues: number; boss: boolean; yarn: number; charge: number; wrong: number };
export type Save = {
  checkpoints: (Checkpoint | null)[];
  assist: boolean;
  stars: number[];
  yarn: number;
  upgrades: number[];
  perks: [boolean, boolean, boolean];
  muted: boolean;
  musicOff: boolean;
  quality: 'auto' | 'high' | 'low';
  best: number;
  rushBest: number;
  dailyDate: string;
  dailyBest: number;
  skin: SockSkinId;
  chapter: number;
  persona: 0 | 1 | 2;
  surfersBest: [number, number, number];
  surfersDist: [number, number, number];
  surfersUpgrades: [number, number, number];
};
const key = 'galera.alex.season1.v1';
function integer(v: unknown, limit: number) {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= limit ? v : 0;
}
export function readSave(raw: string | null): Save {
  let s: Partial<Save> = {};
  try {
    s = JSON.parse(raw || '{}') ?? {};
  } catch {
    /* malformed save */
  }
  const stars = Array.from({ length: 6 }, (_, i) => integer(s.stars?.[i], 3));
  const next = stars.indexOf(0);
  const checkpoints = stars.map((_, i) => {
    const cp = s.checkpoints?.[i];
    if (!cp || (next >= 0 && i > next)) return null;
    const clues = integer(cp.clues, 3);
    if (!clues) return null;
    return {
      clues,
      boss: clues === 3 && cp.boss === true,
      yarn: integer(cp.yarn, clues * 3),
      charge: integer(cp.charge, 100),
      wrong: [0, 1, 2].includes(cp.wrong) ? cp.wrong : -1,
    };
  });
  const rawSkin = integer(s.skin, 4);
  const skin = (isSkinUnlocked(rawSkin, stars) ? rawSkin : 0) as SockSkinId;
  const perks: [boolean, boolean, boolean] = [
    s.perks?.[0] === true,
    s.perks?.[1] === true,
    s.perks?.[2] === true,
  ];
  const dailyDate = typeof s.dailyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dailyDate) ? s.dailyDate : '';
  return {
    stars,
    checkpoints,
    assist: s.assist === true,
    yarn: integer(s.yarn, 99999),
    muted: s.muted === true,
    musicOff: s.musicOff === true,
    quality: s.quality === 'high' || s.quality === 'low' ? s.quality : 'auto',
    best: integer(s.best, 9999),
    rushBest: integer(s.rushBest, 36000),
    dailyDate,
    dailyBest: dailyDate ? integer(s.dailyBest, 36000) : 0,
    skin,
    upgrades: [0, 1, 2].map((i) => integer(s.upgrades?.[i], 2)),
    perks,
    persona: integer(s.persona, 2) as Save['persona'],
    chapter: integer(s.chapter, next < 0 ? 6 : next + 1),
    surfersBest: [
      integer(s.surfersBest?.[0], 9999999),
      integer(s.surfersBest?.[1], 9999999),
      integer(s.surfersBest?.[2], 9999999),
    ],
    surfersDist: [
      integer(s.surfersDist?.[0], 99999),
      integer(s.surfersDist?.[1], 99999),
      integer(s.surfersDist?.[2], 99999),
    ],
    surfersUpgrades: [
      integer(s.surfersUpgrades?.[0], 2),
      integer(s.surfersUpgrades?.[1], 2),
      integer(s.surfersUpgrades?.[2], 2),
    ],
  };
}
export function load() {
  try {
    return readSave(localStorage.getItem(key));
  } catch {
    return readSave(null);
  }
}
export function store(data: Save) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
