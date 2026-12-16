/**
 * Single source of truth for valid campaign Map IDs shared between the browser client and Cloudflare Worker.
 * Always deploy the Worker with any new ID before clients start submitting runs/leaderboards for it.
 */
export const MAP_IDS = ['goiania', 'river', 'fire', 'congress'] as const;

export type MapId = (typeof MAP_IDS)[number];

export const VALID_MAP_ID_SET: ReadonlySet<string> = new Set<string>(MAP_IDS);

export function isValidMapId(value: unknown): value is MapId {
  return typeof value === 'string' && VALID_MAP_ID_SET.has(value);
}
