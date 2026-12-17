import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { MAP_LADDER, getMap } from '../data/maps';
import { MEDALS_BY_ID, type MedalDef, type MedalId } from '../data/medals';
import { STARTER_WEAPONS, isStarterWeaponId } from '../data/rewards';
import type { RunSummary } from '../game/types';
import { track } from '../services/analytics';
import { getTodayKey } from '../services/storage';
import type { ProfileStore } from './useProfile';

const MEDAL_TOAST_MS = 3800;

export interface MedalsApi {
  /** Medal shown in the compact in-run toast (one at a time, queued). */
  medalToast: MedalDef | null;
  /** Every medal earned so far; updated synchronously so a medal is never awarded twice. */
  earnedMedalsRef: RefObject<Set<MedalId>>;
  grantMedal: (id: MedalId, mapOrder: number) => void;
  /** Awards the clear / end-of-run medals a finished run qualifies for. */
  evaluateClearAndEndMedals: (runSummary: RunSummary, isClear: boolean) => void;
}

export function useMedals({ profile, profileRef, updateProfile }: ProfileStore): MedalsApi {
  const [medalToast, setMedalToast] = useState<MedalDef | null>(null);
  const medalToastQueueRef = useRef<MedalDef[]>([]);
  const medalToastTimerRef = useRef<number | null>(null);
  const earnedMedalsRef = useRef<Set<MedalId>>(new Set(Object.keys(profile.earnedMedals) as MedalId[]));

  const pumpMedalToast = useCallback(() => {
    const pump = () => {
      if (medalToastTimerRef.current !== null) return;
      const next = medalToastQueueRef.current.shift() ?? null;
      setMedalToast(next);
      if (!next) return;
      medalToastTimerRef.current = window.setTimeout(() => {
        medalToastTimerRef.current = null;
        pump();
      }, MEDAL_TOAST_MS);
    };
    pump();
  }, []);

  useEffect(() => {
    return () => {
      if (medalToastTimerRef.current !== null) window.clearTimeout(medalToastTimerRef.current);
    };
  }, []);

  const grantMedal = useCallback(
    (id: MedalId, mapOrder: number) => {
      if (earnedMedalsRef.current.has(id)) return;
      earnedMedalsRef.current.add(id);
      const def = MEDALS_BY_ID[id];
      const today = getTodayKey();
      updateProfile((prev) => {
        if (prev.earnedMedals[id]) return prev;
        return {
          ...prev,
          earnedMedals: { ...prev.earnedMedals, [id]: today },
          metaGratitude: prev.metaGratitude + def.gratitudeBonus,
        };
      });
      track('medal_earned', { id, map: mapOrder, bonus: def.gratitudeBonus });
      medalToastQueueRef.current.push(def);
      pumpMedalToast();
    },
    [pumpMedalToast, updateProfile],
  );

  const evaluateClearAndEndMedals = useCallback(
    (runSummary: RunSummary, isClear: boolean) => {
      const mapOrder = getMap(runSummary.mapId).order;
      if (isClear) {
        grantMedal(`clear_${runSummary.mapId}` as MedalId, mapOrder);
        if (!runSummary.reviveUsed) grantMedal('no_revive_clear', mapOrder);
        if (runSummary.activePacts.length >= 3) grantMedal('pacts_3_clear', mapOrder);
        if (runSummary.activePacts.length >= 5) grantMedal('pacts_5_clear', mapOrder);
        if (runSummary.activePacts.length >= 7) grantMedal('pacts_7_clear', mapOrder);
        const clearedAfter = profileRef.current.clearedMaps.includes(runSummary.mapId)
          ? profileRef.current.clearedMaps
          : [...profileRef.current.clearedMaps, runSummary.mapId];
        if (MAP_LADDER.every((id) => clearedAfter.includes(id))) {
          grantMedal('clear_all_8_maps', mapOrder);
        }
        const starter = runSummary.startingWeapon;
        if (isStarterWeaponId(starter)) {
          const prevWon = profileRef.current.wonStarterWeapons;
          const nextWon = prevWon.includes(starter) ? prevWon : [...prevWon, starter];
          if (nextWon !== prevWon) {
            updateProfile((prev) =>
              prev.wonStarterWeapons.includes(starter)
                ? prev
                : { ...prev, wonStarterWeapons: [...prev.wonStarterWeapons, starter] },
            );
          }
          if (STARTER_WEAPONS.slice(0, 4).every((w) => nextWon.includes(w.id))) {
            grantMedal('win_all_kits', mapOrder);
          }
        }
      }
      if (runSummary.freeMandate && runSummary.timeSurvivedSec >= 300) grantMedal('free_mandate_5m', mapOrder);
      if (runSummary.freeMandate && runSummary.timeSurvivedSec >= 600) grantMedal('free_mandate_10m', mapOrder);
      if (runSummary.lawsPassed.length >= 4) grantMedal('laws_4', mapOrder);
      if (runSummary.lawsPassed.length >= 8) grantMedal('laws_8', mapOrder);
      if (runSummary.problemsFixed >= 20) grantMedal('fixes_20', mapOrder);
      const evolvedCount = runSummary.arsenal.filter((a) => a.evolved).length;
      if (evolvedCount >= 3) grantMedal('evolve_3', mapOrder);
      if (evolvedCount >= 4) grantMedal('evolve_4', mapOrder);
    },
    [grantMedal, profileRef, updateProfile],
  );

  return { medalToast, earnedMedalsRef, grantMedal, evaluateClearAndEndMedals };
}
