/**
 * Cookieless product analytics (PostHog capture API, no SDK).
 * - Off unless VITE_POSTHOG_KEY is set at build time, and always off in dev and with ?mute=1 bot runs.
 * - The visitor id is a random id held in memory only: no cookies, no localStorage, no person profiles.
 *   A reload counts as a new visitor, which is the privacy trade-off we chose.
 * - Fire-and-forget: a failed request never affects the game.
 */
import { gameBus } from '../game/eventBus';

type Props = Record<string, string | number | boolean | null>;

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = ((import.meta.env.VITE_POSTHOG_HOST as string | undefined) ?? 'https://us.i.posthog.com').replace(/\/$/, '');
const isBotRun = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mute');
const enabled = Boolean(KEY) && !import.meta.env.DEV && !isBotRun;
const distinctId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Math.random()).slice(2);

export function track(event: string, props: Props = {}) {
  if (!enabled) return;
  const body = JSON.stringify({
    api_key: KEY,
    event,
    distinct_id: distinctId,
    properties: { ...props, $process_person_profile: false, $current_url: location.origin + location.pathname },
  });
  try {
    // sendBeacon survives tab close (the death screen is often the last thing before leaving).
    if (!navigator.sendBeacon?.(`${HOST}/i/v0/e/`, new Blob([body], { type: 'text/plain' }))) {
      void fetch(`${HOST}/i/v0/e/`, { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  } catch {
    // Analytics must never break a run.
  }
}

/** Run lifecycle events come straight off the game bus; call once at startup. */
export function initAnalytics() {
  if (!enabled) return;
  gameBus.on('cmd:start', (cfg) => track('run_start', { lang: cfg.lang, city: cfg.citySlug, map: 1 }));
  gameBus.on('run:gameover', (s) =>
    track('death', {
      t: Math.round(s.timeSurvivedSec),
      cause: s.causeOfDeathEn,
      map: 1,
      solarpunk: Math.round(s.solarpunkPct),
      fixes: s.problemsFixed,
      victory: s.isVictoryEnd,
    }),
  );
  gameBus.on('modal:victory', (s) => track('map_clear', { t: Math.round(s.timeSurvivedSec), map: 1 }));
}
