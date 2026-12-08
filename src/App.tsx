import { useEffect, useMemo, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { Sparkles, Trophy } from 'lucide-react';
import { createSolarpunkGame } from './game/createGame';
import { gameBus } from './game/eventBus';
import type {
  ChoiceModalPayload,
  HudSnapshot,
  ReviveOfferPayload,
  RunSummary,
  StartRunConfig,
} from './game/types';
import { getTodayKey, loadProfile, saveProfile, type PlayerProfile } from './services/storage';
import { soundEngine } from './services/audio';
import { haptics } from './services/haptics';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { ChoiceModal } from './components/ChoiceModal';
import { PauseModal } from './components/PauseModal';
import { GameOverModal } from './components/GameOverModal';
import { CivicHubModal } from './components/CivicHubModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { GratitudeCrestIcon, HeroPortraitBadge } from './components/GameIcons';
import { LAWS_BY_ID, type LawId } from './data/laws';
import type { WeaponId } from './data/weapons';
import type { CosmeticId } from './data/cosmetics';
import { META_UPGRADES, getMetaUpgradeCost, type MetaUpgradeId } from './data/metaUpgrades';
import { getDailyCitySeed, parseChallengeFromUrl } from './data/dailyCities';

type ScreenState = 'title' | 'playing' | 'gameover';

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const sceneReadyRef = useRef(false);
  const pendingStartConfigRef = useRef<StartRunConfig | null>(null);

  const { city, challenge } = useMemo(() => parseChallengeFromUrl(), []);
  const citySeed = useMemo(() => getDailyCitySeed(), []);

  const [profile, setProfile] = useState<PlayerProfile>(() => {
    const p = loadProfile();
    soundEngine.setMuted(p.muted);
    haptics.setEnabled(p.hapticsEnabled);
    return p;
  });

  const [screen, setScreen] = useState<ScreenState>('title');
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [choice, setChoice] = useState<ChoiceModalPayload | null>(null);
  const [reviveOffer, setReviveOffer] = useState<ReviveOfferPayload | null>(null);
  const [victorySummary, setVictorySummary] = useState<RunSummary | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [prevBestBeforeRun, setPrevBestBeforeRun] = useState(0);
  const [civicHubOpen, setCivicHubOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);

  const updateProfile = (updater: (prev: PlayerProfile) => PlayerProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      saveProfile(next);
      return next;
    });
  };

  useEffect(() => {
    if (!containerRef.current || gameRef.current) return;
    gameRef.current = createSolarpunkGame(containerRef.current);

    return () => {
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    const unsubs = [
      gameBus.on('scene:ready', () => {
        sceneReadyRef.current = true;
        if (pendingStartConfigRef.current) {
          const cfg = pendingStartConfigRef.current;
          pendingStartConfigRef.current = null;
          gameBus.emit('cmd:start', cfg);
        }
      }),
      gameBus.on('hud:update', (snap) => setHud(snap)),
      gameBus.on('modal:choice', (payload) => setChoice(payload)),
      gameBus.on('modal:revive', (offer) => setReviveOffer(offer)),
      gameBus.on('modal:victory', (vic) => setVictorySummary(vic)),
      gameBus.on('run:gameover', (runSummary) => {
        setChoice(null);
        setReviveOffer(null);
        setVictorySummary(null);
        setPaused(false);
        setSummary(runSummary);
        setScreen('gameover');
        updateProfile((prev) => ({
          ...prev,
          bestScore: Math.max(prev.bestScore, runSummary.score),
          bestSolarpunkPct: Math.max(prev.bestSolarpunkPct, Math.round(runSummary.solarpunkPct)),
          totalProblemsFixed: prev.totalProblemsFixed + runSummary.problemsFixed,
          metaGratitude: prev.metaGratitude + runSummary.metaGratitudeAwarded,
        }));
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen !== 'playing' || choice || reviveOffer || victorySummary || civicHubOpen || howToPlayOpen) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        setPaused((prev) => {
          const next = !prev;
          gameBus.emit('cmd:pause', next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, choice, reviveOffer, victorySummary, civicHubOpen, howToPlayOpen]);

  const startRun = () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    haptics.trigger('tap');
    setPrevBestBeforeRun(profile.bestScore);
    setChoice(null);
    setReviveOffer(null);
    setVictorySummary(null);
    setSummary(null);
    setPaused(false);
    setScreen('playing');
    const startConfig: StartRunConfig = {
      cosmetic: profile.equippedCosmetic,
      lang: profile.lang,
      citySlug: city.slug,
      cityName: city.name,
      citySeed,
      reduceShake: profile.reduceShake,
      autoUpgrade: profile.autoUpgrade,
      metaLevels: profile.metaLevels,
    };
    if (sceneReadyRef.current) {
      gameBus.emit('cmd:start', startConfig);
    } else {
      pendingStartConfigRef.current = startConfig;
    }
  };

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
    updateProfile((p) => ({ ...p, muted: nextMuted }));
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

  const toggleAutoUpgrade = () => {
    soundEngine.playUiClick();
    haptics.trigger('tap');
    const next = !profile.autoUpgrade;
    updateProfile((p) => ({ ...p, autoUpgrade: next }));
    gameBus.emit('cmd:set_auto_upgrade', next);
  };

  const handlePauseToggle = (nextPaused: boolean) => {
    haptics.trigger('tap');
    setPaused(nextPaused);
    gameBus.emit('cmd:pause', nextPaused);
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
          text:
            prev.lang === 'pt'
              ? `Li a proposta: ${law.title.pt}`
              : `Read proposal: ${law.title.en}`,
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
          onToggleHaptics={toggleHaptics}
          onToggleAutoUpgrade={toggleAutoUpgrade}
          onPlay={startRun}
          onOpenCivicHub={() => {
            haptics.trigger('tap');
            setCivicHubOpen(true);
          }}
          onOpenHowToPlay={() => {
            haptics.trigger('tap');
            setHowToPlayOpen(true);
          }}
        />
      )}

      {screen === 'playing' && hud && (
        <GameHud
          hud={hud}
          lang={profile.lang}
          onPause={() => handlePauseToggle(true)}
          onDash={() => gameBus.emit('cmd:dash')}
          onBuyHeal={() => gameBus.emit('cmd:buy_heal')}
          onBuyAlly={() => gameBus.emit('cmd:buy_ally')}
          onOpenLawShop={() => gameBus.emit('cmd:open_law_shop')}
          onTriggerMutirao={() => gameBus.emit('cmd:trigger_mutirao')}
          onToggleAutoUpgrade={toggleAutoUpgrade}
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
          onPickLaw={(lId: LawId) => {
            setChoice(null);
            gameBus.emit('cmd:pick_law', lId);
          }}
          onReroll={() => gameBus.emit('cmd:reroll_choice')}
          onOpenProposalLink={handleOpenProposalLink}
        />
      )}

      {/* Emergency 1x Revive Offer Modal — Comic-Solarpunk Style */}
      {screen === 'playing' && reviveOffer && (
        <div className="fixed inset-0 app-viewport z-40 flex items-center justify-center bg-[#071812]/80 backdrop-blur-sm p-4">
          <div className="animate-modal-pop w-full max-w-sm rounded-3xl comic-panel overflow-hidden">
            <div className="comic-azulejo-strip" />
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3">
                <HeroPortraitBadge mood="resolute" className="w-18 h-18" />
                <div className="flex-1 min-w-0">
                  <div className="comic-ribbon-crimson rounded-xl px-3 py-0.5 text-base font-display">
                    {profile.lang === 'pt' ? 'SEGUNDA CHANCE!' : 'SECOND CHANCE!'}
                  </div>
                  <div className="comic-speech rounded-2xl px-3 py-1.5 mt-2 text-xs font-bold leading-snug">
                    {profile.lang === 'pt'
                      ? `Derrubado por ${reviveOffer.causeOfDeathPt}. Use sua Gratidão para voltar com 75% HP e Escudo!`
                      : `Defeated by ${reviveOffer.causeOfDeathEn}. Spend Gratitude to rise with 75% HP & Shield!`}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReviveOffer(null);
                    gameBus.emit('cmd:accept_revive');
                  }}
                  className="comic-btn-gold rounded-2xl py-3 font-display text-base inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{profile.lang === 'pt' ? 'Reviver agora' : 'Revive now'}</span>
                  <GratitudeCrestIcon className="w-4 h-4" />
                  <span>{reviveOffer.cost}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReviveOffer(null);
                    gameBus.emit('cmd:decline_revive');
                  }}
                  className="comic-btn-cream rounded-2xl py-2.5 font-display text-xs cursor-pointer"
                >
                  {profile.lang === 'pt' ? 'Encerrar jornada' : 'End run'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 100% Solarpunk Victory Climax Modal — Comic-Solarpunk Style */}
      {screen === 'playing' && victorySummary && (
        <div className="fixed inset-0 app-viewport z-40 flex items-center justify-center bg-[#071812]/80 backdrop-blur-sm p-4">
          <div className="animate-modal-pop w-full max-w-md rounded-3xl comic-panel overflow-hidden">
            <div className="comic-azulejo-strip" />
            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3">
                <HeroPortraitBadge mood="victory" className="w-20 h-20" />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                    100% SOLARPUNK • {victorySummary.cityName}
                  </div>
                  <div className="comic-ribbon-gold rounded-xl px-3 py-0.5 text-xl font-display mt-1">
                    {profile.lang === 'pt' ? 'MANDATO CONCLUÍDO!' : 'MANDATE COMPLETE!'}
                  </div>
                  <div className="comic-speech rounded-2xl px-3 py-1.5 mt-2 text-xs font-bold leading-snug">
                    {profile.lang === 'pt'
                      ? `Derrotamos o Cartel da Burocracia e iluminamos ${victorySummary.cityName} inteira (+3.000 pts)!`
                      : `We defeated the Bureaucracy Cartel and transformed all of ${victorySummary.cityName} (+3,000 pts)!`}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setVictorySummary(null);
                    gameBus.emit('cmd:finish_victory');
                  }}
                  className="comic-btn-gold rounded-2xl py-3 font-display text-base inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trophy className="w-5 h-5" />
                  <span>
                    {profile.lang === 'pt' ? 'Finalizar & Compartilhar Vitória' : 'Finish & Share Victory'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVictorySummary(null);
                    gameBus.emit('cmd:continue_endless');
                  }}
                  className="comic-btn-emerald rounded-2xl py-2.5 font-display text-xs sm:text-sm cursor-pointer"
                >
                  {profile.lang === 'pt' ? 'Continuar no Modo Infinito (Recorde)' : 'Continue in Endless Mode'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {screen === 'playing' && paused && !choice && !reviveOffer && !victorySummary && hud && (
        <PauseModal
          hud={hud}
          lang={profile.lang}
          muted={profile.muted}
          hapticsEnabled={profile.hapticsEnabled}
          reduceShake={profile.reduceShake}
          autoUpgrade={profile.autoUpgrade}
          onResume={() => handlePauseToggle(false)}
          onRestart={startRun}
          onQuitToTitle={() => {
            gameBus.emit('cmd:pause', true);
            setPaused(false);
            setScreen('title');
          }}
          onToggleMute={toggleMute}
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
          onPlayAgain={startRun}
          onOpenCivicHub={() => {
            haptics.trigger('tap');
            setCivicHubOpen(true);
          }}
        />
      )}

      {civicHubOpen && (
        <CivicHubModal
          lang={profile.lang}
          profile={profile}
          onClose={() => setCivicHubOpen(false)}
          onOpenProposalLink={handleOpenProposalLink}
          onMarkProposalRead={handleMarkProposalRead}
          onLogGoodDeed={handleLogGoodDeed}
          onEquipCosmetic={handleEquipCosmetic}
          onBuyMetaUpgrade={handleBuyMetaUpgrade}
        />
      )}

      {howToPlayOpen && (
        <HowToPlayModal lang={profile.lang} onClose={() => setHowToPlayOpen(false)} />
      )}
    </div>
  );
}

export default App;
