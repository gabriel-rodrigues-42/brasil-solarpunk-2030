import { getMap, type MapId } from '../data/maps';
import { DAILY_DAY_RE } from '../data/dailyChallenge';
import {
  getDailyCitySeed,
  parseChallengeFromUrl,
  type ActiveChallenge,
  type BrazilianCityDef,
} from '../data/dailyCities';

/** Everything the app reads from the launch URL, parsed once at startup. */
export interface LaunchParams {
  /** `?mute` (playtest bot) or dev `?map=`: every Act II is playable and story prologues are skipped. */
  isBotOrDevMap: boolean;
  /** Dev only: `?cleared=goiania,river` previews unlocks on the TitleScreen and applies ladder rewards in runs. */
  devClearedMaps: MapId[] | null;
  /** Dev only: `?map=<id>` plays that map regardless of unlocks. */
  devMapId: string | null;
  /** Dev only: `?dailyDay=YYYY-MM-DD` pins the Daily Challenge day. */
  devDailyDay: string | null;
  /** Map 1's "city of the day" and an optional friend challenge from a shared link. */
  city: BrazilianCityDef;
  challenge: ActiveChallenge | null;
  citySeed: number;
}

function readDevClearedMaps(query: URLSearchParams): MapId[] | null {
  if (!import.meta.env.DEV) return null;
  const raw = query.get('cleared');
  if (raw === null) return null;
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is MapId => s.length > 0 && getMap(s).id === s);
}

function readDevDailyDay(query: URLSearchParams): string | null {
  if (!import.meta.env.DEV) return null;
  const raw = query.get('dailyDay');
  return raw && DAILY_DAY_RE.test(raw) ? raw : null;
}

export function readLaunchParams(): LaunchParams {
  const query = new URLSearchParams(location.search);
  const { city, challenge } = parseChallengeFromUrl();
  return {
    isBotOrDevMap: query.has('mute') || (import.meta.env.DEV && query.has('map')),
    devClearedMaps: readDevClearedMaps(query),
    devMapId: import.meta.env.DEV ? query.get('map') : null,
    devDailyDay: readDevDailyDay(query),
    city,
    challenge,
    citySeed: getDailyCitySeed(),
  };
}

/** The map a run starts on: the selected one, or the dev `?map=` override. */
export function resolveTargetMapId(params: LaunchParams, selected: MapId): MapId {
  return getMap(params.devMapId ?? selected).id;
}
