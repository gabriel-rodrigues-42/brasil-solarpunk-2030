import '@react-three/fiber';

export type ChapterId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WorldProps {
  chapter: number;
  time: number;
}

export interface ChapterSceneProps {
  time: number;
}

export interface InstanceItem {
  position: readonly [number, number, number];
  rotation?: readonly [number, number, number];
  scale?: readonly [number, number, number] | number;
  color?: string;
}

export const PLAY_MIN_X = -8;
export const PLAY_MAX_X = 8;
export const PLAY_MIN_Z = -6;
export const PLAY_MAX_Z = 6;
export const PLAY_WIDTH = PLAY_MAX_X - PLAY_MIN_X; // 16
export const PLAY_DEPTH = PLAY_MAX_Z - PLAY_MIN_Z; // 12

export function normalizeChapter(chapter: number): ChapterId {
  if (!Number.isFinite(chapter)) return 0;
  const idx = Math.floor(chapter);
  if (idx <= 0) return 0;
  if (idx >= 6) return 6;
  return idx as ChapterId;
}
