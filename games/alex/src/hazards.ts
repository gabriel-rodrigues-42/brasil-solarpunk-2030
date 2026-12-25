import type { Point } from './engine';
export const warnings = [
  '',
  'Carga suspensa',
  'Carimbo gigante',
  'Enxurrada',
  'Foco da câmera',
  'Esteira ligada',
  'Ponteiros do relógio',
];
export type Zone = Point & { width: number; depth: number; angle: number };
export function zones(chapter: number, target: Point, turn: number): Zone[] {
  const rect = (x: number, z: number, width: number, depth: number, angle = 0) => ({ x, z, width, depth, angle });
  switch (chapter) {
    case 1:
      return [rect(target.x, 0, 2.4, 12)];
    case 2:
      return [rect(target.x, target.z, 4, 4)];
    case 3:
      return [-4, 0, 4].filter((_, i) => i !== turn % 3).map((z) => rect(0, z, 16, 3.4));
    case 4:
      return [rect(target.x, 0, 2, 12), rect(0, target.z, 16, 2)];
    case 5:
      return [-6, -2, 2, 6].map((x) => rect(x + Math.cos(turn * Math.PI), 0, 2.1, 12));
    case 6: {
      const aim = Math.atan2(-target.z, target.x) + (turn % 2 ? 0 : Math.PI / 2);
      return [0, Math.PI / 2].map((a) => rect(0, 0, 16, 2.2, aim + a));
    }
    default:
      return [];
  }
}
export function inside(p: Point, h: Zone) {
  const dx = p.x - h.x,
    dz = p.z - h.z,
    s = Math.sin(h.angle),
    c = Math.cos(h.angle);
  return Math.abs(dx * c - dz * s) < h.width / 2 && Math.abs(dx * s + dz * c) < h.depth / 2;
}
