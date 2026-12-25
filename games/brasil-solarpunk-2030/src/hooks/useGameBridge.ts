import { useEffect, useRef } from 'react';
import { GEAR_BY_ID, rollArenaGearDrop } from '../data/gear';
import { getMap } from '../data/maps';
import { MAP_REWARDS } from '../data/rewards';
import { gameBus } from '../game/eventBus';
import type { ExpeditionSummary, GameMode } from '../game/expedition/types';
import type { ExpeditionDef } from '../data/expeditions';
import { resolveFinishedDailyRun } from '../services/dailyService';
import { emitPause } from '../services/gameCommands';
import type { LaunchParams } from '../services/launchParams';
import { recordRun } from '../services/runHistory';
import { getTodayKey, isArenaUnlocked } from '../services/storage';
import type { MedalsApi } from './useMedals';
import type { ProfileStore } from './useProfile';
import type { RunSession } from './useRunSession';

/** Rewards for re-clearing an Act I expedition, relative to the first clear. */
const REPEAT_CLEAR_REWARD_RATIO = 0.5;
const HEROIC_SHARD_MULTIPLIER = 2;

export interface GameBridgeDeps {
  session: RunSession;
  profileStore: ProfileStore;
  medals: MedalsApi;
  launch: LaunchParams;
  getActivePhaserMode: () => GameMode | null;
}

/**
 * React side of the Phaser → UI events: loot and run results update the profile, modal events open the
 * matching dialogs, and the end of a run moves the screen along.
 */
