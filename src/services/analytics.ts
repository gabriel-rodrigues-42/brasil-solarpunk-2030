/**
 * Cookieless product analytics (posthog-js, initialised once in initAnalytics()).
 * - Off unless VITE_POSTHOG_KEY is set at build time, and always off with ?mute=1 bot runs.
 * - The visitor id is a random id held in memory only: no cookies, no localStorage, no person profiles.
 *   A reload counts as a new visitor, which is the privacy trade-off we chose.
 * - Fire-and-forget: a failed request never affects the game.
 */
import posthog from 'posthog-js';
import { gameBus } from '../game/eventBus';

type Props = Record<string, string | number | boolean | null>;

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const HOST = (import.meta.env.VITE_POSTHOG_HOST as string | undefined)?.replace(/\/$/, '');
const isBotRun = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mute');
const enabled = Boolean(KEY) && !isBotRun;

export function track(event: string, props: Props = {}) {
  if (!enabled) return;
  try {
    posthog.capture(event, props);
  } catch {
    // Analytics must never break a run.
  }
}

function safeLog(level: 'info' | 'warn', body: string, attributes: Record<string, string | number | boolean>) {
  try {
    posthog.logger[level](body, attributes);
  } catch {
    // Logging must never break a run.
  }
}

/** Initialises posthog-js and wires run lifecycle events off the game bus; call once at startup. */
export function initAnalytics() {
  if (!KEY) {
    if (import.meta.env.DEV) {
      throw new Error(
        'VITE_POSTHOG_KEY variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_POSTHOG_KEY is configured',
      );
    }
    return;
  }
  if (!enabled) return;
  try {
    posthog.init(KEY, {
      ...(HOST ? { api_host: HOST } : {}),
      // Cookieless: visitor id lives in memory only; no person profiles are created.
      persistence: 'memory',
      person_profiles: 'identified_only',
      // Error tracking: capture uncaught errors and unhandled promise rejections.
      capture_exceptions: {
        capture_unhandled_errors: true,
        capture_unhandled_rejections: true,
        capture_console_errors: false,
      },
      // PostHog Logs: only explicit posthog.logger calls are sent; console output is not captured.
      logs: {
        serviceName: 'brasil-solarpunk-2030-web',
        environment: import.meta.env.DEV ? 'development' : 'production',
      },
    });
    posthog.logger.info('analytics_ready', { cookieless: true });
  } catch {
    return; // Analytics must never break a run.
  }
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

  // PostHog Logs: purpose-written lines at run lifecycle points (no user data).
  gameBus.on('cmd:start', (cfg) => safeLog('info', 'run started', { lang: cfg.lang, city: cfg.citySlug }));
  gameBus.on('run:gameover', (s) =>
    safeLog(s.isVictoryEnd ? 'info' : 'warn', 'run ended', {
      survived_sec: Math.round(s.timeSurvivedSec),
      cause: s.causeOfDeathEn,
      victory: s.isVictoryEnd,
    }),
  );
}
