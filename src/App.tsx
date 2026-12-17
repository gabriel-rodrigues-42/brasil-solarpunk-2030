import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyCap, isTypingTarget } from './components/KeyCap';
import { ComicModal } from './components/ComicModal';
import type Phaser from 'phaser';
import { Trophy, ArrowRight, Gift } from 'lucide-react';
import {
  MAP_REWARDS,
  STARTER_WEAPONS,
  isStarterWeaponId,
  resolveStarterWeapon,
  type RewardChip,
  type StarterWeaponId,
} from './data/rewards';
import { useUiScale, type UiSize } from './services/uiScale';
import { gameBus } from './game/eventBus';
import type { ChoiceModalPayload, RelicModalPayload, RunSummary, StartRunConfig } from './game/types';
import { getTodayKey, isArenaUnlocked, loadProfile, saveProfile, type PlayerProfile } from './services/storage';
import { soundEngine } from './services/audio';
import { haptics } from './services/haptics';
import { useGamepadUiNavigation } from './services/gamepadUi';
import { toggleAppFullscreen } from './services/desktopBridge';
import { track } from './services/analytics';
import { TitleScreen } from './components/TitleScreen';
import { getMap, ENDING_PANELS, MAP_LADDER, type MapId } from './data/maps';
import { getPlayerKey, recordRun, syncPending } from './services/runHistory';
import {
  GEAR_BY_ID,
  MAX_GEAR_LEVEL,
  computeArenaGearPerks,
  computeExpeditionStats,
  getGearUpgradeCost,
  type EquippedGearMap,
  type GearSlot,
} from './data/gear';
import { getExpedition } from './data/expeditions';
import type {
  ExpeditionBlessingModalPayload,
  ExpeditionSkillId,
  ExpeditionSummary,
  GameMode,
  StartExpeditionConfig,
} from './game/expedition/types';
import { clearExpeditionHudSnapshot, getExpeditionHudSnapshot } from './game/expeditionHudStore';
import { getHudSnapshot } from './game/hudStore';
import { HeroPortraitBadge } from './components/GameIcons';
import { LAWS_BY_ID, type LawId } from './data/laws';
import type { WeaponId } from './data/weapons';
import type { RelicId } from './data/relics';
import type { CosmeticId } from './data/cosmetics';
import { META_UPGRADES, getMetaUpgradeCost, isMetaUpgradeUnlocked, type MetaUpgradeId } from './data/metaUpgrades';
import { MEDALS_BY_ID, type MedalDef, type MedalId } from './data/medals';
import { crownsText, pactBonusPct, type PactId } from './data/pacts';
import { getDailyCitySeed, parseChallengeFromUrl } from './data/dailyCities';
import { DAILY_DAY_RE, getDailyChallengeForDay, getDailyDayKey } from './data/dailyChallenge';
import {
  fetchDailyLeaderboard,
  getLocalDailyAttempt,
  hasPlayedDailyToday,
  onDailyChange,
  resolveFinishedDailyRun,
  retryPendingDailySubmissions,
  type DailyRunResolution,
  type LocalDailyAttempt,
} from './services/dailyService';

const GameHud = lazy(() => import('./components/GameHud').then((m) => ({ default: m.GameHud })));
const ChoiceModal = lazy(() => import('./components/ChoiceModal').then((m) => ({ default: m.ChoiceModal })));
const RelicModal = lazy(() => import('./components/RelicModal').then((m) => ({ default: m.RelicModal })));
const PauseModal = lazy(() => import('./components/PauseModal').then((m) => ({ default: m.PauseModal })));
const GameOverModal = lazy(() => import('./components/GameOverModal').then((m) => ({ default: m.GameOverModal })));
const CivicHubModal = lazy(() => import('./components/CivicHubModal').then((m) => ({ default: m.CivicHubModal })));
const HowToPlayModal = lazy(() => import('./components/HowToPlayModal').then((m) => ({ default: m.HowToPlayModal })));
const RunHistoryModal = lazy(() =>
  import('./components/RunHistoryModal').then((m) => ({ default: m.RunHistoryModal })),
);
const DailyLeaderboardModal = lazy(() =>
  import('./components/DailyLeaderboardModal').then((m) => ({ default: m.DailyLeaderboardModal })),
);
const ExpeditionHud = lazy(() => import('./components/ExpeditionHud').then((m) => ({ default: m.ExpeditionHud })));
const GearShowcaseModal = lazy(() =>
  import('./components/GearShowcaseModal').then((m) => ({ default: m.GearShowcaseModal })),
);
const ExpeditionResultModal = lazy(() =>
  import('./components/ExpeditionResultModal').then((m) => ({ default: m.ExpeditionResultModal })),
);
const StoryPrologue = lazy(() => import('./components/StoryPrologue').then((m) => ({ default: m.StoryPrologue })));
const ExpeditionBlessingModal = lazy(() =>
  import('./components/ExpeditionBlessingModal').then((m) => ({ default: m.ExpeditionBlessingModal })),
);