export function useGameBridge({ session, profileStore, medals, launch, getActivePhaserMode }: GameBridgeDeps) {
  const { profileRef, updateProfile } = profileStore;
  const { grantMedal, evaluateClearAndEndMedals } = medals;
  const { devClearedMaps, isBotOrDevMap } = launch;
  const {
    setAutoStart,
    setChoice,
    setChapterReady,
    setDailyResolution,
    setExpBlessingModal,
    setExpeditionSummary,
    setHasUnseenGearLoot,
    setPaused,
    setRelicModal,
    setScreen,
    setSelectedAct,
    setSummary,
    setSuspendedRun,
    setVictoryRewards,
    setVictorySummary,
    consumeAutoNext,
  } = session;

  const arenaRunLootRef = useRef<{ shards: number; gearIds: string[] }>({ shards: 0, gearIds: [] });

  useEffect(() => {
    const onExpeditionComplete = (res: ExpeditionSummary, clearReward: ExpeditionDef['clearReward']) => {
      const firstClear = !profileRef.current.clearedExpeditions.includes(res.mapId);
      const heroicMult = res.heroic ? HEROIC_SHARD_MULTIPLIER : 1;
      const bonusShards =
        (firstClear ? clearReward.solarShards : Math.round(clearReward.solarShards * REPEAT_CLEAR_REWARD_RATIO)) *
        heroicMult;
      const bonusGrat = firstClear
        ? clearReward.metaGratitude
        : Math.round(clearReward.metaGratitude * REPEAT_CLEAR_REWARD_RATIO);
      updateProfile((prev) => {
        const clearedExpeditions = prev.clearedExpeditions.includes(res.mapId)
          ? prev.clearedExpeditions
          : [...prev.clearedExpeditions, res.mapId];
        const ownedIds = new Set(prev.ownedGear.map((o) => o.id));
        const addedGear = res.lootedGearIds
          .filter((id) => GEAR_BY_ID[id] && !ownedIds.has(id))
          .map((id) => ({ id, level: 1, obtainedAt: getTodayKey() }));
        return {
          ...prev,
          clearedExpeditions,
          ownedGear: addedGear.length > 0 ? [...prev.ownedGear, ...addedGear] : prev.ownedGear,
          solarShards: prev.solarShards + bonusShards,
          metaGratitude: prev.metaGratitude + bonusGrat,
          expeditionLevel: Math.max(prev.expeditionLevel, res.newHeroLevel),
          expeditionXp: res.newHeroXp,
        };
      });
      const nextClearedExp = profileRef.current.clearedExpeditions.includes(res.mapId)
        ? profileRef.current.clearedExpeditions
        : [...profileRef.current.clearedExpeditions, res.mapId];
      if (nextClearedExp.length >= 4) grantMedal('expedition_clear_4', getMap(res.mapId).order);
      if (nextClearedExp.length >= 8) grantMedal('expedition_clear_8', getMap(res.mapId).order);
      setSelectedAct('arena');
      setExpBlessingModal(null);
      setSuspendedRun(null);
      setPaused(false);
      setExpeditionSummary({
        ...res,
        firstClear,
        shardsEarned: res.shardsEarned + bonusShards,
        metaGratitudeEarned: res.metaGratitudeEarned + bonusGrat,
      });
    };

    const unsubs = [
      gameBus.on('cmd:start', () => {
        arenaRunLootRef.current = { shards: 0, gearIds: [] };
      }),
      gameBus.on('arena:boss_loot', ({ mapId, isFinalBoss }) => {
        const baseShards = isFinalBoss ? 12 : 6;
        const shouldRollGear = isFinalBoss || Math.random() < 0.5;
        let droppedNewGearId: string | null = null;
        let bonusDuplicateShards = 0;

        updateProfile((prev) => {
          const ownedIds = new Set(prev.ownedGear.map((o) => o.id));
          let ownedGear = prev.ownedGear;
          if (shouldRollGear) {
            const candidate = rollArenaGearDrop(mapId, ownedIds);
            if (!ownedIds.has(candidate.id)) {
              droppedNewGearId = candidate.id;
              ownedGear = [...prev.ownedGear, { id: candidate.id, level: 1, obtainedAt: getTodayKey() }];
            } else {
              bonusDuplicateShards = 6;
            }
          }
          return {
            ...prev,
            solarShards: prev.solarShards + baseShards + bonusDuplicateShards,
            ownedGear,
          };
        });

        arenaRunLootRef.current.shards += baseShards + bonusDuplicateShards;
        if (droppedNewGearId) {
          arenaRunLootRef.current.gearIds.push(droppedNewGearId);
          setHasUnseenGearLoot(true);
        }
      }),
      gameBus.on('exp:loot_picked', ({ gearId, shards, gratitude }) => {
        if (gearId && GEAR_BY_ID[gearId] && !profileRef.current.ownedGear.some((o) => o.id === gearId)) {
          setHasUnseenGearLoot(true);
        }
        updateProfile((prev) => {
          let ownedGear = prev.ownedGear;
          if (gearId && GEAR_BY_ID[gearId] && !prev.ownedGear.some((o) => o.id === gearId)) {
            ownedGear = [...prev.ownedGear, { id: gearId, level: 1, obtainedAt: getTodayKey() }];
          }
          return {
            ...prev,
            solarShards: prev.solarShards + Math.max(0, shards),
            metaGratitude: prev.metaGratitude + Math.max(0, gratitude),
            ownedGear,
          };
        });
      }),
      gameBus.on('ui:toggle_pause', () => {
        setPaused((prev) => {
          const next = !prev;
          emitPause(getActivePhaserMode(), next);
          return next;
        });
      }),
      gameBus.on('exp:modal_blessing', (payload) => {
        setExpBlessingModal(payload);
      }),
      gameBus.on('exp:chapter_ready', () => {
        setChapterReady(true);
      }),
      gameBus.on('exp:complete', (res) => {
        // The Expedition scene that emitted this has already loaded the expedition table, so this resolves at
        // once; importing it lazily keeps ~48 KB of map data out of the startup chunk.
        void import('../data/expeditions').then(({ getExpedition }) =>
          onExpeditionComplete(res, getExpedition(res.mapId).clearReward),
        );
      }),
      gameBus.on('exp:defeat', (res) => {
        updateProfile((prev) => ({
          ...prev,
          expeditionLevel: Math.max(prev.expeditionLevel, res.newHeroLevel),
          expeditionXp: res.newHeroXp,
        }));
        setExpBlessingModal(null);
        setSuspendedRun(null);
        setPaused(false);
        setExpeditionSummary(res);
      }),
      gameBus.on('modal:choice', (payload) => setChoice(payload)),
      gameBus.on('modal:relic', (payload) => setRelicModal(payload)),
      gameBus.on('medal:earned', ({ id, mapOrder }) => grantMedal(id, mapOrder)),
      gameBus.on('modal:victory', (vic) => {
        const firstClear = !profileRef.current.clearedMaps.includes(vic.mapId);
        const reward = MAP_REWARDS[vic.mapId];
        setVictoryRewards(firstClear ? reward.chips : []);
        setVictorySummary(vic);
        // Clearing a map unlocks the next one, saves hard-mode crowns (best), and awards clear medals.
        const earnedCrowns = vic.activePacts.length;
        const nextMap = getMap(vic.mapId).nextMap;
        updateProfile((prev) => {
          const first = !prev.clearedMaps.includes(vic.mapId);
          const clearedMaps = first ? [...prev.clearedMaps, vic.mapId] : prev.clearedMaps;
          const prevCrowns = prev.mapCrowns[vic.mapId] ?? 0;
          const mapCrowns =
            earnedCrowns > prevCrowns ? { ...prev.mapCrowns, [vic.mapId]: earnedCrowns } : prev.mapCrowns;
          return {
            ...prev,
            clearedMaps,
            selectedMap: nextMap ?? prev.selectedMap,
            metaGratitude: prev.metaGratitude + (first ? reward.gratitude : 0),
            mapCrowns,
          };
        });
        if (nextMap) {
          const nextClearedMaps =
            devClearedMaps ??
            (profileRef.current.clearedMaps.includes(vic.mapId)
              ? profileRef.current.clearedMaps
              : [...profileRef.current.clearedMaps, vic.mapId]);
          const nextArenaUnlocked =
            isBotOrDevMap ||
            isArenaUnlocked(nextMap, {
              clearedMaps: nextClearedMaps,
              clearedExpeditions: profileRef.current.clearedExpeditions,
            });
          if (!nextArenaUnlocked) setSelectedAct('expedition');
        }
        evaluateClearAndEndMedals(vic, true);
      }),
      gameBus.on('run:gameover', (runSummary) => {
        setChoice(null);
        setRelicModal(null);
        setVictorySummary(null);
        setSuspendedRun(null);
        setPaused(false);

        const wonRun = Boolean(
          runSummary.isVictoryEnd || runSummary.reachedSolarpunk100 || runSummary.dailyFinishedByTime,
        );
        const endShards = wonRun ? 8 : Math.min(6, Math.floor(runSummary.timeSurvivedSec / 45));
        const shouldGrantEndGear = wonRun && arenaRunLootRef.current.gearIds.length === 0;
        let endNewGearId: string | null = null;
        let endDupShards = 0;

        if (endShards > 0 || shouldGrantEndGear) {
          const ownedSnapshot = new Set(profileRef.current.ownedGear.map((o) => o.id));
          if (shouldGrantEndGear) {
            const candidate = rollArenaGearDrop(runSummary.mapId, ownedSnapshot);
            if (!ownedSnapshot.has(candidate.id)) {
              endNewGearId = candidate.id;
              setHasUnseenGearLoot(true);
            } else {
              endDupShards = 6;
            }
          }
        }

        const totalEndShards = endShards + endDupShards;
        const totalRunShards = arenaRunLootRef.current.shards + totalEndShards;
        const totalRunGearIds = [...arenaRunLootRef.current.gearIds, ...(endNewGearId ? [endNewGearId] : [])];
        arenaRunLootRef.current = { shards: 0, gearIds: [] };

        const enrichedSummary = {
          ...runSummary,
          shardsEarned: totalRunShards,
          lootedGearIds: totalRunGearIds,
        };

        setSummary(enrichedSummary);
        setScreen('gameover');
        if (consumeAutoNext()) {
          window.setTimeout(() => setAutoStart((n) => n + 1), 0);
        }
        recordRun(enrichedSummary, enrichedSummary.mapId);

        if (runSummary.isDaily) {
          setDailyResolution(null);
          void resolveFinishedDailyRun(enrichedSummary, profileRef.current.dailyNicknameSeed).then((res) => {
            setDailyResolution(res);
          });
          // Daily runs do NOT change campaign unlocks, clearedMaps, bestScore, crowns, or clear medals,
          // but still award shared Solar Shards & Gear loot at run end.
          updateProfile((prev) => {
            const ownedGear =
              endNewGearId && GEAR_BY_ID[endNewGearId] && !prev.ownedGear.some((o) => o.id === endNewGearId)
                ? [...prev.ownedGear, { id: endNewGearId, level: 1, obtainedAt: getTodayKey() }]
                : prev.ownedGear;
            return {
              ...prev,
              totalProblemsFixed: prev.totalProblemsFixed + runSummary.problemsFixed,
              metaGratitude: prev.metaGratitude + runSummary.metaGratitudeAwarded,
              solarShards: prev.solarShards + totalEndShards,
              ownedGear,
            };
          });
          return;
        }

        const clearedThisRun = runSummary.isVictoryEnd || runSummary.reachedSolarpunk100;
        const earnedCrowns = clearedThisRun ? runSummary.activePacts.length : 0;
        updateProfile((prev) => {
          const prevCrowns = prev.mapCrowns[runSummary.mapId] ?? 0;
          const mapCrowns =
            earnedCrowns > prevCrowns ? { ...prev.mapCrowns, [runSummary.mapId]: earnedCrowns } : prev.mapCrowns;
          const ownedGear =
            endNewGearId && GEAR_BY_ID[endNewGearId] && !prev.ownedGear.some((o) => o.id === endNewGearId)
              ? [...prev.ownedGear, { id: endNewGearId, level: 1, obtainedAt: getTodayKey() }]
              : prev.ownedGear;
          return {
            ...prev,
            bestScore: Math.max(prev.bestScore, runSummary.score),
            bestSolarpunkPct: Math.max(prev.bestSolarpunkPct, Math.round(runSummary.solarpunkPct)),
            totalProblemsFixed: prev.totalProblemsFixed + runSummary.problemsFixed,
            metaGratitude: prev.metaGratitude + runSummary.metaGratitudeAwarded,
            solarShards: prev.solarShards + totalEndShards,
            ownedGear,
            mapCrowns,
          };
        });
        evaluateClearAndEndMedals(enrichedSummary, clearedThisRun);
      }),
    ];
    return () => unsubs.forEach((unsubscribe) => unsubscribe());
  }, [
    consumeAutoNext,
    devClearedMaps,
    evaluateClearAndEndMedals,
    getActivePhaserMode,
    grantMedal,
    isBotOrDevMap,
    profileRef,
    setAutoStart,
    setChoice,
    setChapterReady,
    setDailyResolution,
    setExpBlessingModal,
    setExpeditionSummary,
    setHasUnseenGearLoot,
    setPaused,
    setRelicModal,
    setScreen,
    setSelectedAct,
    setSummary,
    setSuspendedRun,
    setVictoryRewards,
    setVictorySummary,
    updateProfile,
  ]);
}
