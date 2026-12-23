import { useCallback, useEffect, useRef } from 'react';
import { getMap, type MapId } from '../data/maps';
import { computeArenaGearPerks } from '../data/gear';
import type { DailyChallengeDef } from '../data/dailyChallenge';
import { resolveStarterWeapon } from '../data/rewards';
import type { MedalId } from '../data/medals';
import type { StartRunConfig } from '../game/types';
import type { StartExpeditionConfig } from '../game/expedition/types';
import { clearExpeditionHudSnapshot, getExpeditionHudSnapshot } from '../game/expeditionHudStore';
import { getHudSnapshot } from '../game/hudStore';
import { track } from '../services/analytics';
import { soundEngine } from '../services/audio';
import { hasPlayedDailyToday } from '../services/dailyService';
import { emitPause } from '../services/gameCommands';
import { haptics } from '../services/haptics';
import { resolveTargetMapId, type LaunchParams } from '../services/launchParams';
import { getPlayerKey } from '../services/runHistory';
import { isArenaUnlocked } from '../services/storage';
import type { GameEngine } from './useGameEngine';
import type { ProfileStore } from './useProfile';
import type { RunSession } from './useRunSession';

/** Map 1 hosts the "city of the day"; later maps have their own city. */
const CITY_OF_THE_DAY_MAP: MapId = 'goiania';
/** Spreads per-map city seeds apart so every map gets its own layout from the daily seed. */
const MAP_SEED_STRIDE = 7919;
/** The Free Mandate option unlocks once the Congress map (Map 4) is cleared. */
const FREE_MANDATE_UNLOCK_MAP: MapId = 'congress';

export interface RunLifecycleDeps {
  session: RunSession;
  profileStore: ProfileStore;
  earnedMedalsRef: { current: Set<MedalId> };
  launch: LaunchParams;
  dailyChallenge: DailyChallengeDef;
  engine: GameEngine;
  closeDailyLeaderboard: () => void;
}

