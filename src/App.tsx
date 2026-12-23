import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { KeyCap, isTypingTarget } from './components/KeyCap';
import { ComicModal } from './components/ComicModal';
import { Trophy, ArrowRight, Gift } from 'lucide-react';
import { resolveStarterWeapon, type StarterWeaponId } from './data/rewards';
import { useUiScale, type UiSize } from './services/uiScale';
import { gameBus } from './game/eventBus';
import { getTodayKey, isArenaUnlocked, type PlayerProfile } from './services/storage';
import { soundEngine } from './services/audio';
import { haptics } from './services/haptics';
import { useGamepadUiNavigation } from './services/gamepadUi';
import { toggleAppFullscreen } from './services/desktopBridge';
import { emitPause } from './services/gameCommands';
import { readLaunchParams, resolveTargetMapId } from './services/launchParams';
import { playClickFeedback } from './services/uiFeedback';
import { TitleScreen } from './components/TitleScreen';
import { getMap, ENDING_PANELS, type MapId } from './data/maps';
import {
  GEAR_BY_ID,
  MAX_GEAR_LEVEL,
  computeArenaGearPerks,
  computeExpeditionStats,
  getGearUpgradeCost,
  type EquippedGearMap,
  type GearSlot,
} from './data/gear';
import { canAllocateTalent, type ExpeditionTalentId } from './data/expeditionTalents';
import type { ExpeditionSkillId } from './game/expedition/types';
import { HeroPortraitBadge } from './components/GameIcons';
import { LAWS_BY_ID, type LawId } from './data/laws';
import type { WeaponId } from './data/weapons';
import type { RelicId } from './data/relics';
import type { CosmeticId } from './data/cosmetics';
import { META_UPGRADES, getMetaUpgradeCost, isMetaUpgradeUnlocked, type MetaUpgradeId } from './data/metaUpgrades';
import { crownsText, pactBonusPct, type PactId } from './data/pacts';
import { useDailyChallengeState } from './hooks/useDailyChallengeState';
import { useGameBridge } from './hooks/useGameBridge';
import { useGameEngine } from './hooks/useGameEngine';
import { useMedals } from './hooks/useMedals';
import { useProfile } from './hooks/useProfile';
import { useRunLifecycle } from './hooks/useRunLifecycle';
import { useRunSession } from './hooks/useRunSession';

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

