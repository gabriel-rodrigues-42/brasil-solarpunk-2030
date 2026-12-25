/**
 * Cookieless product analytics + crash reports (posthog-js, lazy-loaded in initAnalytics()).
 * - Off unless VITE_POSTHOG_KEY is set at build time; always off in dev and in ?mute=1 bot runs.
 *   A missing key is not an error: the game simply sends nothing.
 * - The visitor id is held in memory only: no cookies, no localStorage, no person profiles.
 *   A reload counts as a new visitor, which is the privacy trade-off we chose.
 * - Only our own gameplay events + uncaught errors are sent: autocapture, pageviews,
 *   session replay and surveys are hard-disabled in code, whatever the dashboard says,
 *   so the pause menu's privacy note stays true.
 * - The SDK loads after the game starts rendering; events fired before that are queued.
 * - Fire-and-forget: analytics never affects a run.
 */
import { getMap } from '../data/maps';
import type { PostHog } from 'posthog-js';
import { gameBus } from '../game/eventBus';

type Props = Record<string, string | number | boolean | null>;

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = ((import.meta.env.VITE_POSTHOG_HOST as string | undefined) ?? 'https://us.i.posthog.com').replace(
  /\/$/,
  '',
);
const isBotRun = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mute');
const enabled = Boolean(KEY) && !import.meta.env.DEV && !isBotRun;

let client: PostHog | null = null;
const pending: [string, Props][] = [];
const MAX_PENDING = 50;

export function track(event: string, props: Props = {}) {
  if (!enabled) return;
  try {
    if (client) client.capture(event, props);
    else if (pending.length < MAX_PENDING) pending.push([event, props]);
  } catch {
    // Analytics must never break a run.
  }
}

/** Loads posthog-js (cookieless) and wires run lifecycle events off the game bus; call once at startup. */
export function initAnalytics() {
  if (!enabled || !KEY) return;
  void import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(KEY, {
        api_host: HOST,
        // Cookieless: the visitor id lives in memory only; no person profiles are created.
        persistence: 'memory',
        person_profiles: 'identified_only',
        // Only explicit track() calls: no autocapture, pageviews, replays or surveys.
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        disable_surveys: true,
        // Crash reports for the beta: uncaught errors and unhandled rejections (not console noise).
        capture_exceptions: {
          capture_unhandled_errors: true,
          capture_unhandled_rejections: true,
          capture_console_errors: false,
        },
      });
      client = posthog;
      for (const [event, props] of pending.splice(0)) posthog.capture(event, props);
    })
    .catch(() => {
      // Blocked by an ad-blocker or offline: play on without analytics.
    });

  gameBus.on('cmd:start', (cfg) =>
    track('run_start', {
      lang: cfg.lang,
      city: cfg.citySlug,
      map: getMap(cfg.mapId).order,
      kit: cfg.startingWeapon ?? 'solar_pulse',
    }),
  );
  gameBus.on('run:gameover', (s) =>
    track('death', {
      t: Math.round(s.timeSurvivedSec),
      cause: s.causeOfDeathEn,
      map: getMap(s.mapId).order,
      solarpunk: Math.round(s.solarpunkPct),
      fixes: s.problemsFixed,
      victory: s.isVictoryEnd,
    }),
  );
  gameBus.on('modal:victory', (s) =>
    track('map_clear', { t: Math.round(s.timeSurvivedSec), map: getMap(s.mapId).order }),
  );
}