/** Starting, resuming, pausing and leaving runs (Act I Expedition, Act II Mandate, Daily Challenge). */
export function useRunLifecycle({
  session,
  profileStore,
  earnedMedalsRef,
  launch,
  dailyChallenge,
  engine,
  closeDailyLeaderboard,
}: RunLifecycleDeps) {
  const { profile, profileRef, updateProfile } = profileStore;
  const { devClearedMaps, isBotOrDevMap } = launch;
  const { activeGameMode, setPaused } = session;
  /** Whether the current Act II run is a campaign or a Daily Challenge run (for "Restart"). */
  const activeRunModeRef = useRef<'campaign' | 'daily'>('campaign');

  /** Closes everything left over from the previous run (shared by every way of starting one). */
  const clearRunModals = () => {
    session.setSuspendedRun(null);
    session.setChoice(null);
    session.setRelicModal(null);
    session.setVictorySummary(null);
    session.setExpeditionSummary(null);
    session.setExpBlessingModal(null);
    session.setSummary(null);
    session.setPaused(false);
  };

  const countRunStarted = () => updateProfile((p) => ({ ...p, runsStarted: (p.runsStarted ?? 0) + 1 }));

  const startExpedition = (overrideMapId?: MapId) => {
    soundEngine.unlock(true);
    soundEngine.playUiClick();
    haptics.trigger('tap');
    clearRunModals();
    clearExpeditionHudSnapshot();
    session.setChapterReady(false);
    session.setHasUnseenGearLoot(false);
    session.setActiveGameMode('expedition');
    session.setScreen('playing');

    const curProfile = profileRef.current;
    const mapId = overrideMapId ?? resolveTargetMapId(launch, curProfile.selectedMap);
    const canHeroic = isArenaUnlocked(mapId, {
      clearedMaps: devClearedMaps ?? curProfile.clearedMaps,
      clearedExpeditions: curProfile.clearedExpeditions,
    });
    const config: StartExpeditionConfig = {
      mapId,
      lang: curProfile.lang,
      cosmetic: curProfile.equippedCosmetic,
      reduceShake: curProfile.reduceShake,
      equippedGear: curProfile.equippedGear,
      ownedGear: curProfile.ownedGear,
      allocatedTalents: curProfile.expeditionTalents,
      heroLevel: curProfile.expeditionLevel,
      heroXp: curProfile.expeditionXp,
      playerKey: getPlayerKey(),
      nicknameSeed: curProfile.dailyNicknameSeed,
      heroic: session.heroicExpedition && canHeroic,
    };
    engine.launchExpedition(config);
  };

  const startRun = (overrideMapId?: MapId) => {
    activeRunModeRef.current = 'campaign';
    soundEngine.unlock(true);
    soundEngine.playUiClick();
    haptics.trigger('tap');
    session.setPrevBestBeforeRun(profile.bestScore);
    countRunStarted();
    clearRunModals();
    session.setChapterReady(true);
    session.setHasUnseenGearLoot(false);
    session.setDailyResolution(null);
    session.setActiveGameMode('arena');
    session.setScreen('playing');

    const curProfile = profileRef.current;
    const clearedForRun = devClearedMaps ?? curProfile.clearedMaps;
    // Dev/bot only: `?map=<id>` plays any map regardless of unlocks.
    const map = getMap(overrideMapId ?? resolveTargetMapId(launch, curProfile.selectedMap));
    const hostsCityOfTheDay = map.id === CITY_OF_THE_DAY_MAP;
    const activePacts = clearedForRun.includes(map.id) ? (curProfile.selectedPactsByMap[map.id] ?? []) : [];
    const config: StartRunConfig = {
      mapId: map.id,
      clearedMaps: clearedForRun,
      cosmetic: curProfile.equippedCosmetic,
      lang: curProfile.lang,
      citySlug: hostsCityOfTheDay ? launch.city.slug : map.id,
      cityName: hostsCityOfTheDay ? launch.city.name : map.cityName,
      citySeed: hostsCityOfTheDay ? launch.citySeed : launch.citySeed + map.order * MAP_SEED_STRIDE,
      reduceShake: curProfile.reduceShake,
      autoUpgrade: curProfile.autoUpgrade,
      metaLevels: curProfile.metaLevels,
      freeMandate: curProfile.freeMandate && clearedForRun.includes(FREE_MANDATE_UNLOCK_MAP),
      startingWeapon: resolveStarterWeapon(curProfile.selectedStarter, clearedForRun),
      activePacts,
      earnedMedals: [...earnedMedalsRef.current],
      gearPerks: computeArenaGearPerks(curProfile.equippedGear, curProfile.ownedGear),
      equippedGear: curProfile.equippedGear,
    };
    engine.launchArena(config);
  };

  /** First entry into a map's Act II plays its short story prologue once, then starts the Mandate. */
  const startArenaWithPrologue = (mapIdOverride?: MapId) => {
    const curProfile = profileRef.current;
    const targetMapId = mapIdOverride ?? resolveTargetMapId(launch, curProfile.selectedMap);
    const needsPrologue =
      !isBotOrDevMap &&
      !curProfile.seenPrologues.includes(targetMapId) &&
      !(devClearedMaps ?? curProfile.clearedMaps).includes(targetMapId);
    if (needsPrologue) {
      soundEngine.unlock(true);
      session.setExpeditionSummary(null);
      session.setPaused(false);
      session.setPrologueMapId(targetMapId);
      return;
    }
    startRun(mapIdOverride);
  };

  const finishPrologue = () => {
    const mapId = session.prologueMapId;
    session.setPrologueMapId(null);
    if (!mapId) return;
    updateProfile((prev) => ({
      ...prev,
      selectedMap: mapId,
      seenPrologues: prev.seenPrologues.includes(mapId) ? prev.seenPrologues : [...prev.seenPrologues, mapId],
    }));
    session.setSelectedAct('arena');
    startRun(mapId);
  };

  /** Seamless 8-Act Campaign launcher: enters Act I Expedition first if Arena isn't unlocked on target map yet. */
  const startSelectedCampaignMap = (mapIdOverride?: MapId) => {
    const curProfile = profileRef.current;
    const targetMapId = mapIdOverride ?? resolveTargetMapId(launch, curProfile.selectedMap);
    const arenaReady =
      isBotOrDevMap ||
      isArenaUnlocked(targetMapId, {
        clearedMaps: devClearedMaps ?? curProfile.clearedMaps,
        clearedExpeditions: curProfile.clearedExpeditions,
      });
    if (!arenaReady) {
      session.setSelectedAct('expedition');
      startExpedition(targetMapId);
    } else {
      session.setSelectedAct('arena');
      startArenaWithPrologue(mapIdOverride);
    }
  };

  const startDailyRun = () => {
    activeRunModeRef.current = 'daily';
    soundEngine.unlock();
    soundEngine.playUiClick();
    haptics.trigger('tap');
    countRunStarted();
    clearRunModals();
    session.setChapterReady(true);
    session.setDailyResolution(null);
    closeDailyLeaderboard();
    session.setActiveGameMode('arena');
    session.setScreen('playing');

    const curProfile = profileRef.current;
    const map = getMap(dailyChallenge.mapId);
    const isPractice = hasPlayedDailyToday(dailyChallenge.dayKey);
    track('daily_started', {
      day: dailyChallenge.dayKey,
      map: map.id,
      starter: dailyChallenge.startingWeapon,
      twists: dailyChallenge.twists.join(','),
      practice: isPractice,
    });

    const config: StartRunConfig = {
      mapId: map.id,
      clearedMaps: [],
      cosmetic: curProfile.equippedCosmetic,
      lang: curProfile.lang,
      citySlug: map.id,
      cityName: map.cityName,
      citySeed: dailyChallenge.seed,
      reduceShake: curProfile.reduceShake,
      autoUpgrade: curProfile.autoUpgrade,
      metaLevels: curProfile.metaLevels,
      freeMandate: false,
      startingWeapon: dailyChallenge.startingWeapon,
      activePacts: [],
      earnedMedals: [...earnedMedalsRef.current],
      equippedGear: curProfile.equippedGear,
      daily: {
        dayKey: dailyChallenge.dayKey,
        seed: dailyChallenge.seed,
        twists: dailyChallenge.twists,
        durationSec: dailyChallenge.durationSec,
        isPractice,
      },
    };
    engine.launchArena(config);
  };

  /** "Restart" in the pause menu: same act, same kind of run. */
  const restartRun = () => {
    if (activeGameMode === 'expedition') startExpedition();
    else if (activeRunModeRef.current === 'daily') startDailyRun();
    else startRun();
  };

  const resumeSuspendedRun = () => {
    const { suspendedRun } = session;
    if (!suspendedRun) return;
    soundEngine.unlock(true);
    soundEngine.playUiClick();
    haptics.trigger('tap');
    const { mode, mapId } = suspendedRun;
    const sceneAlive = engine.isSceneAlive(mode);

    session.setSuspendedRun(null);
    if (sceneAlive) {
      session.setChapterReady(true);
      session.setActiveGameMode(mode);
      session.setPaused(false);
      session.setScreen('playing');
      emitPause(mode, false);
    } else if (mode === 'expedition') {
      startExpedition(mapId);
    } else {
      startRun(mapId);
    }
  };

  /** "Back to Title" in the pause menu: pauses the scene and remembers the run so the Title can continue it. */
  const suspendRunToTitle = () => {
    if (activeGameMode === 'expedition') {
      emitPause('expedition', true);
      const expSnap = getExpeditionHudSnapshot();
      const m = getMap(expSnap?.mapId ?? profileRef.current.selectedMap);
      const tierIdx = expSnap?.tierIndex ?? 1;
      session.setSuspendedRun({
        mode: 'expedition',
        mapId: m.id,
        labelPt: `Mapa ${m.order} • ${m.cityName} • Ato I • Terraço ${tierIdx}/4`,
        labelEn: `Map ${m.order} • ${m.cityName} • Act I • Terrace ${tierIdx}/4`,
      });
    } else {
      emitPause('arena', true);
      const arenaSnap = getHudSnapshot();
      const m = getMap(arenaSnap?.mapId ?? profileRef.current.selectedMap);
      const pct = Math.round(arenaSnap?.solarpunkPct ?? 0);
      session.setSuspendedRun({
        mode: 'arena',
        mapId: m.id,
        labelPt: `Mapa ${m.order} • ${m.cityName} • Ato II • ${pct}%`,
        labelEn: `Map ${m.order} • ${m.cityName} • Act II • ${pct}%`,
      });
    }
    session.setHasUnseenGearLoot(false);
    session.setExpBlessingModal(null);
    session.setPaused(false);
    session.setScreen('title');
  };

  const handlePauseToggle = useCallback(
    (nextPaused: boolean) => {
      haptics.trigger('tap');
      setPaused(nextPaused);
      emitPause(activeGameMode, nextPaused);
    },
    [activeGameMode, setPaused],
  );
  const pauseFromHud = useCallback(() => handlePauseToggle(true), [handlePauseToggle]);

  // The victory card's "Next map" button: once the finished run lands on the summary, start the next map (Act I first if needed).
  useEffect(() => {
    if (session.autoStart > 0) startSelectedCampaignMap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.autoStart]);

  return {
    startExpedition,
    startRun,
    startArenaWithPrologue,
    finishPrologue,
    startSelectedCampaignMap,
    startDailyRun,
    restartRun,
    resumeSuspendedRun,
    suspendRunToTitle,
    handlePauseToggle,
    pauseFromHud,
  };
}

export type RunLifecycle = ReturnType<typeof useRunLifecycle>;
