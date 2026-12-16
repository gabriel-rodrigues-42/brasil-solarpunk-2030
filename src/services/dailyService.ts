import type { MapId } from '../data/maps';
import type { RunSummary } from '../game/types';
import { getDailyDayKey, getPreviousDayKey } from '../data/dailyChallenge';
import { generateDailyNickname, sanitizeNicknameSeed } from '../data/dailyNickname';
import { getPlayerKey } from './runHistory';
import { track } from './analytics';
import { apiUrl } from './apiOrigin';

/**
 * Daily Challenge ("Desafio do Dia") client persistence + API service.
 *
 * - Persists the player's FIRST attempt of each day locally (`brasil_solarpunk_daily_v1`).
 * - Later runs on the same day are labeled Practice ("Treino") and never overwrite or submit.
 * - Submits to `POST /api/daily` and fetches `GET /api/daily?day=YYYY-MM-DD&includeYesterday=1`.
 * - Gracefully handles offline/API errors: local result is kept and retried automatically on load.
 */

const DAILY_STORAGE_KEY = 'brasil_solarpunk_daily_v1';
const API_DAILY = apiUrl('/api/daily');
const MAX_STORED_DAYS = 14;

export interface LocalDailyAttempt {
  day: string;
  score: number;
  timeSec: number;
  pct: number;
  problems: number;
  defeated: number;
  laws: number;
  completed: boolean;
  map: MapId;
  nickname: string;
  nicknameSeed: number;
  submitted: boolean;
  rank: number | null;
  total: number | null;
  at: string;
}

export interface DailyLeaderboardRow {
  rank: number;
  nickname: string;
  score: number;
  pct: number;
  timeSec: number;
  completed: boolean;
  isSelf: boolean;
}

export interface DailyLeaderboardResponse {
  day: string;
  top: DailyLeaderboardRow[];
  total: number;
  self: {
    rank: number;
    nickname: string;
    score: number;
    pct: number;
    timeSec: number;
    completed: boolean;
  } | null;
  yesterday?: {
    day: string;
    top: DailyLeaderboardRow[];
  };
}

export interface DailyRunResolution {
  isPractice: boolean;
  attempt: LocalDailyAttempt;
  practiceScore?: number;
  submitState: 'submitted' | 'pending_offline' | 'duplicate' | 'practice' | 'rejected';
}

type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((l) => l());
}

export function onDailyChange(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function readAllAttempts(): Record<string, LocalDailyAttempt> {
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalDailyAttempt>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllAttempts(map: Record<string, LocalDailyAttempt>) {
  try {
    const entries = Object.entries(map)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, MAX_STORED_DAYS);
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage quota / private mode errors
  }
  notify();
}

export function getLocalDailyAttempt(dayKey: string = getDailyDayKey()): LocalDailyAttempt | null {
  return readAllAttempts()[dayKey] ?? null;
}

export function hasPlayedDailyToday(dayKey: string = getDailyDayKey()): boolean {
  return getLocalDailyAttempt(dayKey) !== null;
}

export function getCurrentDailyNickname(nicknameSeed: number): string {
  return generateDailyNickname(getPlayerKey(), sanitizeNicknameSeed(nicknameSeed));
}

function saveAttempt(attempt: LocalDailyAttempt) {
  const all = readAllAttempts();
  all[attempt.day] = attempt;
  writeAllAttempts(all);
}

async function postAttemptToServer(
  attempt: LocalDailyAttempt,
): Promise<{ status: 'submitted' | 'duplicate' | 'pending_offline' | 'rejected'; updated: LocalDailyAttempt }> {
  try {
    const res = await fetch(API_DAILY, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-player-key': getPlayerKey(),
      },
      body: JSON.stringify({
        day: attempt.day,
        map: attempt.map,
        score: attempt.score,
        timeSec: attempt.timeSec,
        pct: attempt.pct,
        problems: attempt.problems,
        defeated: attempt.defeated,
        laws: attempt.laws,
        completed: attempt.completed,
        nicknameSeed: attempt.nicknameSeed,
      }),
    });

    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) {
      return { status: 'pending_offline', updated: attempt };
    }

    const body = (await res.json()) as {
      ok?: boolean;
      duplicate?: boolean;
      nickname?: string;
      score?: number;
      rank?: number;
      total?: number;
    };

    if (res.status === 201 || (res.ok && body.ok)) {
      const updated: LocalDailyAttempt = {
        ...attempt,
        nickname: body.nickname ?? attempt.nickname,
        score: typeof body.score === 'number' ? body.score : attempt.score,
        submitted: true,
        rank: typeof body.rank === 'number' ? body.rank : null,
        total: typeof body.total === 'number' ? body.total : null,
      };
      saveAttempt(updated);
      track('daily_submitted', {
        day: updated.day,
        score: updated.score,
        rank: updated.rank,
        completed: updated.completed,
        map: updated.map,
      });
      return { status: 'submitted', updated };
    }

    if (res.status === 409 && body.duplicate) {
      const updated: LocalDailyAttempt = {
        ...attempt,
        nickname: body.nickname ?? attempt.nickname,
        score: typeof body.score === 'number' ? body.score : attempt.score,
        submitted: true,
        rank: typeof body.rank === 'number' ? body.rank : null,
        total: typeof body.total === 'number' ? body.total : null,
      };
      saveAttempt(updated);
      return { status: 'duplicate', updated };
    }

    // 400 validation error (e.g., stale day >2 days old) — stop retrying
    if (res.status === 400) {
      return { status: 'rejected', updated: attempt };
    }

    return { status: 'pending_offline', updated: attempt };
  } catch {
    return { status: 'pending_offline', updated: attempt };
  }
}