type ScreenState = 'title' | 'playing' | 'gameover';

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const gameBootingRef = useRef(false);
  const warmupCancelRef = useRef<(() => void) | null>(null);
  const sceneReadyRef = useRef(false);
  const activePhaserModeRef = useRef<GameMode | null>(null);
  const pendingStartConfigRef = useRef<StartRunConfig | null>(null);
  const pendingExpeditionConfigRef = useRef<StartExpeditionConfig | null>(null);
  const [engineReady, setEngineReady] = useState(false);

  const isBotOrDevMap = useMemo(() => {
    const q = new URLSearchParams(location.search);
    return q.has('mute') || (import.meta.env.DEV && q.has('map'));
  }, []);

  const { city, challenge } = useMemo(() => parseChallengeFromUrl(), []);
  const citySeed = useMemo(() => getDailyCitySeed(), []);
  // Dev/bot only: `?cleared=goiania,river` previews unlocks on TitleScreen and applies ladder rewards in runs.
  const devClearedMaps = useMemo<MapId[] | null>(() => {
    if (!import.meta.env.DEV) return null;
    const raw = new URLSearchParams(location.search).get('cleared');
    if (raw === null) return null;
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter((s): s is MapId => s.length > 0 && getMap(s).id === s);
  }, []);

  const [profile, setProfile] = useState<PlayerProfile>(() => {
    const p = loadProfile(devClearedMaps ?? []);
    soundEngine.setMusicVolume(p.musicVolume);
    soundEngine.setSfxVolume(p.sfxVolume);
    soundEngine.setMuted(p.muted);
    haptics.setEnabled(p.hapticsEnabled);
    return p;
  });

  const [screen, setScreen] = useState<ScreenState>('title');
  const [suspendedRun, setSuspendedRun] = useState<{
    mode: GameMode;
    mapId: MapId;
    labelPt: string;
    labelEn: string;
  } | null>(null);
  const gamepadActive = useGamepadUiNavigation(screen === 'playing');

  useEffect(() => {
    const onF11 = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        void toggleAppFullscreen();
      }
    };
    window.addEventListener('keydown', onF11);
    return () => window.removeEventListener('keydown', onF11);
  }, []);
  const [paused, setPaused] = useState(false);
  const [choice, setChoice] = useState<ChoiceModalPayload | null>(null);
  const [relicModal, setRelicModal] = useState<RelicModalPayload | null>(null);
  const [victorySummary, setVictorySummary] = useState<RunSummary | null>(null);
  /** Rewards earned by this clear (first clear only), revealed one chip at a time on the victory card. */
  const [victoryRewards, setVictoryRewards] = useState<RewardChip[]>([]);
  const [revealed, setRevealed] = useState(0);
  /** "Next map" on the victory card: finish this run, then start the next map straight away. */
  const autoNextRef = useRef(false);
  /** Bumped by the "Next map" flow; an effect further down starts the next map when it changes. */
  const [autoStart, setAutoStart] = useState(0);
  // Reset the reward reveal as soon as the victory card closes (state adjustment during render, no extra effect pass).
  if (!victorySummary && revealed !== 0) setRevealed(0);
  useEffect(() => {
    if (!victorySummary) return;
    const timers = victoryRewards.map((_, i) =>
      window.setTimeout(
        () => {
          setRevealed(i + 1);
          soundEngine.playGratitudeBurst();
        },
        500 + i * 420,
      ),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [victorySummary, victoryRewards]);

  // Victory modal keys: Enter finishes & shares, O starts the Prorrogação.
  useEffect(() => {
    if (!victorySummary) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || isTypingTarget(e)) return;
      if (e.key === 'Enter') {
        setVictorySummary(null);
        gameBus.emit('cmd:finish_victory');
      } else if (e.key === 'o' || e.key === 'O') {
        setVictorySummary(null);
        gameBus.emit('cmd:continue_endless');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [victorySummary]);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [prevBestBeforeRun, setPrevBestBeforeRun] = useState(0);
  const [civicHubOpen, setCivicHubOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [dailyLeaderboardOpen, setDailyLeaderboardOpen] = useState(false);
  const [dailyResolution, setDailyResolution] = useState<DailyRunResolution | null>(null);
  const activeRunModeRef = useRef<'campaign' | 'daily'>('campaign');
  const [activeGameMode, setActiveGameMode] = useState<GameMode>('arena');
  const [selectedAct, setSelectedAct] = useState<GameMode>(() => {
    if (isBotOrDevMap) return 'arena';
    return isArenaUnlocked(profile.selectedMap, profile) ? 'arena' : 'expedition';
  });
  const [gearModalOpen, setGearModalOpen] = useState(false);
  const [hasUnseenGearLoot, setHasUnseenGearLoot] = useState(false);
  const [expeditionSummary, setExpeditionSummary] = useState<ExpeditionSummary | null>(null);
  const [expBlessingModal, setExpBlessingModal] = useState<ExpeditionBlessingModalPayload | null>(null);
  const [heroicExpedition, setHeroicExpedition] = useState(false);
  /** Map whose Act I → Act II story prologue comic is on screen (shown once, before the first Mandate run). */
  const [prologueMapId, setPrologueMapId] = useState<MapId | null>(null);

  // Daily Challenge day key (rolls over at midnight America/Sao_Paulo; dev `?dailyDay=YYYY-MM-DD` override)
  const devDailyDay = useMemo(() => {
    if (!import.meta.env.DEV) return null;
    const raw = new URLSearchParams(location.search).get('dailyDay');
    return raw && DAILY_DAY_RE.test(raw) ? raw : null;
  }, []);
  const [dailyDayKey, setDailyDayKey] = useState<string>(() => devDailyDay ?? getDailyDayKey());
  const dailyChallenge = useMemo(() => getDailyChallengeForDay(dailyDayKey), [dailyDayKey]);
  const [dailyAttempt, setDailyAttempt] = useState<LocalDailyAttempt | null>(() => getLocalDailyAttempt(dailyDayKey));

  useEffect(() => {
    if (devDailyDay) return;
    const id = window.setInterval(() => {
      const next = getDailyDayKey();
      setDailyDayKey((cur) => (cur === next ? cur : next));
    }, 30_000);
    return () => window.clearInterval(id);
  }, [devDailyDay]);

  // Re-read the local attempt when the day rolls over (state adjustment during render instead of an effect).
  const [dailyAttemptDay, setDailyAttemptDay] = useState(dailyDayKey);
  if (dailyAttemptDay !== dailyDayKey) {
    setDailyAttemptDay(dailyDayKey);
    setDailyAttempt(getLocalDailyAttempt(dailyDayKey));
  }
  useEffect(() => onDailyChange(() => setDailyAttempt(getLocalDailyAttempt(dailyDayKey))), [dailyDayKey]);

  // Medal toast queue (compact in-run banner in GameHud) + atomic refs so medals never double-award.
  const [medalToast, setMedalToast] = useState<MedalDef | null>(null);
  const medalToastQueueRef = useRef<MedalDef[]>([]);
  const medalToastTimerRef = useRef<number | null>(null);
  const profileRef = useRef(profile);
  // Latest-value ref read by Phaser bus handlers and async callbacks; it must be current during the same render
  // pass (child effects run before any parent effect could sync it), and updateProfile also writes it eagerly.
  // eslint-disable-next-line react-hooks/refs -- intentional latest-value ref, see above
  profileRef.current = profile;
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
      }, 3800);
    };
    pump();
  }, []);

  useEffect(() => {
    return () => {
      if (medalToastTimerRef.current !== null) window.clearTimeout(medalToastTimerRef.current);
    };
  }, []);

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

  const updateProfile = useCallback((updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      profileRef.current = next;
      saveProfile(next);
      return next;
    });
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
    [grantMedal, updateProfile],
  );

  const resolveTargetMapId = useCallback((selected: MapId): MapId => {
    const devMap = import.meta.env.DEV ? new URLSearchParams(location.search).get('map') : null;
    return getMap(devMap ?? selected).id;
  }, []);

  /** Lazy-loads the Phaser chunk and boots BootScene (or switches/re-arms mode cleanly if already booted). */
  const ensureGame = useCallback((mapId: MapId, targetMode: GameMode = 'arena') => {
    if (gameRef.current) {
      const targetKey = targetMode === 'expedition' ? 'ExpeditionScene' : 'ArenaScene';
      const isSceneAlive = gameRef.current.scene.isActive(targetKey);
      if (activePhaserModeRef.current !== targetMode || !isSceneAlive) {
        sceneReadyRef.current = false;
        void import('./game/createGame').then(({ switchGameMode }) => {
          if (!gameRef.current) return;
          switchGameMode(gameRef.current, targetMode, pendingExpeditionConfigRef.current ?? undefined);
          pendingExpeditionConfigRef.current = null;
        });
      } else {
        // Same scene is already active: guarantee pending start configs are never silently dropped!
        sceneReadyRef.current = true;
        setEngineReady(true);
        if (targetMode === 'expedition' && pendingExpeditionConfigRef.current) {
          const cfg = pendingExpeditionConfigRef.current;
          pendingExpeditionConfigRef.current = null;
          gameBus.emit('exp:cmd_start', cfg);
        } else if (targetMode === 'arena' && pendingStartConfigRef.current) {
          const cfg = pendingStartConfigRef.current;
          pendingStartConfigRef.current = null;
          gameBus.emit('cmd:start', cfg);
        }
      }
      return;
    }
    if (gameBootingRef.current || !containerRef.current) return;
    gameBootingRef.current = true;
    if (warmupCancelRef.current) {
      warmupCancelRef.current();
      warmupCancelRef.current = null;
    }
    void import('./game/createGame')
      .then(({ createSolarpunkGame }) => {
        if (!containerRef.current || gameRef.current) return;
        gameRef.current = createSolarpunkGame(containerRef.current, mapId, targetMode, profileRef.current.worldZoom);
      })
      .catch(() => {
        gameBootingRef.current = false;
      });
  }, []);

  /** After Title Screen hero paints, quietly warm up Phaser + current map art during idle time. */
  const scheduleWarmup = useCallback(() => {
    if (gameRef.current || gameBootingRef.current || warmupCancelRef.current !== null) return;
    const mapId = resolveTargetMapId(profile.selectedMap);
    const run = () => {
      warmupCancelRef.current = null;
      ensureGame(mapId, selectedAct);
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(run, { timeout: 2500 });
      warmupCancelRef.current = () => w.cancelIdleCallback?.(id);
    } else {
      const id = window.setTimeout(run, 2200);
      warmupCancelRef.current = () => window.clearTimeout(id);
    }
  }, [ensureGame, profile.selectedMap, resolveTargetMapId, selectedAct]);

  useEffect(() => {
    return () => {
      warmupCancelRef.current?.();
      warmupCancelRef.current = null;
      gameRef.current?.destroy(true);
      gameRef.current = null;
      gameBootingRef.current = false;
    };
  }, []);

  useEffect(() => {
    const unsubs = [
      gameBus.on('mode:ready', (mode) => {
        activePhaserModeRef.current = mode;
        sceneReadyRef.current = true;
        setEngineReady(true);
        if (mode === 'arena' && pendingStartConfigRef.current) {
          const cfg = pendingStartConfigRef.current;
          pendingStartConfigRef.current = null;
          gameBus.emit('cmd:start', cfg);
        } else if (mode === 'expedition' && pendingExpeditionConfigRef.current) {
          const cfg = pendingExpeditionConfigRef.current;
          pendingExpeditionConfigRef.current = null;
          gameBus.emit('exp:cmd_start', cfg);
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
          if (activePhaserModeRef.current === 'expedition') gameBus.emit('exp:cmd_pause', next);
          else gameBus.emit('cmd:pause', next);
          return next;
        });
      }),
      gameBus.on('exp:modal_blessing', (payload) => {
        setExpBlessingModal(payload);
      }),
      gameBus.on('exp:complete', (res) => {
        const firstClear = !profileRef.current.clearedExpeditions.includes(res.mapId);
        const expDef = getExpedition(res.mapId);
        const heroicMult = res.heroic ? 2 : 1;
        const bonusShards =
          (firstClear ? expDef.clearReward.solarShards : Math.round(expDef.clearReward.solarShards * 0.5)) * heroicMult;
        const bonusGrat = firstClear
          ? expDef.clearReward.metaGratitude
          : Math.round(expDef.clearReward.metaGratitude * 0.5);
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
          const next = getMap(vic.mapId).nextMap;
          const prevCrowns = prev.mapCrowns[vic.mapId] ?? 0;
          const mapCrowns =
            earnedCrowns > prevCrowns ? { ...prev.mapCrowns, [vic.mapId]: earnedCrowns } : prev.mapCrowns;
          return {
            ...prev,
            clearedMaps,
            selectedMap: next ?? prev.selectedMap,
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
        setSummary(runSummary);
        setScreen('gameover');
        if (autoNextRef.current) {
          autoNextRef.current = false;
          window.setTimeout(() => setAutoStart((n) => n + 1), 0);
        }
        recordRun(runSummary, runSummary.mapId);

        if (runSummary.isDaily) {
          setDailyResolution(null);
          void resolveFinishedDailyRun(runSummary, profileRef.current.dailyNicknameSeed).then((res) => {
            setDailyResolution(res);
          });
          // Daily runs do NOT change campaign unlocks, clearedMaps, bestScore, crowns, or clear medals.
          updateProfile((prev) => ({
            ...prev,
            totalProblemsFixed: prev.totalProblemsFixed + runSummary.problemsFixed,
            metaGratitude: prev.metaGratitude + runSummary.metaGratitudeAwarded,
          }));
          return;
        }

        const clearedThisRun = runSummary.isVictoryEnd || runSummary.reachedSolarpunk100;
        const earnedCrowns = clearedThisRun ? runSummary.activePacts.length : 0;
        updateProfile((prev) => {
          const prevCrowns = prev.mapCrowns[runSummary.mapId] ?? 0;
          const mapCrowns =
            earnedCrowns > prevCrowns ? { ...prev.mapCrowns, [runSummary.mapId]: earnedCrowns } : prev.mapCrowns;
          return {
            ...prev,
            bestScore: Math.max(prev.bestScore, runSummary.score),
            bestSolarpunkPct: Math.max(prev.bestSolarpunkPct, Math.round(runSummary.solarpunkPct)),
            totalProblemsFixed: prev.totalProblemsFixed + runSummary.problemsFixed,
            metaGratitude: prev.metaGratitude + runSummary.metaGratitudeAwarded,
            mapCrowns,
          };
        });
        evaluateClearAndEndMedals(runSummary, clearedThisRun);
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [devClearedMaps, evaluateClearAndEndMedals, grantMedal, isBotOrDevMap, updateProfile]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        screen !== 'playing' ||
        choice ||
        relicModal ||
        victorySummary ||
        expeditionSummary ||
        expBlessingModal ||
        gearModalOpen ||
        civicHubOpen ||
        howToPlayOpen ||
        prologueMapId
      )
        return;
      // Typing "p" in the feedback box must not resume the game.
      if (isTypingTarget(e) && e.key !== 'Escape') return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        setPaused((prev) => {
          const next = !prev;
          if (activeGameMode === 'expedition') gameBus.emit('exp:cmd_pause', next);
          else gameBus.emit('cmd:pause', next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    choice,
    relicModal,
    victorySummary,
    expeditionSummary,
    expBlessingModal,
    gearModalOpen,
    civicHubOpen,
    howToPlayOpen,
    prologueMapId,
    activeGameMode,
  ]);

  const effectiveClearedMaps = devClearedMaps ?? profile.clearedMaps;
  const effectiveStarter = resolveStarterWeapon(profile.selectedStarter, effectiveClearedMaps);
  const currentMapArenaUnlocked =
    isBotOrDevMap ||
    isArenaUnlocked(profile.selectedMap, {
      clearedMaps: effectiveClearedMaps,
      clearedExpeditions: profile.clearedExpeditions,
    });

  const startExpedition = (overrideMapId?: MapId) => {
    soundEngine.unlock(true);
    soundEngine.playUiClick();
    haptics.trigger('tap');
    setSuspendedRun(null);
    clearExpeditionHudSnapshot();
    setChoice(null);
    setRelicModal(null);
    setVictorySummary(null);
    setExpeditionSummary(null);
    setExpBlessingModal(null);
    setHasUnseenGearLoot(false);
    setSummary(null);
    setPaused(false);
    setActiveGameMode('expedition');
    setScreen('playing');

    const curProfile = profileRef.current;
    const mapId = overrideMapId ?? resolveTargetMapId(curProfile.selectedMap);
    const canHeroic = isArenaUnlocked(mapId, {
      clearedMaps: devClearedMaps ?? curProfile.clearedMaps,
      clearedExpeditions: curProfile.clearedExpeditions,
    });
    const expCfg: StartExpeditionConfig = {
      mapId,
      lang: curProfile.lang,
      cosmetic: curProfile.equippedCosmetic,
      reduceShake: curProfile.reduceShake,
      equippedGear: curProfile.equippedGear,
      ownedGear: curProfile.ownedGear,
      heroLevel: curProfile.expeditionLevel,
      heroXp: curProfile.expeditionXp,
      playerKey: getPlayerKey(),
      nicknameSeed: curProfile.dailyNicknameSeed,
      heroic: heroicExpedition && canHeroic,
    };

    if (sceneReadyRef.current && activePhaserModeRef.current === 'expedition') {
      gameBus.emit('exp:cmd_start', expCfg);
    } else {
      pendingExpeditionConfigRef.current = expCfg;
      ensureGame(mapId, 'expedition');
    }
  };

  const startRun = (overrideMapId?: MapId) => {
    activeRunModeRef.current = 'campaign';
    soundEngine.unlock(true);
    soundEngine.playUiClick();
    haptics.trigger('tap');
    setSuspendedRun(null);
    setPrevBestBeforeRun(profile.bestScore);
    updateProfile((p) => ({ ...p, runsStarted: (p.runsStarted ?? 0) + 1 }));
    setChoice(null);
    setRelicModal(null);
    setVictorySummary(null);
    setExpeditionSummary(null);
    setExpBlessingModal(null);
    setHasUnseenGearLoot(false);
    setSummary(null);
    setDailyResolution(null);
    setPaused(false);
    setActiveGameMode('arena');
    setScreen('playing');
    const curProfile = profileRef.current;
    const clearedForRun = devClearedMaps ?? curProfile.clearedMaps;
    // Dev/bot only: `?map=<id>` plays any map regardless of unlocks.
    const map = getMap(overrideMapId ?? resolveTargetMapId(curProfile.selectedMap));
    const isMap1 = map.id === 'goiania';
    const activePacts = clearedForRun.includes(map.id) ? (curProfile.selectedPactsByMap[map.id] ?? []) : [];
    const startConfig: StartRunConfig = {
      mapId: map.id,
      clearedMaps: clearedForRun,
      cosmetic: curProfile.equippedCosmetic,
      lang: curProfile.lang,
      // Map 1 hosts the "city of the day"; later maps have their own city.
      citySlug: isMap1 ? city.slug : map.id,
      cityName: isMap1 ? city.name : map.cityName,
      citySeed: isMap1 ? citySeed : citySeed + map.order * 7919,
      reduceShake: curProfile.reduceShake,
      autoUpgrade: curProfile.autoUpgrade,
      metaLevels: curProfile.metaLevels,
      freeMandate: curProfile.freeMandate && clearedForRun.includes('congress'),
      startingWeapon: resolveStarterWeapon(curProfile.selectedStarter, clearedForRun),
      activePacts,
      earnedMedals: [...earnedMedalsRef.current],
      gearPerks: computeArenaGearPerks(curProfile.equippedGear, curProfile.ownedGear),
    };
    if (sceneReadyRef.current && activePhaserModeRef.current === 'arena') {
      gameBus.emit('cmd:start', startConfig);
    } else {
      pendingStartConfigRef.current = startConfig;
      ensureGame(map.id, 'arena');
    }
  };

  /** First entry into a map's Act II plays its short story prologue once, then starts the Mandate. */
  const startArenaWithPrologue = (mapIdOverride?: MapId) => {
    const curProfile = profileRef.current;
    const targetMapId = mapIdOverride ?? resolveTargetMapId(curProfile.selectedMap);
    const needsPrologue =
      !isBotOrDevMap &&
      !curProfile.seenPrologues.includes(targetMapId) &&
      !(devClearedMaps ?? curProfile.clearedMaps).includes(targetMapId);
    if (needsPrologue) {
      soundEngine.unlock(true);
      setExpeditionSummary(null);
      setPaused(false);
      setPrologueMapId(targetMapId);
      return;
    }
    startRun(mapIdOverride);
  };

  const finishPrologue = () => {
    const mapId = prologueMapId;
    setPrologueMapId(null);
    if (!mapId) return;
    updateProfile((prev) => ({
      ...prev,
      selectedMap: mapId,
      seenPrologues: prev.seenPrologues.includes(mapId) ? prev.seenPrologues : [...prev.seenPrologues, mapId],
    }));
    setSelectedAct('arena');
    startRun(mapId);
  };

  /** Seamless 8-Act Campaign launcher: enters Act I Expedition first if Arena isn't unlocked on target map yet. */
  const startSelectedCampaignMap = (mapIdOverride?: MapId) => {
    const curProfile = profileRef.current;
    const targetMapId = mapIdOverride ?? resolveTargetMapId(curProfile.selectedMap);
    const effectiveCleared = devClearedMaps ?? curProfile.clearedMaps;
    const arenaReady =
      isBotOrDevMap ||
      isArenaUnlocked(targetMapId, {
        clearedMaps: effectiveCleared,
        clearedExpeditions: curProfile.clearedExpeditions,
      });
    if (!arenaReady) {
      setSelectedAct('expedition');
      startExpedition(targetMapId);
    } else {
      setSelectedAct('arena');
      startArenaWithPrologue(mapIdOverride);
    }
  };

  const startDailyRun = () => {
    activeRunModeRef.current = 'daily';
    soundEngine.unlock();
    soundEngine.playUiClick();
    haptics.trigger('tap');
    updateProfile((p) => ({ ...p, runsStarted: (p.runsStarted ?? 0) + 1 }));
    setChoice(null);
    setRelicModal(null);
    setVictorySummary(null);
    setSummary(null);
    setDailyResolution(null);
    setDailyLeaderboardOpen(false);
    setExpeditionSummary(null);
    setExpBlessingModal(null);
    setSuspendedRun(null);
    setPaused(false);
    setActiveGameMode('arena');
    setScreen('playing');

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

    const startConfig: StartRunConfig = {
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
      daily: {
        dayKey: dailyChallenge.dayKey,
        seed: dailyChallenge.seed,
        twists: dailyChallenge.twists,
        durationSec: dailyChallenge.durationSec,
        isPractice,
      },
    };
    if (sceneReadyRef.current && activePhaserModeRef.current === 'arena') {
      gameBus.emit('cmd:start', startConfig);
    } else {
      pendingStartConfigRef.current = startConfig;
      ensureGame(map.id, 'arena');
    }
  };

  const handleRerollDailyNickname = () => {
    soundEngine.playUiClick();
    haptics.trigger('tap');
    updateProfile((p) => ({
      ...p,
      dailyNicknameSeed: ((p.dailyNicknameSeed ?? 0) + 1) % 1_000_000,
    }));
  };
  // The victory card's "Next map" button: once the finished run lands on the summary, start the next map (Act I first if needed).
  useEffect(() => {
    if (autoStart > 0) startSelectedCampaignMap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  const toggleLang = () => {
    soundEngine.playUiClick();
    haptics.trigger('tap');
    const nextLang = profile.lang === 'pt' ? 'en' : 'pt';
    updateProfile((p) => ({ ...p, lang: nextLang }));
    gameBus.emit('cmd:set_lang', nextLang);
  };

  const toggleMute = () => {
    haptics.trigger('tap');
    const nextMuted = !profile.muted;
    soundEngine.setMuted(nextMuted);
    if (!nextMuted && screen === 'playing' && !paused && !victorySummary) {
      soundEngine.unlock();
      soundEngine.startMusic();
    }
    updateProfile((p) => ({ ...p, muted: nextMuted }));
  };

  const handleSetMusicVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    soundEngine.setMusicVolume(clamped);
    updateProfile((p) => ({ ...p, musicVolume: clamped }));
  };

  const handleSetSfxVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    soundEngine.setSfxVolume(clamped);
    updateProfile((p) => ({ ...p, sfxVolume: clamped }));
  };

  const toggleHaptics = () => {
    const nextEnabled = !profile.hapticsEnabled;
    haptics.setEnabled(nextEnabled);
    if (nextEnabled) haptics.trigger('tap');
    updateProfile((p) => ({ ...p, hapticsEnabled: nextEnabled }));
  };

  const toggleReduceShake = () => {
    haptics.trigger('tap');
    const next = !profile.reduceShake;
    updateProfile((p) => ({ ...p, reduceShake: next }));
    gameBus.emit('cmd:set_reduce_shake', next);
  };

  useUiScale(profile.uiSize);
  // Shared HUD prefs as CSS vars / data attributes so every HUD component and the Phaser
  // joystick read the same values: --hud-scale, --hud-opacity, <html data-hud-hand="right|left">.
  useEffect(() => {
    const el = document.documentElement;
    el.style.setProperty('--hud-scale', String(profile.hudScale));
    el.style.setProperty('--hud-opacity', String(profile.hudOpacity));
    el.dataset.hudHand = profile.hudHand;
    window.dispatchEvent(new Event('hudprefs'));
  }, [profile.hudScale, profile.hudOpacity, profile.hudHand]);
  useEffect(() => {
    // Registry keeps the value for scenes that start later (switchGameMode); the event updates live ones.
    gameRef.current?.registry.set('worldZoom', profile.worldZoom);
    gameBus.emit('cmd:set_world_zoom', profile.worldZoom);
  }, [profile.worldZoom]);
  const setDisplayPrefs = (
    patch: Partial<Pick<PlayerProfile, 'worldZoom' | 'hudScale' | 'hudHand' | 'hudOpacity'>>,
  ) => {
    updateProfile((p) => ({ ...p, ...patch }));
  };
  const setUiSize = (uiSize: UiSize) => {
    soundEngine.playUiClick();
    updateProfile((p) => ({ ...p, uiSize }));
  };

  const toggleFreeMandate = () => {
    soundEngine.playUiClick();
    haptics.trigger('tap');
    updateProfile((p) => ({ ...p, freeMandate: !p.freeMandate }));
  };

  const toggleCompactNotifs = () => {
    haptics.trigger('tap');
    updateProfile((p) => ({ ...p, compactNotifs: !p.compactNotifs, compactNotifsChosen: true }));
  };

  const toggleAutoUpgrade = useCallback(() => {
    soundEngine.playUiClick();
    haptics.trigger('tap');
    const next = !profileRef.current.autoUpgrade;
    updateProfile((p) => ({ ...p, autoUpgrade: next }));
    gameBus.emit('cmd:set_auto_upgrade', next);
  }, [updateProfile]);

  const handlePauseToggle = useCallback(
    (nextPaused: boolean) => {
      haptics.trigger('tap');
      setPaused(nextPaused);
      if (activeGameMode === 'expedition') gameBus.emit('exp:cmd_pause', nextPaused);
      else gameBus.emit('cmd:pause', nextPaused);
    },
    [activeGameMode],
  );

  const handleHudPause = useCallback(() => handlePauseToggle(true), [handlePauseToggle]);
  const handleArenaDash = useCallback(() => gameBus.emit('cmd:dash'), []);
  const handleArenaBuyHeal = useCallback(() => gameBus.emit('cmd:buy_heal'), []);
  const handleArenaBuyAlly = useCallback(() => gameBus.emit('cmd:buy_ally'), []);
  const handleArenaOpenLawShop = useCallback(() => gameBus.emit('cmd:open_law_shop'), []);
  const handleArenaTriggerMutirao = useCallback(() => gameBus.emit('cmd:trigger_mutirao'), []);
  const handleExpDash = useCallback(() => gameBus.emit('exp:cmd_dash'), []);
  const handleExpHeal = useCallback(() => gameBus.emit('exp:cmd_heal'), []);
  const handleExpSkill = useCallback((skillId: ExpeditionSkillId) => gameBus.emit('exp:cmd_skill', skillId), []);

  const handleEquipGear = (slot: GearSlot, gearId: string) => {
    haptics.trigger('tap');
    let nextEquipped: EquippedGearMap | null = null;
    updateProfile((prev) => {
      if (!prev.ownedGear.some((o) => o.id === gearId)) return prev;
      const equippedGear = { ...prev.equippedGear, [slot]: gearId };
      nextEquipped = equippedGear;
      gameBus.emit('exp:cmd_gear_updated', { equippedGear, ownedGear: prev.ownedGear });
      return { ...prev, equippedGear };
    });
    if (nextEquipped) {
      const stats = computeExpeditionStats(
        nextEquipped,
        profileRef.current.ownedGear,
        profileRef.current.expeditionLevel,
      );
      if (stats.activeSetBonus?.count === 4) {
        grantMedal('full_set_4pc', getMap(profileRef.current.selectedMap).order);
      }
    }
  };

  const handleUpgradeGear = (gearId: string) => {
    haptics.trigger('gratitude');
    updateProfile((prev) => {
      const def = GEAR_BY_ID[gearId];
      const item = prev.ownedGear.find((o) => o.id === gearId);
      if (!def || !item || item.level >= MAX_GEAR_LEVEL) return prev;
      const cost = getGearUpgradeCost(def, item.level);
      if (prev.solarShards < cost) return prev;
      const ownedGear = prev.ownedGear.map((o) => (o.id === gearId ? { ...o, level: o.level + 1 } : o));
      gameBus.emit('exp:cmd_gear_updated', { equippedGear: prev.equippedGear, ownedGear });
      return { ...prev, solarShards: prev.solarShards - cost, ownedGear };
    });
  };

  const handleOpenProposalLink = (lawId: LawId) => {
    updateProfile((prev) => ({
      ...prev,
      openedProposalAt: {
        ...prev.openedProposalAt,
        [lawId]: Date.now(),
      },
    }));
  };

  const handleMarkProposalRead = (lawId: LawId) => {
    if (profile.readProposalIds.includes(lawId)) return;
    const openedAt = profile.openedProposalAt[lawId];
    if (!openedAt || Date.now() - openedAt < 10_000) return;
    haptics.trigger('gratitude');
    const law = LAWS_BY_ID[lawId];
    updateProfile((prev) => ({
      ...prev,
      readProposalIds: [...prev.readProposalIds, lawId],
      realGoodDeeds: [
        {
          id: `read-${lawId}-${Date.now()}`,
          category: `read_${lawId}`,
          text: prev.lang === 'pt' ? `Li a proposta: ${law.title.pt}` : `Read proposal: ${law.title.en}`,
          createdAt: new Date().toISOString(),
        },
        ...prev.realGoodDeeds,
      ],
    }));
  };

  const handleLogGoodDeed = (category: string, text: string): boolean => {
    const today = getTodayKey();
    const usedToday = profile.deedCategoriesByDate[today] ?? [];
    // Anti-spam: max 2 real good deeds per calendar day AND 1 per category per day
    if (usedToday.length >= 2 || usedToday.includes(category)) return false;

    haptics.trigger('gratitude');
    updateProfile((prev) => ({
      ...prev,
      deedCategoriesByDate: {
        ...prev.deedCategoriesByDate,
        [today]: [...(prev.deedCategoriesByDate[today] ?? []), category],
      },
      realGoodDeeds: [
        {
          id: `deed-${Date.now()}`,
          category,
          text,
          createdAt: new Date().toISOString(),
        },
        ...prev.realGoodDeeds,
      ],
    }));
    return true;
  };

  const handleBuyMetaUpgrade = (id: MetaUpgradeId) => {
    const def = META_UPGRADES.find((u) => u.id === id);
    if (!def) return;
    if (!isMetaUpgradeUnlocked(def, effectiveClearedMaps)) return;
    const curLv = profile.metaLevels[id] ?? 0;
    if (curLv >= def.maxLevel) return;
    const cost = getMetaUpgradeCost(def, curLv);
    if (profile.metaGratitude < cost) return;

    soundEngine.playBuyHeal();
    haptics.trigger('gratitude');
    updateProfile((prev) => ({
      ...prev,
      metaGratitude: prev.metaGratitude - cost,
      metaLevels: {
        ...prev.metaLevels,
        [id]: curLv + 1,
      },
    }));
  };

  const handleTogglePact = (mapId: MapId, pactId: PactId) => {
    if (!effectiveClearedMaps.includes(mapId)) return;
    soundEngine.playUiClick();
    haptics.trigger('tap');
    updateProfile((prev) => {
      const cur = prev.selectedPactsByMap[mapId] ?? [];
      const next = cur.includes(pactId) ? cur.filter((p) => p !== pactId) : [...cur, pactId];
      const selectedPactsByMap = { ...prev.selectedPactsByMap };
      if (next.length > 0) selectedPactsByMap[mapId] = next;
      else delete selectedPactsByMap[mapId];
      return { ...prev, selectedPactsByMap };
    });
  };

  const handleEquipCosmetic = (id: CosmeticId) => {
    haptics.trigger('tap');
    updateProfile((prev) => ({ ...prev, equippedCosmetic: id }));
    gameBus.emit('cmd:set_cosmetic', id);
  };

  const resumeSuspendedRun = () => {
    if (!suspendedRun) return;
    soundEngine.unlock(true);
    soundEngine.playUiClick();
    haptics.trigger('tap');
    const { mode, mapId } = suspendedRun;
    const targetKey = mode === 'expedition' ? 'ExpeditionScene' : 'ArenaScene';
    const sceneAlive =
      Boolean(gameRef.current) &&
      activePhaserModeRef.current === mode &&
      Boolean(gameRef.current?.scene.isActive(targetKey));

    setSuspendedRun(null);
    if (sceneAlive) {
      setActiveGameMode(mode);
      setPaused(false);
      setScreen('playing');
      if (mode === 'expedition') gameBus.emit('exp:cmd_pause', false);
      else gameBus.emit('cmd:pause', false);
    } else if (mode === 'expedition') {
      startExpedition(mapId);
    } else {
      startRun(mapId);
    }
  };

  return (
    <div className="relative w-full app-viewport overflow-hidden bg-[#061511]">
      <div ref={containerRef} className="w-full h-full" />

      {screen === 'title' && (
        <TitleScreen
          lang={profile.lang}
          profile={profile}
          city={city}
          challenge={challenge}
          onToggleLang={toggleLang}
          onToggleMute={toggleMute}
          onChangeMusicVolume={handleSetMusicVolume}
          onChangeSfxVolume={handleSetSfxVolume}
          onToggleHaptics={toggleHaptics}
          onToggleAutoUpgrade={toggleAutoUpgrade}
          onToggleFreeMandate={toggleFreeMandate}
          onChangeDisplayPrefs={setDisplayPrefs}
          onPlay={() => startSelectedCampaignMap()}
          onPlayExpedition={() => startExpedition()}
          selectedAct={selectedAct}
          arenaUnlocked={currentMapArenaUnlocked}
          heroicExpedition={heroicExpedition && currentMapArenaUnlocked}
          onToggleHeroicExpedition={() => {
            soundEngine.playUiClick();
            haptics.trigger('tap');
            setHeroicExpedition((v) => !v);
          }}
          onSelectAct={(act) => {
            soundEngine.playUiClick();
            haptics.trigger('tap');
            setSelectedAct(act);
          }}
          onOpenGear={() => {
            soundEngine.playUiClick();
            haptics.trigger('tap');
            setGearModalOpen(true);
          }}
          onOpenCivicHub={() => {
            haptics.trigger('tap');
            setCivicHubOpen(true);
          }}
          onOpenHowToPlay={() => {
            haptics.trigger('tap');
            setHowToPlayOpen(true);
          }}
          onSelectMap={(id: MapId) => {
            haptics.trigger('tap');
            updateProfile((prev) => ({ ...prev, selectedMap: id }));
            const nextUnlocked =
              isBotOrDevMap ||
              isArenaUnlocked(id, {
                clearedMaps: effectiveClearedMaps,
                clearedExpeditions: profileRef.current.clearedExpeditions,
              });
            if (!nextUnlocked) setSelectedAct('expedition');
          }}
          clearedMaps={effectiveClearedMaps}
          selectedStarter={effectiveStarter}
          onSelectStarter={(id: StarterWeaponId) => {
            soundEngine.playUiClick();
            haptics.trigger('tap');
            updateProfile((prev) => ({ ...prev, selectedStarter: id }));
          }}
          onTogglePact={handleTogglePact}
          onOpenHistory={() => {
            haptics.trigger('tap');
            setHistoryOpen(true);
          }}
          dailyChallenge={dailyChallenge}
          dailyAttempt={dailyAttempt}
          onPlayDaily={startDailyRun}
          onOpenDailyLeaderboard={() => {
            soundEngine.playUiClick();
            haptics.trigger('tap');
            setDailyLeaderboardOpen(true);
          }}
          onHeroLoad={scheduleWarmup}
          gamepadActive={gamepadActive}
          suspendedRun={suspendedRun}
          onResumeSuspendedRun={resumeSuspendedRun}
        />
      )}

      {screen === 'playing' && !engineReady && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#061511] text-emerald-100">
          <div className="comic-panel rounded-2xl px-6 py-4 text-center space-y-2.5">
            <div className="font-display text-xl text-[#0d261e]">
              {profile.lang === 'pt' ? 'Preparando a cidade...' : 'Preparing the city...'}
            </div>
            <div className="h-2 w-44 mx-auto rounded-full bg-emerald-950/20 overflow-hidden">
              <div className="h-full w-2/3 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <button
              type="button"
              onClick={() => {
                setPaused(false);
                setScreen('title');
              }}
              className="comic-btn-cream rounded-xl px-3 py-1 text-xs font-black cursor-pointer"
            >
              {profile.lang === 'pt' ? 'Voltar ao Início' : 'Back to Title'}
            </button>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {screen === 'playing' && activeGameMode === 'arena' && (
          <GameHud
            lang={profile.lang}
            onPause={handleHudPause}
            onDash={handleArenaDash}
            onBuyHeal={handleArenaBuyHeal}
            onBuyAlly={handleArenaBuyAlly}
            onOpenLawShop={handleArenaOpenLawShop}
            onTriggerMutirao={handleArenaTriggerMutirao}
            onToggleAutoUpgrade={toggleAutoUpgrade}
            compactNotifs={profile.compactNotifs}
            showSkillLabels={profile.runsStarted <= 3}
            medalToast={medalToast}
            gamepadActive={gamepadActive}
          />
        )}

        {screen === 'playing' && activeGameMode === 'expedition' && (
          <ExpeditionHud
            lang={profile.lang}
            hasNewGear={hasUnseenGearLoot}
            gamepadActive={gamepadActive}
            onPause={handleHudPause}
            onDash={handleExpDash}
            onHeal={handleExpHeal}
            onSkill={handleExpSkill}
          />
        )}

        {screen === 'playing' && activeGameMode === 'expedition' && expBlessingModal && (
          <ExpeditionBlessingModal
            lang={profile.lang}
            tierIndex={expBlessingModal.tierIndex}
            options={expBlessingModal.options}
            onPick={(blessingId) => {
              setExpBlessingModal(null);
              gameBus.emit('exp:cmd_pick_blessing', blessingId);
            }}
          />
        )}

        {screen === 'playing' && activeGameMode === 'expedition' && expeditionSummary && (
          <ExpeditionResultModal
            lang={profile.lang}
            summary={expeditionSummary}
            onLaunchActTwo={() => {
              const mId = expeditionSummary.mapId;
              setExpeditionSummary(null);
              updateProfile((prev) => ({ ...prev, selectedMap: mId }));
              setSelectedAct('arena');
              startArenaWithPrologue(mId);
            }}
            onOpenGear={() => {
              haptics.trigger('tap');
              setGearModalOpen(true);
            }}
            onRetryCheckpoint={() => {
              setExpeditionSummary(null);
              gameBus.emit('exp:cmd_retry_checkpoint');
            }}
            onReplay={() => {
              const mId = expeditionSummary.mapId;
              setExpeditionSummary(null);
              startExpedition(mId);
            }}
            onBackToTitle={() => {
              soundEngine.playUiClick();
              setExpeditionSummary(null);
              gameBus.emit('exp:cmd_pause', true);
              setScreen('title');
            }}
          />
        )}

        {screen === 'playing' && choice && (
          <ChoiceModal
            choice={choice}
            lang={profile.lang}
            onPickWeapon={(wId: WeaponId) => {
              setChoice(null);
              gameBus.emit('cmd:pick_weapon', wId);
            }}
            onPickPassive={(pId) => {
              setChoice(null);
              gameBus.emit('cmd:pick_passive', pId);
            }}
            onPickLaw={(lId: LawId) => {
              setChoice(null);
              gameBus.emit('cmd:pick_law', lId);
            }}
            onReroll={() => gameBus.emit('cmd:reroll_choice')}
            onAutoFromNow={() => {
              // Turn auto-upgrade on (remembered), then take the first card so the dialog closes.
              updateProfile((p) => ({ ...p, autoUpgrade: true }));
              gameBus.emit('cmd:set_auto_upgrade', true);
              const w = choice.weaponOptions?.[0];
              const pa = choice.passiveOptions?.[0];
              setChoice(null);
              if (w) gameBus.emit('cmd:pick_weapon', w.weaponId);
              else if (pa) gameBus.emit('cmd:pick_passive', pa.passiveId);
            }}
            onOpenProposalLink={handleOpenProposalLink}
          />
        )}

        {screen === 'playing' && relicModal && (
          <RelicModal
            payload={relicModal}
            lang={profile.lang}
            onBuyRelic={(rId: RelicId) => {
              setRelicModal(null);
              gameBus.emit('cmd:pick_relic', rId);
            }}
            onClose={() => {
              setRelicModal(null);
              gameBus.emit('cmd:close_relic_modal');
            }}
          />
        )}

        {/* 100% Solarpunk Victory Climax Modal — Comic-Solarpunk Style */}
        {screen === 'playing' && victorySummary && (
          <ComicModal panelClassName="max-w-md overflow-y-auto">
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3">
                <HeroPortraitBadge mood="victory" className="w-20 h-20" />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                    100% {getMap(victorySummary.mapId).progressLabel[profile.lang].toUpperCase()} •{' '}
                    {victorySummary.cityName}
                  </div>
                  <div className="comic-ribbon-gold rounded-xl px-3 py-0.5 text-xl font-display mt-1">
                    {profile.lang === 'pt' ? 'MANDATO CONCLUÍDO!' : 'MANDATE COMPLETE!'}
                  </div>
                  <div className="comic-speech rounded-2xl px-3 py-1.5 mt-2 text-xs font-bold leading-snug">
                    {getMap(victorySummary.mapId).victoryLine[profile.lang].replace('{city}', victorySummary.cityName)}
                  </div>
                  {victorySummary.activePacts.length > 0 && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl bg-rose-950 border-2 border-[#0d261e] px-2.5 py-0.5 text-xs font-black text-[#fde047]">
                      <span>{crownsText(victorySummary.activePacts.length)}</span>
                      <span>
                        {profile.lang === 'pt'
                          ? `Mandato Difícil (+${pactBonusPct(victorySummary.activePacts)}%)`
                          : `Hard Mandate (+${pactBonusPct(victorySummary.activePacts)}%)`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              {(victorySummary.mapId === 'congress' || victorySummary.mapId === 'araucaria') && (
                <div className="space-y-2">
                  <div className="text-center text-[11px] font-black uppercase tracking-widest text-emerald-800">
                    {victorySummary.mapId === 'araucaria'
                      ? profile.lang === 'pt'
                        ? 'Grande Final • Brasil Solarpunk 2030'
                        : 'Grand Finale • Brasil Solarpunk 2030'
                      : profile.lang === 'pt'
                        ? 'Parte I Concluída • Parte II (Biomas 5–8) Liberada!'
                        : 'Part I Complete • Part II (Biomes 5–8) Unlocked!'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ENDING_PANELS.map((src, i) => (
                      <img
                        key={src}
                        src={src}
                        alt=""
                        className="w-full aspect-square object-cover rounded-xl border-[3px] border-[#0d261e] animate-modal-pop"
                        style={{ animationDelay: `${i * 220}ms`, animationFillMode: 'backwards' }}
                      />
                    ))}
                  </div>
                  <p className="text-center text-[11px] font-bold text-[#2b5244] leading-snug">
                    {victorySummary.mapId === 'araucaria'
                      ? profile.lang === 'pt'
                        ? 'Brasil Solarpunk 2030 — todos os 8 biomas brilham integrados. Obrigado por jogar até o grande final!'
                        : 'Brasil Solarpunk 2030 — all 8 biomes united in clean energy. Thanks for playing to the grand finale!'
                      : profile.lang === 'pt'
                        ? 'A reforma passou em Brasília! Agora leve a transformação para Caatinga, Pantanal, Mata Atlântica e Serra Geral!'
                        : 'Reform passed in Brasília! Now carry the transformation across Caatinga, Pantanal, Atlantic Forest & Serra Geral!'}
                  </p>
                </div>
              )}
              {victoryRewards.length > 0 && (
                <div className="rounded-2xl border-[3px] border-[#0d261e] bg-gradient-to-b from-[#fef3c7] to-[#fde68a] shadow-[0_3px_0_#0d261e] p-3">
                  <div className="text-center text-[11px] font-black uppercase tracking-widest text-amber-900 mb-2 inline-flex w-full items-center justify-center gap-1.5">
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    <span>{profile.lang === 'pt' ? 'Recompensas desbloqueadas' : 'Rewards unlocked'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {victoryRewards.map((chip, i) => (
                      <div
                        key={i}
                        className={`flex items-center gap-1.5 rounded-xl border-2 border-[#0d261e] bg-[#fffaf0] px-2 py-1.5 transition-all duration-300 ${
                          i < revealed ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
                        } ${i < revealed ? 'animate-modal-pop' : ''}`}
                      >
                        <span className="text-lg leading-none" aria-hidden>
                          {chip.icon}
                        </span>
                        <span className="text-[11px] sm:text-xs font-black text-[#0d261e] leading-tight">
                          {chip.text[profile.lang]}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-center text-[10px] font-bold text-amber-900/80">
                    {profile.lang === 'pt'
                      ? 'Valem em todos os mapas, para sempre.'
                      : 'They apply on every map, for good.'}
                  </p>
                </div>
              )}
              <div className="flex flex-col gap-2">
                {(() => {
                  const next = getMap(victorySummary.mapId).nextMap;
                  if (!next) return null;
                  const n = getMap(next);
                  const nextLaunchesExpedition =
                    !isBotOrDevMap &&
                    !isArenaUnlocked(next, {
                      clearedMaps: effectiveClearedMaps,
                      clearedExpeditions: profile.clearedExpeditions,
                    });
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        autoNextRef.current = true;
                        setVictorySummary(null);
                        gameBus.emit('cmd:finish_victory');
                      }}
                      style={{
                        backgroundImage: `linear-gradient(90deg, rgba(13,38,30,0.92), rgba(13,38,30,0.35)), url(${n.card})`,
                      }}
                      className="relative w-full rounded-2xl border-[3px] border-[#fde047] ring-2 ring-[#0d261e] bg-cover bg-center px-4 py-3 text-left cursor-pointer animate-cta-pulse"
                    >
                      <div className="text-[10px] font-black uppercase tracking-wider text-[#fde68a]">
                        {nextLaunchesExpedition
                          ? profile.lang === 'pt'
                            ? `Próximo: Mapa ${n.order} • Ato I (Expedição)`
                            : `Next: Map ${n.order} • Act I (Expedition)`
                          : profile.lang === 'pt'
                            ? `Próximo: Mapa ${n.order}`
                            : `Next: Map ${n.order}`}
                      </div>
                      <div className="font-display text-xl text-white inline-flex items-center gap-2">
                        {n.mandate[profile.lang]} • {n.cityName}
                        <ArrowRight className="w-5 h-5" />
                      </div>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => {
                    setVictorySummary(null);
                    gameBus.emit('cmd:finish_victory');
                  }}
                  className="comic-btn-gold rounded-2xl py-3 font-display text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trophy className="w-5 h-5" />
                  <span>{profile.lang === 'pt' ? 'Finalizar & Compartilhar Vitória' : 'Finish & Share Victory'}</span>
                  <KeyCap>Enter</KeyCap>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVictorySummary(null);
                    gameBus.emit('cmd:continue_endless');
                  }}
                  className="comic-btn-emerald rounded-2xl py-2.5 font-display text-xs sm:text-sm cursor-pointer"
                >
                  {profile.lang === 'pt'
                    ? 'Prorrogação: +3 min, bônus a cada 30 s'
                    : 'Overtime: +3 min, bonus every 30 s'}{' '}
                  <KeyCap>O</KeyCap>
                </button>
              </div>
              {victoryRewards.length === 0 && !getMap(victorySummary.mapId).nextMap && (
                <div className="rounded-2xl border-2 border-dashed border-[#0d261e]/50 bg-sky-100/80 px-3 py-2 text-center">
                  <div className="text-[10px] font-black uppercase tracking-wider text-sky-900">
                    {profile.lang === 'pt' ? 'Próximo mandato' : 'Next mandate'}
                  </div>
                  <div className="font-display text-sm text-[#0d261e]">
                    {(() => {
                      const cleared = getMap(victorySummary.mapId);
                      const reward = cleared.rewardLine ? `${cleared.rewardLine[profile.lang]} ` : '';
                      if (!cleared.nextMap) return reward;
                      const n = getMap(cleared.nextMap);
                      return profile.lang === 'pt'
                        ? `${reward}Desbloqueado! Mapa ${n.order}: ${n.mandate.pt} — "Jogar Novamente" já começa nele`
                        : `${reward}Unlocked! Map ${n.order}: ${n.mandate.en} — "Play Again" starts there`;
                    })()}
                  </div>
                </div>
              )}
            </div>
          </ComicModal>
        )}

        {screen === 'playing' &&
          paused &&
          !choice &&
          !relicModal &&
          !victorySummary &&
          !expeditionSummary &&
          !expBlessingModal &&
          !gearModalOpen && (
            <PauseModal
              gameMode={activeGameMode}
              lang={profile.lang}
              muted={profile.muted}
              musicVolume={profile.musicVolume}
              sfxVolume={profile.sfxVolume}
              hapticsEnabled={profile.hapticsEnabled}
              reduceShake={profile.reduceShake}
              compactNotifs={profile.compactNotifs}
              onToggleCompactNotifs={toggleCompactNotifs}
              uiSize={profile.uiSize}
              onSetUiSize={setUiSize}
              displayPrefs={profile}
              onChangeDisplayPrefs={setDisplayPrefs}
              autoUpgrade={profile.autoUpgrade}
              hasNewGear={hasUnseenGearLoot}
              equippedGearCount={Object.values(profile.equippedGear).filter(Boolean).length}
              ownedGearCount={profile.ownedGear.length}
              onOpenGear={
                activeGameMode === 'expedition'
                  ? () => {
                      soundEngine.playUiClick();
                      haptics.trigger('tap');
                      setHasUnseenGearLoot(false);
                      setGearModalOpen(true);
                    }
                  : undefined
              }
              onResume={() => handlePauseToggle(false)}
              onRestart={() =>
                activeGameMode === 'expedition'
                  ? startExpedition()
                  : activeRunModeRef.current === 'daily'
                    ? startDailyRun()
                    : startRun()
              }
              onQuitToTitle={() => {
                if (activeGameMode === 'expedition') {
                  gameBus.emit('exp:cmd_pause', true);
                  const expSnap = getExpeditionHudSnapshot();
                  const m = getMap(expSnap?.mapId ?? profileRef.current.selectedMap);
                  const tierIdx = expSnap?.tierIndex ?? 1;
                  setSuspendedRun({
                    mode: 'expedition',
                    mapId: m.id,
                    labelPt: `Mapa ${m.order} • ${m.cityName} • Ato I • Terraço ${tierIdx}/4`,
                    labelEn: `Map ${m.order} • ${m.cityName} • Act I • Terrace ${tierIdx}/4`,
                  });
                } else {
                  gameBus.emit('cmd:pause', true);
                  const arenaSnap = getHudSnapshot();
                  const m = getMap(arenaSnap?.mapId ?? profileRef.current.selectedMap);
                  const pct = Math.round(arenaSnap?.solarpunkPct ?? 0);
                  setSuspendedRun({
                    mode: 'arena',
                    mapId: m.id,
                    labelPt: `Mapa ${m.order} • ${m.cityName} • Ato II • ${pct}%`,
                    labelEn: `Map ${m.order} • ${m.cityName} • Act II • ${pct}%`,
                  });
                }
                setHasUnseenGearLoot(false);
                setExpBlessingModal(null);
                setPaused(false);
                setScreen('title');
              }}
              onToggleMute={toggleMute}
              onChangeMusicVolume={handleSetMusicVolume}
              onChangeSfxVolume={handleSetSfxVolume}
              onToggleHaptics={toggleHaptics}
              onToggleReduceShake={toggleReduceShake}
              onToggleAutoUpgrade={toggleAutoUpgrade}
              onToggleLang={toggleLang}
              onOpenHowToPlay={() => {
                haptics.trigger('tap');
                setHowToPlayOpen(true);
              }}
            />
          )}

        {screen === 'gameover' && summary && (
          <GameOverModal
            summary={summary}
            lang={profile.lang}
            defaultPlayerName={profile.playerName}
            previousBestScore={prevBestBeforeRun}
            realDeedsCount={profile.realGoodDeeds.length}
            onSavePlayerName={(name) => updateProfile((p) => ({ ...p, playerName: name }))}
            onPlayAgain={() => (summary.isDaily ? startDailyRun() : startSelectedCampaignMap())}
            nextIsExpedition={
              !summary.isDaily &&
              !isBotOrDevMap &&
              !isArenaUnlocked(profile.selectedMap, {
                clearedMaps: effectiveClearedMaps,
                clearedExpeditions: profile.clearedExpeditions,
              })
            }
            nextMapLabel={(() => {
              if (summary.isDaily) {
                const m = getMap(dailyChallenge.mapId);
                return `${profile.lang === 'pt' ? 'Desafio do Dia' : 'Daily Challenge'} • ${m.cityName} (5:00)`;
              }
              const m = getMap(profile.selectedMap);
              const nextIsExpedition =
                !isBotOrDevMap &&
                !isArenaUnlocked(m.id, {
                  clearedMaps: effectiveClearedMaps,
                  clearedExpeditions: profile.clearedExpeditions,
                });
              if (nextIsExpedition) {
                return profile.lang === 'pt'
                  ? `Mapa ${m.order} • Ato I: Expedição`
                  : `Map ${m.order} • Act I: Expedition`;
              }
              return `${profile.lang === 'pt' ? 'Mapa' : 'Map'} ${m.order} • ${m.mandate[profile.lang]}`;
            })()}
            dailyResolution={dailyResolution}
            dailyNicknameSeed={profile.dailyNicknameSeed}
            onRerollDailyNickname={handleRerollDailyNickname}
            onBackToTitle={() => {
              soundEngine.playUiClick();
              setSummary(null);
              setScreen('title');
            }}
            onOpenCivicHub={() => {
              haptics.trigger('tap');
              setCivicHubOpen(true);
            }}
          />
        )}

        {prologueMapId && (
          <Suspense fallback={null}>
            <StoryPrologue lang={profile.lang} mapId={prologueMapId} onDone={finishPrologue} />
          </Suspense>
        )}

        {gearModalOpen && (
          <GearShowcaseModal
            lang={profile.lang}
            heroLevel={profile.expeditionLevel}
            solarShards={profile.solarShards}
            ownedGear={profile.ownedGear}
            equippedGear={profile.equippedGear}
            onEquip={handleEquipGear}
            onUpgrade={handleUpgradeGear}
            onClose={() => {
              setGearModalOpen(false);
              if (screen === 'playing' && activeGameMode === 'expedition' && !paused && !expeditionSummary) {
                gameBus.emit('exp:cmd_pause', false);
              }
            }}
          />
        )}

        {civicHubOpen && (
          <CivicHubModal
            lang={profile.lang}
            profile={profile}
            clearedMaps={effectiveClearedMaps}
            onClose={() => setCivicHubOpen(false)}
            onOpenProposalLink={handleOpenProposalLink}
            onMarkProposalRead={handleMarkProposalRead}
            onLogGoodDeed={handleLogGoodDeed}
            onEquipCosmetic={handleEquipCosmetic}
            onBuyMetaUpgrade={handleBuyMetaUpgrade}
          />
        )}

        {howToPlayOpen && <HowToPlayModal lang={profile.lang} onClose={() => setHowToPlayOpen(false)} />}

        {historyOpen && <RunHistoryModal lang={profile.lang} onClose={() => setHistoryOpen(false)} />}

        {dailyLeaderboardOpen && (
          <DailyLeaderboardModal
            challenge={dailyChallenge}
            lang={profile.lang}
            nicknameSeed={profile.dailyNicknameSeed}
            onRerollNickname={handleRerollDailyNickname}
            onPlayDaily={startDailyRun}
            onClose={() => setDailyLeaderboardOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