export function App() {
  const launch = useMemo(() => readLaunchParams(), []);
  const { isBotOrDevMap, devClearedMaps, devDailyDay, city, challenge } = launch;

  const profileStore = useProfile(devClearedMaps);
  const { profile, profileRef, updateProfile } = profileStore;

  const session = useRunSession(profile, isBotOrDevMap);
  const {
    screen,
    setScreen,
    activeGameMode,
    paused,
    setPaused,
    suspendedRun,
    selectedAct,
    setSelectedAct,
    heroicExpedition,
    setHeroicExpedition,
    prologueMapId,
    choice,
    setChoice,
    relicModal,
    setRelicModal,
    victorySummary,
    setVictorySummary,
    victoryRewards,
    expeditionSummary,
    setExpeditionSummary,
    expBlessingModal,
    setExpBlessingModal,
    chapterReady,
    hasUnseenGearLoot,
    setHasUnseenGearLoot,
    summary,
    setSummary,
    prevBestBeforeRun,
    dailyResolution,
    armAutoNext,
  } = session;

  const [civicHubOpen, setCivicHubOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [dailyLeaderboardOpen, setDailyLeaderboardOpen] = useState(false);
  const [gearModalOpen, setGearModalOpen] = useState(false);
  const [revealed, setRevealed] = useState(0);

  const gamepadActive = useGamepadUiNavigation(screen === 'playing');
  const { dailyChallenge, dailyAttempt } = useDailyChallengeState(devDailyDay);
  const medals = useMedals(profileStore);
  const { medalToast, earnedMedalsRef, grantMedal } = medals;
  const engine = useGameEngine(profileRef, profile.worldZoom);
  const { containerRef, engineReady, scheduleWarmup, getActivePhaserMode } = engine;

  useGameBridge({ session, profileStore, medals, launch, getActivePhaserMode });

  const closeDailyLeaderboard = useCallback(() => setDailyLeaderboardOpen(false), []);
  const lifecycle = useRunLifecycle({
    session,
    profileStore,
    earnedMedalsRef,
    launch,
    dailyChallenge,
    engine,
    closeDailyLeaderboard,
  });
  const {
    startExpedition,
    startArenaWithPrologue,
    finishPrologue,
    startSelectedCampaignMap,
    startDailyRun,
    restartRun,
    resumeSuspendedRun,
    suspendRunToTitle,
    handlePauseToggle,
    pauseFromHud,
  } = lifecycle;

  const handleHeroLoad = useCallback(() => {
    scheduleWarmup(resolveTargetMapId(launch, profile.selectedMap), selectedAct);
  }, [launch, profile.selectedMap, scheduleWarmup, selectedAct]);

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

  // Preload the active mode's in-run & end-of-run modals as soon as a run starts so a mid-run
  // Cloudflare deploy never causes a stale lazy-chunk error when the victory/defeat modal opens.
  useEffect(() => {
    if (screen !== 'playing') return;
    void import('./components/PauseModal');
    if (activeGameMode === 'expedition') {
      void import('./components/ExpeditionBlessingModal');
      void import('./components/ExpeditionResultModal');
      void import('./components/GearShowcaseModal');
      void import('./components/StoryPrologue');
    } else {
      void import('./components/ChoiceModal');
      void import('./components/RelicModal');
      void import('./components/GameOverModal');
      void import('./components/GearShowcaseModal');
    }
  }, [screen, activeGameMode]);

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
  }, [setVictorySummary, victorySummary]);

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
          emitPause(activeGameMode, next);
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
    setPaused,
  ]);

  const effectiveClearedMaps = devClearedMaps ?? profile.clearedMaps;
  const effectiveStarter = resolveStarterWeapon(profile.selectedStarter, effectiveClearedMaps);
  const currentMapArenaUnlocked =
    isBotOrDevMap ||
    isArenaUnlocked(profile.selectedMap, {
      clearedMaps: effectiveClearedMaps,
      clearedExpeditions: profile.clearedExpeditions,
    });

  const handleRerollDailyNickname = () => {
    playClickFeedback();
    updateProfile((p) => ({
      ...p,
      dailyNicknameSeed: ((p.dailyNicknameSeed ?? 0) + 1) % 1_000_000,
    }));
  };

  const toggleLang = () => {
    playClickFeedback();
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
    playClickFeedback();
    updateProfile((p) => ({ ...p, freeMandate: !p.freeMandate }));
  };

  const toggleCompactNotifs = () => {
    haptics.trigger('tap');
    updateProfile((p) => ({ ...p, compactNotifs: !p.compactNotifs, compactNotifsChosen: true }));
  };

  const toggleAutoUpgrade = useCallback(() => {
    playClickFeedback();
    const next = !profileRef.current.autoUpgrade;
    updateProfile((p) => ({ ...p, autoUpgrade: next }));
    gameBus.emit('cmd:set_auto_upgrade', next);
  }, [profileRef, updateProfile]);

  const handleArenaDash = useCallback(() => gameBus.emit('cmd:dash'), []);
  const handleArenaBuyHeal = useCallback(() => gameBus.emit('cmd:buy_heal'), []);
  const handleArenaBuyAlly = useCallback(() => gameBus.emit('cmd:buy_ally'), []);
  const handleArenaOpenLawShop = useCallback(() => gameBus.emit('cmd:open_law_shop'), []);
  const handleArenaTriggerMutirao = useCallback(() => gameBus.emit('cmd:trigger_mutirao'), []);
  const handleExpDash = useCallback(() => gameBus.emit('exp:cmd_dash'), []);
  const handleExpHeal = useCallback(() => gameBus.emit('exp:cmd_heal'), []);
  const handleExpSkill = useCallback((skillId: ExpeditionSkillId) => gameBus.emit('exp:cmd_skill', skillId), []);
  const handleExpUltimate = useCallback(() => gameBus.emit('exp:cmd_ultimate'), []);

  const handleAllocateTalent = (talentId: ExpeditionTalentId) => {
    haptics.trigger('law');
    updateProfile((prev) => {
      if (!canAllocateTalent(prev.expeditionLevel, prev.expeditionTalents, talentId)) return prev;
      const nextTalents = {
        ...prev.expeditionTalents,
        [talentId]: (prev.expeditionTalents[talentId] ?? 0) + 1,
      };
      gameBus.emit('exp:cmd_talents_updated', { allocatedTalents: nextTalents });
      return { ...prev, expeditionTalents: nextTalents };
    });
  };

  const handleResetTalents = () => {
    haptics.trigger('tap');
    updateProfile((prev) => {
      gameBus.emit('exp:cmd_talents_updated', { allocatedTalents: {} });
      return { ...prev, expeditionTalents: {} };
    });
  };

  const handleEquipGear = (slot: GearSlot, gearId: string) => {
    haptics.trigger('tap');
    let nextEquipped: EquippedGearMap | null = null;
    updateProfile((prev) => {
      if (!prev.ownedGear.some((o) => o.id === gearId)) return prev;
      const equippedGear = { ...prev.equippedGear, [slot]: gearId };
      nextEquipped = equippedGear;
      gameBus.emit('exp:cmd_gear_updated', { equippedGear, ownedGear: prev.ownedGear });
      gameBus.emit('cmd:gear_updated', {
        equippedGear,
        gearPerks: computeArenaGearPerks(equippedGear, prev.ownedGear),
      });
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
      gameBus.emit('cmd:gear_updated', {
        equippedGear: prev.equippedGear,
        gearPerks: computeArenaGearPerks(prev.equippedGear, ownedGear),
      });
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
            playClickFeedback();
            setHeroicExpedition((v) => !v);
          }}
          onSelectAct={(act) => {
            playClickFeedback();
            setSelectedAct(act);
          }}
          onOpenGear={() => {
            playClickFeedback();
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
            playClickFeedback();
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
            playClickFeedback();
            setDailyLeaderboardOpen(true);
          }}
          onHeroLoad={handleHeroLoad}
          gamepadActive={gamepadActive}
          suspendedRun={suspendedRun}
          onResumeSuspendedRun={resumeSuspendedRun}
        />
      )}

      {screen === 'playing' && (!engineReady || !chapterReady) && (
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
            onPause={pauseFromHud}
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
            onPause={pauseFromHud}
            onDash={handleExpDash}
            onHeal={handleExpHeal}
            onSkill={handleExpSkill}
            onUltimate={handleExpUltimate}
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
            onLaunchNextChapter={() => {
              const nextMap = getMap(expeditionSummary.mapId).nextMap;
              if (!nextMap) return;
              setExpeditionSummary(null);
              updateProfile((prev) => ({ ...prev, selectedMap: nextMap }));
              setSelectedAct('expedition');
              startExpedition(nextMap);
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
                        armAutoNext();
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
              onOpenGear={() => {
                playClickFeedback();
                setHasUnseenGearLoot(false);
                setGearModalOpen(true);
              }}
              onResume={() => handlePauseToggle(false)}
              onRestart={restartRun}
              onQuitToTitle={suspendRunToTitle}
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
            onOpenGear={() => {
              playClickFeedback();
              setHasUnseenGearLoot(false);
              setGearModalOpen(true);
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
            allocatedTalents={profile.expeditionTalents}
            onEquip={handleEquipGear}
            onUpgrade={handleUpgradeGear}
            onAllocateTalent={handleAllocateTalent}
            onResetTalents={handleResetTalents}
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
