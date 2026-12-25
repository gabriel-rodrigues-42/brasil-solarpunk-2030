import { useEffect, useMemo, useState } from 'react';
import { getDailyChallengeForDay, getDailyDayKey, type DailyChallengeDef } from '../data/dailyChallenge';
import {
  fetchDailyLeaderboard,
  getLocalDailyAttempt,
  onDailyChange,
  retryPendingDailySubmissions,
  type LocalDailyAttempt,
} from '../services/dailyService';
import { syncPending } from '../services/runHistory';

const DAY_ROLLOVER_CHECK_MS = 30_000;

export interface DailyChallengeState {
  dailyChallenge: DailyChallengeDef;
  /** This device's attempt at today's challenge, if any. */
  dailyAttempt: LocalDailyAttempt | null;
}

/**
 * Today's Daily Challenge (rolls over at midnight America/Sao_Paulo, or pinned by the dev `?dailyDay=`)
 * plus the local attempt. Also uploads runs and daily submissions saved while offline.
 */
export function useDailyChallengeState(devDailyDay: string | null): DailyChallengeState {
  const [dailyDayKey, setDailyDayKey] = useState<string>(() => devDailyDay ?? getDailyDayKey());
  const dailyChallenge = useMemo(() => getDailyChallengeForDay(dailyDayKey), [dailyDayKey]);
  const [dailyAttempt, setDailyAttempt] = useState<LocalDailyAttempt | null>(() => getLocalDailyAttempt(dailyDayKey));

  useEffect(() => {
    if (devDailyDay) return;
    const id = window.setInterval(() => {
      const next = getDailyDayKey();
      setDailyDayKey((cur) => (cur === next ? cur : next));
    }, DAY_ROLLOVER_CHECK_MS);
    return () => window.clearInterval(id);
  }, [devDailyDay]);

  // Re-read the local attempt when the day rolls over (state adjustment during render instead of an effect).
  const [dailyAttemptDay, setDailyAttemptDay] = useState(dailyDayKey);
  if (dailyAttemptDay !== dailyDayKey) {
    setDailyAttemptDay(dailyDayKey);
    setDailyAttempt(getLocalDailyAttempt(dailyDayKey));
  }
  useEffect(() => onDailyChange(() => setDailyAttempt(getLocalDailyAttempt(dailyDayKey))), [dailyDayKey]);

  // Upload any runs or offline daily submissions saved while offline.
  useEffect(() => {
    void syncPending();
    void retryPendingDailySubmissions().then(() => {
      // Refresh caller's rank quietly on load if they already played today.
      if (getLocalDailyAttempt(dailyDayKey)) {
        void fetchDailyLeaderboard(dailyDayKey, false);
      }
    });
  }, [dailyDayKey]);

  return { dailyChallenge, dailyAttempt };
}