/**
 * Records a finished daily run locally.
 * - First run of the day: persists locally and submits to POST /api/daily.
 * - Subsequent runs on the same day: labeled practice; never overwrites or submits.
 */
export async function resolveFinishedDailyRun(
  summary: RunSummary,
  nicknameSeed: number,
): Promise<DailyRunResolution> {
  const day = summary.dailyDayKey ?? getDailyDayKey();
  const existing = getLocalDailyAttempt(day);
  if (existing) {
    return {
      isPractice: true,
      attempt: existing,
      practiceScore: Math.round(summary.score),
      submitState: 'practice',
    };
  }

  const cleanSeed = sanitizeNicknameSeed(nicknameSeed);
  const nickname = getCurrentDailyNickname(cleanSeed);
  const attempt: LocalDailyAttempt = {
    day,
    score: Math.round(summary.score),
    timeSec: Math.max(1, Math.min(315, Math.round(summary.timeSurvivedSec))),
    pct: Math.max(0, Math.min(100, Math.round(summary.solarpunkPct))),
    problems: summary.problemsFixed,
    defeated: summary.enemiesDefeated,
    laws: summary.lawsPassed.length,
    completed: Boolean(summary.dailyFinishedByTime),
    map: summary.mapId,
    nickname,
    nicknameSeed: cleanSeed,
    submitted: false,
    rank: null,
    total: null,
    at: new Date().toISOString(),
  };

  saveAttempt(attempt);
  const { status, updated } = await postAttemptToServer(attempt);
  return {
    isPractice: false,
    attempt: updated,
    submitState: status,
  };
}

let retrying = false;

/** Retries any unsubmitted local daily attempts for today or yesterday (offline recovery). */
export async function retryPendingDailySubmissions(): Promise<void> {
  if (retrying) return;
  retrying = true;
  try {
    const today = getDailyDayKey();
    const yesterday = getPreviousDayKey(today);
    const all = readAllAttempts();
    for (const day of [today, yesterday]) {
      const att = all[day];
      if (att && !att.submitted) {
        await postAttemptToServer(att);
      }
    }
  } finally {
    retrying = false;
  }
}

/** Fetches today's top 10 (+ caller's own rank + yesterday's top 3). Returns null on offline/API error. */
export async function fetchDailyLeaderboard(
  dayKey: string = getDailyDayKey(),
  includeYesterday = true,
): Promise<DailyLeaderboardResponse | null> {
  try {
    const qs = new URLSearchParams({ day: dayKey });
    if (includeYesterday) qs.set('includeYesterday', '1');
    const res = await fetch(`${API_DAILY}?${qs.toString()}`, {
      headers: { 'x-player-key': getPlayerKey() },
    });
    const ct = res.headers.get('content-type') ?? '';
    if (!res.ok || !ct.includes('application/json')) return null;
    const data = (await res.json()) as DailyLeaderboardResponse;
    // Sync server-known rank/score back into local attempt cache if present
    if (data.self) {
      const local = getLocalDailyAttempt(dayKey);
      if (local) {
        if (local.rank !== data.self.rank || local.total !== data.total || !local.submitted) {
          saveAttempt({
            ...local,
            submitted: true,
            nickname: data.self.nickname,
            score: data.self.score,
            rank: data.self.rank,
            total: data.total,
          });
        }
      } else {
        // Player already submitted from another device with the same sync code!
        saveAttempt({
          day: dayKey,
          score: data.self.score,
          timeSec: data.self.timeSec,
          pct: data.self.pct,
          problems: 0,
          defeated: 0,
          laws: 0,
          completed: data.self.completed,
          map: 'goiania',
          nickname: data.self.nickname,
          nicknameSeed: 0,
          submitted: true,
          rank: data.self.rank,
          total: data.total,
          at: new Date().toISOString(),
        });
      }
    }
    return data;
  } catch {
    return null;
  }
}
