import { useCallback, useRef, useState } from 'react';
import type { MapId } from '../data/maps';
import type { RewardChip } from '../data/rewards';
import type { ChoiceModalPayload, RelicModalPayload, RunSummary } from '../game/types';
import type { ExpeditionBlessingModalPayload, ExpeditionSummary, GameMode } from '../game/expedition/types';
import type { DailyRunResolution } from '../services/dailyService';
import { isArenaUnlocked, type PlayerProfile } from '../services/storage';

export type ScreenState = 'title' | 'playing' | 'gameover';

/** A run left from the pause menu; the Title Screen offers to continue it. */
export interface SuspendedRun {
  mode: GameMode;
  mapId: MapId;
  labelPt: string;
  labelEn: string;
}

/**
 * Screen + in-run state shared by the gameBus bridge (useGameBridge) and the run actions (useRunLifecycle).
 * Plain useState pairs: the hooks that consume it decide when each piece changes.
 */
export function useRunSession(profile: PlayerProfile, isBotOrDevMap: boolean) {
  const [screen, setScreen] = useState<ScreenState>('title');
  const [activeGameMode, setActiveGameMode] = useState<GameMode>('arena');
  const [paused, setPaused] = useState(false);
  const [suspendedRun, setSuspendedRun] = useState<SuspendedRun | null>(null);
  const [selectedAct, setSelectedAct] = useState<GameMode>(() => {
    if (isBotOrDevMap) return 'arena';
    return isArenaUnlocked(profile.selectedMap, profile) ? 'arena' : 'expedition';
  });
  const [heroicExpedition, setHeroicExpedition] = useState(false);
  /** Map whose Act I → Act II story prologue comic is on screen (shown once, before the first Mandate run). */
  const [prologueMapId, setPrologueMapId] = useState<MapId | null>(null);

  const [choice, setChoice] = useState<ChoiceModalPayload | null>(null);
  const [relicModal, setRelicModal] = useState<RelicModalPayload | null>(null);
  const [victorySummary, setVictorySummary] = useState<RunSummary | null>(null);
  /** Rewards earned by this clear (first clear only), revealed one chip at a time on the victory card. */
  const [victoryRewards, setVictoryRewards] = useState<RewardChip[]>([]);
  const [expeditionSummary, setExpeditionSummary] = useState<ExpeditionSummary | null>(null);
  const [expBlessingModal, setExpBlessingModal] = useState<ExpeditionBlessingModalPayload | null>(null);
  const [chapterReady, setChapterReady] = useState(true);
  const [hasUnseenGearLoot, setHasUnseenGearLoot] = useState(false);

  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [prevBestBeforeRun, setPrevBestBeforeRun] = useState(0);
  const [dailyResolution, setDailyResolution] = useState<DailyRunResolution | null>(null);

  /** "Next map" on the victory card: finish this run, then start the next map straight away. */
  const autoNextRef = useRef(false);
  const armAutoNext = useCallback(() => {
    autoNextRef.current = true;
  }, []);
  const consumeAutoNext = useCallback(() => {
    if (!autoNextRef.current) return false;
    autoNextRef.current = false;
    return true;
  }, []);
  /** Bumped by the "Next map" flow; useRunLifecycle starts the next map when it changes. */
  const [autoStart, setAutoStart] = useState(0);

  return {
    screen,
    setScreen,
    activeGameMode,
    setActiveGameMode,
    paused,
    setPaused,
    suspendedRun,
    setSuspendedRun,
    selectedAct,
    setSelectedAct,
    heroicExpedition,
    setHeroicExpedition,
    prologueMapId,
    setPrologueMapId,
    choice,
    setChoice,
    relicModal,
    setRelicModal,
    victorySummary,
    setVictorySummary,
    victoryRewards,
    setVictoryRewards,
    expeditionSummary,
    setExpeditionSummary,
    expBlessingModal,
    setExpBlessingModal,
    chapterReady,
    setChapterReady,
    hasUnseenGearLoot,
    setHasUnseenGearLoot,
    summary,
    setSummary,
    prevBestBeforeRun,
    setPrevBestBeforeRun,
    dailyResolution,
    setDailyResolution,
    armAutoNext,
    consumeAutoNext,
    autoStart,
    setAutoStart,
  };
}

export type RunSession = ReturnType<typeof useRunSession>;
