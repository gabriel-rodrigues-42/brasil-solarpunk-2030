import type { LocalizedText } from '../i18n/translations';
import type { DistrictId } from '../game/types';

export interface DistrictDef {
  id: DistrictId;
  name: LocalizedText;
  shortName: LocalizedText;
  targetFixes: number;
  /** Bounds in normalized [0..1] world coordinates */
  minNx: number;
  maxNx: number;
  minNy: number;
  maxNy: number;
}

export const DISTRICTS: DistrictDef[] = [
  {
    id: 'nw',
    name: { pt: 'Centro Histórico', en: 'Historic Center' },
    shortName: { pt: 'Centro', en: 'Center' },
    targetFixes: 2,
    minNx: 0.08,
    maxNx: 0.45,
    minNy: 0.08,
    maxNy: 0.45,
  },
  {
    id: 'ne',
    name: { pt: 'Parque dos Ipês', en: 'Ipê Park' },
    shortName: { pt: 'Parque', en: 'Park' },
    targetFixes: 2,
    minNx: 0.55,
    maxNx: 0.92,
    minNy: 0.08,
    maxNy: 0.45,
  },
  {
    id: 'sw',
    name: { pt: 'Polo Industrial', en: 'Industrial Hub' },
    shortName: { pt: 'Polo Ind.', en: 'Ind. Hub' },
    targetFixes: 2,
    minNx: 0.08,
    maxNx: 0.45,
    minNy: 0.55,
    maxNy: 0.92,
  },
  {
    id: 'se',
    name: { pt: 'Orla Solar', en: 'Solar Waterfront' },
    shortName: { pt: 'Orla', en: 'Waterfront' },
    targetFixes: 2,
    minNx: 0.55,
    maxNx: 0.92,
    minNy: 0.55,
    maxNy: 0.92,
  },
];

export const DISTRICTS_BY_ID = Object.fromEntries(DISTRICTS.map((d) => [d.id, d])) as Record<
  DistrictId,
  DistrictDef
>;

export function getDistrictIdForPos(x: number, y: number, halfWorld: number): DistrictId {
  if (y < halfWorld) {
    return x < halfWorld ? 'nw' : 'ne';
  }
  return x < halfWorld ? 'sw' : 'se';
}
