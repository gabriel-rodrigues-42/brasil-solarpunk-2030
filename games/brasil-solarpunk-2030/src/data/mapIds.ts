/**
 * Single source of truth for canonical map IDs across both the Vite client and Cloudflare Worker.
 * Maps 1–4: Campaign Part I ("O Mandato")
 * Maps 5–8: Campaign Part II ("Construindo o Brasil 2030 no Território")
 */
export const MAP_IDS = [
  'goiania',
  'river',
  'fire',
  'congress',
  'caatinga',
  'pantanal',
  'atlantica',
  'araucaria',
] as const;

export type MapId = (typeof MAP_IDS)[number];

export const VALID_MAP_ID_SET: ReadonlySet<string> = new Set<string>(MAP_IDS);

export function isValidMapId(id: unknown): id is MapId {
  return typeof id === 'string' && VALID_MAP_ID_SET.has(id);
}
