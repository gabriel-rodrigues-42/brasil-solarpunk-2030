// Only bank yarn on a verdict. A retry restores the previous room boundary,
// including the first-answer penalty. Never deserialize physics objects.
import { isSkinUnlocked, type SockSkinId } from './skins';
export type Checkpoint = { clues:number; boss:boolean; yarn:number; charge:number; wrong:number }
export type Save = {
  checkpoints:(Checkpoint|null)[];
  assist:boolean;
  stars: number[];
  yarn: number;
  upgrades: number[];
  muted: boolean;
  musicOff: boolean;
  best: number;
  rushBest: number;
  skin: SockSkinId;
  chapter: number;
  persona: 0 | 1 | 2;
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
  const checkpoints=stars.map((_,i)=>{
    const cp=s.checkpoints?.[i]
    if(!cp || (next>=0 && i>next))return null
    const clues=integer(cp.clues,3)
    if(!clues)return null
    return {clues,boss:clues===3 && cp.boss===true,yarn:integer(cp.yarn,clues*3),charge:integer(cp.charge,100),wrong:[0,1,2].includes(cp.wrong)?cp.wrong:-1}
  })
  const rawSkin = integer(s.skin, 4);
  const skin = (isSkinUnlocked(rawSkin, stars) ? rawSkin : 0) as SockSkinId;
  return {
    stars,checkpoints,assist:s.assist===true,
    yarn: integer(s.yarn, 99999),
    muted: s.muted === true,
    musicOff: s.musicOff === true,
    best: integer(s.best, 9999),
    rushBest: integer(s.rushBest, 36000),
    skin,
    upgrades: [0, 1, 2].map((i) => integer(s.upgrades?.[i], 2)),
    persona: integer(s.persona, 2) as Save['persona'],
    chapter: integer(s.chapter, next < 0 ? 6 : next + 1),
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
