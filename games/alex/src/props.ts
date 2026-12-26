import type { Point } from './engine';

export type PropVisual =
  | 'brick'
  | 'crate'
  | 'fileStack'
  | 'stampBox'
  | 'sandbag'
  | 'cooler'
  | 'tripod'
  | 'merchBox'
  | 'pallet'
  | 'coffeeCrate'
  | 'pillar'
  | 'dossierBox';

export type ArenaProp = Point & {
  id: number;
  kind: PropVisual;
  radius: number;
  breakable: boolean;
  hp: number;
  maxHp: number;
  hurt: number;
  drop: 'coin' | 'heart';
};

type PropBlueprint = {
  x: number;
  z: number;
  kind: PropVisual;
  radius: number;
  breakable: boolean;
  drop?: 'coin' | 'heart';
};

// Kept clear of player spawn (0, 4), boss spawn (0, -3), and stations (±5, -3 / -2 / 2)
const CHAPTER_LAYOUTS: Record<number, PropBlueprint[]> = {
  1: [
    { x: -2.8, z: 0.4, kind: 'brick', radius: 0.92, breakable: false },
    { x: 2.8, z: -0.6, kind: 'brick', radius: 0.92, breakable: false },
    { x: -3.2, z: 3.1, kind: 'crate', radius: 0.72, breakable: true, drop: 'heart' },
    { x: 3.4, z: 2.9, kind: 'crate', radius: 0.72, breakable: true, drop: 'coin' },
  ],
  2: [
    { x: -2.6, z: -0.4, kind: 'fileStack', radius: 0.88, breakable: false },
    { x: 2.6, z: 0.5, kind: 'fileStack', radius: 0.88, breakable: false },
    { x: 0, z: 0.8, kind: 'stampBox', radius: 0.72, breakable: true, drop: 'heart' },
    { x: -3.4, z: 3.2, kind: 'stampBox', radius: 0.72, breakable: true, drop: 'coin' },
  ],
  3: [
    { x: -3.1, z: 0.2, kind: 'sandbag', radius: 0.95, breakable: false },
    { x: 3.1, z: 0.2, kind: 'sandbag', radius: 0.95, breakable: false },
    { x: -2.6, z: -2.9, kind: 'cooler', radius: 0.7, breakable: true, drop: 'heart' },
    { x: 2.9, z: 3.2, kind: 'cooler', radius: 0.7, breakable: true, drop: 'coin' },
  ],
  4: [
    { x: -2.7, z: 0.8, kind: 'tripod', radius: 0.82, breakable: false },
    { x: 2.7, z: -0.8, kind: 'tripod', radius: 0.82, breakable: false },
    { x: 3.3, z: 2.6, kind: 'merchBox', radius: 0.72, breakable: true, drop: 'heart' },
    { x: -3.1, z: -2.7, kind: 'merchBox', radius: 0.72, breakable: true, drop: 'coin' },
  ],
  5: [
    { x: -3.2, z: -0.3, kind: 'pallet', radius: 0.92, breakable: false },
    { x: 3.2, z: -0.3, kind: 'pallet', radius: 0.92, breakable: false },
    { x: 0, z: 1.1, kind: 'coffeeCrate', radius: 0.72, breakable: true, drop: 'heart' },
    { x: -3.3, z: 3.1, kind: 'coffeeCrate', radius: 0.72, breakable: true, drop: 'coin' },
  ],
  6: [
    { x: -3.0, z: 1.4, kind: 'pillar', radius: 0.86, breakable: false },
    { x: 3.0, z: 1.4, kind: 'pillar', radius: 0.86, breakable: false },
    { x: -2.8, z: -2.5, kind: 'dossierBox', radius: 0.72, breakable: true, drop: 'heart' },
    { x: 2.8, z: -2.5, kind: 'dossierBox', radius: 0.72, breakable: true, drop: 'coin' },
  ],
};

export function createChapterProps(chapter: number, stage: number, noHearts = false): ArenaProp[] {
  const list = CHAPTER_LAYOUTS[chapter];
  if (!list) return [];
  const flipX = stage % 2 === 0 ? -1 : 1;
  return list.map((b, i) => ({
    id: chapter * 100 + stage * 10 + i,
    x: b.x * flipX,
    z: b.z,
    kind: b.kind,
    radius: b.radius,
    breakable: b.breakable,
    hp: b.breakable ? 2 : 6,
    maxHp: b.breakable ? 2 : 6,
    hurt: 0,
    drop: noHearts ? 'coin' : (b.drop ?? 'coin'),
  }));
}
