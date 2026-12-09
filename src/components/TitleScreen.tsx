import { useCallback, useEffect, useState } from 'react';
import { KeyCap, openModalCount, useHotkeys } from './KeyCap';
import { formatScore } from '../services/shareCard';
import { Play, Trophy, Swords, Sparkles, MapPin, History, Settings, ChevronLeft, ChevronRight, X, Lock, Calendar, Clock } from 'lucide-react';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { SettingsQuickButtons } from './SettingsQuickButtons';
import { VolumeSliders } from './VolumeSliders';
import type { PlayerProfile } from '../services/storage';
import type { ActiveChallenge, BrazilianCityDef } from '../data/dailyCities';
import {
  DAILY_TWISTS_BY_ID,
  formatCountdown,
  getSecondsUntilNextDaily,
  type DailyChallengeDef,
} from '../data/dailyChallenge';
import type { LocalDailyAttempt } from '../services/dailyService';
import { MAPS, MAP_LADDER, isMapUnlocked, type MapId } from '../data/maps';
import { STARTER_WEAPONS, isStarterWeaponUnlocked, type StarterWeaponId } from '../data/rewards';
import { PACTS, crownsText, pactBonusPct, type PactId } from '../data/pacts';
import { WEAPONS_BY_ID } from '../data/weapons';
import { GratitudeCrestIcon, HeroPortraitBadge, HudActionComicIcon, SolarpunkSunIcon, WeaponEmblem } from './GameIcons';
import { assetUrl } from '../services/assetUrl';

interface TitleScreenProps {
  lang: Lang;
  profile: PlayerProfile;
  city: BrazilianCityDef;
  challenge: ActiveChallenge | null;
  onToggleLang: () => void;
  onToggleMute: () => void;
  onChangeMusicVolume: (val: number) => void;
  onChangeSfxVolume: (val: number) => void;
  onToggleHaptics: () => void;
  onToggleAutoUpgrade: () => void;
  onPlay: () => void;
  onOpenCivicHub: () => void;
  onOpenHowToPlay: () => void;
  onOpenHistory: () => void;
  onSelectMap: (id: MapId) => void;
  clearedMaps: readonly MapId[];
  selectedStarter: StarterWeaponId;
  onSelectStarter: (id: StarterWeaponId) => void;
  onTogglePact: (mapId: MapId, pactId: PactId) => void;
  onToggleFreeMandate: () => void;
  dailyChallenge: DailyChallengeDef;
  dailyAttempt: LocalDailyAttempt | null;
  onPlayDaily: () => void;
  onOpenDailyLeaderboard: () => void;
  onHeroLoad?: () => void;
}

const FLOATING_PETALS = [
  { left: '8%', delay: '0s', dur: '8.5s', size: 12, color: '#fde047' },
  { left: '22%', delay: '-2.2s', dur: '10.2s', size: 10, color: '#f472b6' },
  { left: '38%', delay: '-4.8s', dur: '9.4s', size: 13, color: '#fde047' },
  { left: '54%', delay: '-1.3s', dur: '11.0s', size: 9, color: '#86efac' },
  { left: '68%', delay: '-6.1s', dur: '8.8s', size: 12, color: '#f472b6' },
  { left: '82%', delay: '-3.4s', dur: '9.8s', size: 11, color: '#fde047' },
  { left: '15%', delay: '-5.5s', dur: '12.2s', size: 9, color: '#fef08a' },
  { left: '46%', delay: '-7.2s', dur: '10.6s', size: 11, color: '#f472b6' },
  { left: '75%', delay: '-0.8s', dur: '9.1s', size: 10, color: '#fde047' },
  { left: '91%', delay: '-4.0s', dur: '11.4s', size: 11, color: '#86efac' },
];

function AnimatedPetalsLayer() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-[4]" aria-hidden="true">
      <div
        className="animate-sunbeam absolute left-1/2 top-[38%] w-[560px] h-[560px] rounded-full"
        style={{
          background:
            'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.24) 0deg 14deg, transparent 14deg 36deg)',
          maskImage: 'radial-gradient(circle, black 10%, transparent 66%)',
          WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 66%)',
        }}
      />
      {FLOATING_PETALS.map((p, idx) => (
        <span
          key={idx}
          className="animate-petal-drift absolute top-0 block rounded-full shadow-sm"
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${Math.round(p.size * 0.62)}px`,
            backgroundColor: p.color,
            animationDelay: p.delay,
            animationDuration: p.dur,
            boxShadow: `0 0 8px ${p.color}`,
          }}
        />
      ))}
    </div>
  );
}

export function TitleScreen({
  lang,
  profile,
  city,
  challenge,
  onToggleLang,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onToggleHaptics,
  onToggleAutoUpgrade,
  onPlay,
  onOpenCivicHub,
  onOpenHowToPlay,
  onOpenHistory,
  onSelectMap,
  clearedMaps,
  selectedStarter,
  onSelectStarter,
  onTogglePact,
  onToggleFreeMandate,
  dailyChallenge,
  dailyAttempt,
  onPlayDaily,
  onOpenDailyLeaderboard,
  onHeroLoad,
}: TitleScreenProps) {
  const onEnter = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Enter' && openModalCount() === 0) {
        e.preventDefault();
        onPlay();
      }
    },
    [onPlay],
  );
  useHotkeys(onEnter);

  const selectedMapDef = MAPS[profile.selectedMap] ?? MAPS.goiania;
  const missionCity = selectedMapDef.id === 'goiania' ? city.name : selectedMapDef.cityName;

  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [lockedPreviewId, setLockedPreviewId] = useState<StarterWeaponId | null>(null);
  const [dailyCountdownSec, setDailyCountdownSec] = useState(() => getSecondsUntilNextDaily());

  useEffect(() => {
    const id = window.setInterval(() => setDailyCountdownSec(getSecondsUntilNextDaily()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dailyMapDef = MAPS[dailyChallenge.mapId];
  const dailyWeaponDef = WEAPONS_BY_ID[dailyChallenge.startingWeapon];
  const dailyStatusText = dailyAttempt
    ? dailyAttempt.submitted
      ? `${formatScore(dailyAttempt.score, lang)} pts${dailyAttempt.rank ? ` • #${dailyAttempt.rank}` : ''}`
      : `${formatScore(dailyAttempt.score, lang)} pts (${lang === 'pt' ? 'offline' : 'offline'})`
    : lang === 'pt'
      ? 'Não jogado'
      : 'Not played';

  const renderDailyCard = (variant: 'mobile' | 'desktop') => {
    const isDesktop = variant === 'desktop';
    return (
      <div
        data-daily-card={variant}
        className={`rounded-2xl border-[3px] border-[#0d261e] bg-[#fffaf0]/95 shadow-[0_3.5px_0_#0d261e] ${
          isDesktop ? 'p-3 space-y-2' : 'px-2.5 py-2 space-y-1.5'
        }`}
      >
        {/* Top bar: Daily title + status + countdown */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#fde047] border-2 border-[#0d261e] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#0d261e]">
            <Calendar className="w-3 h-3 shrink-0" />
            <span>{lang === 'pt' ? 'Desafio do Dia • 5m' : 'Daily Challenge • 5m'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              data-daily-status
              className={`rounded-lg border border-[#0d261e]/40 px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                dailyAttempt
                  ? 'bg-emerald-200 text-[#0d261e]'
                  : 'bg-[#efe4c8] text-[#2b5244]'
              }`}
            >
              {dailyAttempt ? (dailyAttempt.submitted ? '✓ ' : '⏳ ') : ''}
              {dailyStatusText}
            </span>
            <span
              title={lang === 'pt' ? 'Próximo desafio (00:00 BRT)' : 'Next challenge (00:00 BRT)'}
              className="inline-flex items-center gap-0.5 rounded-lg bg-[#0d261e] px-1.5 py-0.5 text-[10px] font-black text-[#fde047] tabular-nums"
            >
              <Clock className="w-2.5 h-2.5" />
              {formatCountdown(dailyCountdownSec)}
            </span>
          </div>
        </div>

        {/* Middle row: Map + Starting Weapon + Twist pills */}
        <div className="flex items-center gap-2 min-w-0">
          <WeaponEmblem
            id={dailyChallenge.startingWeapon}
            className={`${isDesktop ? 'w-9 h-9' : 'w-8 h-8'} rounded-lg border-2 shadow-none p-0.5 shrink-0`}
          />
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-black text-[#0d261e] leading-tight truncate">
              {lang === 'pt' ? `Mapa ${dailyMapDef.order}` : `Map ${dailyMapDef.order}`}: {dailyMapDef.cityName} •{' '}
              <span className="text-emerald-800">{tText(dailyWeaponDef.name, lang)}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1 mt-0.5">
              {dailyChallenge.twists.map((tId) => {
                const tw = DAILY_TWISTS_BY_ID[tId];
                return (
                  <span
                    key={tId}
                    title={tText(tw.description, lang)}
                    className="inline-flex items-center gap-0.5 rounded-md border border-[#0d261e]/35 bg-amber-100/90 px-1.5 py-[1px] text-[10px] font-extrabold text-[#0d261e] leading-tight"
                  >
                    <span aria-hidden>{tw.icon}</span>
                    <span>{tText(tw.shortLabel, lang)}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {!isDesktop && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-daily-play-btn
                onClick={onPlayDaily}
                className="comic-btn-emerald rounded-xl px-2.5 py-1.5 font-display text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{dailyAttempt ? (lang === 'pt' ? 'Treinar' : 'Practice') : lang === 'pt' ? 'Iniciar' : 'Start'}</span>
              </button>
              <button
                type="button"
                data-daily-lb-btn
                onClick={onOpenDailyLeaderboard}
                aria-label={lang === 'pt' ? 'Ranking do Dia' : 'Daily Leaderboard'}
                title={lang === 'pt' ? 'Ranking do Dia' : 'Daily Leaderboard'}
                className="comic-btn-cream rounded-xl p-1.5 inline-flex items-center justify-center cursor-pointer"
              >
                <Trophy className="w-4 h-4 text-amber-600" />
              </button>
            </div>
          )}
        </div>

        {/* Desktop actions + fairness footnote */}
        {isDesktop && (
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              data-daily-play-btn
              onClick={onPlayDaily}
              className="flex-1 comic-btn-emerald rounded-xl py-1.5 px-3 font-display text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {dailyAttempt
                  ? lang === 'pt'
                    ? 'Treinar Desafio (5 min)'
                    : 'Practice Daily (5 min)'
                  : lang === 'pt'
                    ? 'Iniciar Desafio do Dia'
                    : 'Start Daily Challenge'}
              </span>
            </button>
            <button
              type="button"
              data-daily-lb-btn
              onClick={onOpenDailyLeaderboard}
              className="comic-btn-cream rounded-xl py-1.5 px-3 font-display text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Trophy className="w-4 h-4 text-amber-600" />
              <span>{lang === 'pt' ? 'Ranking' : 'Leaderboard'}</span>
            </button>
          </div>
        )}
      </div>
    );
  };
  // Mandato Livre (endless), unlocked by clearing Map 4.
  const freeMandateToggle = clearedMaps.includes('congress') ? (
    <button
      type="button"
      onClick={onToggleFreeMandate}
      aria-pressed={profile.freeMandate}
      className={`w-full rounded-xl border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-3 py-1.5 font-display text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
        profile.freeMandate ? 'bg-violet-300 text-[#0d261e]' : 'bg-[#fffaf0] text-[#0d261e]/80'
      }`}
    >
      <span aria-hidden>♾</span>
      {lang === 'pt' ? 'Mandato Livre (sem fim)' : 'Free Mandate (endless)'}
      <span className="rounded-md bg-[#0d261e] px-1.5 text-[10px] font-black text-[#fde047]">{profile.freeMandate ? 'ON' : 'OFF'}</span>
    </button>
  ) : null;
  // Phone map picker: cycle through the unlocked maps of the mandate ladder.
  const openMaps = MAP_LADDER.filter((id) => isMapUnlocked(id, clearedMaps));
  const cycleMap = (dir: 1 | -1) => {
    const i = Math.max(0, openMaps.indexOf(selectedMapDef.id));
    onSelectMap(openMaps[(i + dir + openMaps.length) % openMaps.length]);
  };

  const totalMetaLevels = Object.values(profile.metaLevels).reduce((a, b) => a + b, 0);

  // Starting weapon picker (v6.2): compact, finger-friendly, sits right above Play on mobile & desktop.
  const firstLockedStarter = STARTER_WEAPONS.find((k) => !isStarterWeaponUnlocked(k.id, clearedMaps)) ?? null;
  const activeLockedDef =
    (lockedPreviewId && !isStarterWeaponUnlocked(lockedPreviewId, clearedMaps)
      ? STARTER_WEAPONS.find((k) => k.id === lockedPreviewId)
      : null) ?? firstLockedStarter;
  const lockedReqMap = activeLockedDef?.unlockedBy ? MAPS[activeLockedDef.unlockedBy] : null;
  const starterPicker = (
    <div className="rounded-2xl border-[2.5px] border-[#0d261e] bg-[#fffaf0]/95 shadow-[0_3px_0_#0d261e] px-2.5 py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider leading-none">
        <span className="text-emerald-900/80">{lang === 'pt' ? 'Arma inicial' : 'Starting weapon'}</span>
        <span className="text-[#0d261e] truncate">{tText(WEAPONS_BY_ID[selectedStarter].name, lang)}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={lang === 'pt' ? 'Arma inicial' : 'Starting weapon'}>
        {STARTER_WEAPONS.map((kit) => {
          const unlocked = isStarterWeaponUnlocked(kit.id, clearedMaps);
          const selected = selectedStarter === kit.id;
          const reqMap = kit.unlockedBy ? MAPS[kit.unlockedBy] : null;
          const unlockLabel = reqMap
            ? lang === 'pt'
              ? `Vença ${reqMap.mandate.pt} para liberar`
              : `Clear ${reqMap.mandate.en} to unlock`
            : '';
          const fullName = tText(WEAPONS_BY_ID[kit.id].name, lang);
          return (
            <button
              key={kit.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-disabled={!unlocked}
              title={unlocked ? fullName : `${fullName} — ${unlockLabel}`}
              onMouseEnter={() => {
                if (!unlocked) setLockedPreviewId(kit.id);
              }}
              onClick={() => {
                if (unlocked) {
                  setLockedPreviewId(null);
                  onSelectStarter(kit.id);
                } else {
                  setLockedPreviewId(kit.id);
                }
              }}
              className={`relative rounded-xl border-2 px-1 py-1.5 min-h-[52px] flex flex-col items-center justify-center gap-0.5 transition ${
                selected
                  ? 'border-[#0d261e] bg-[#fde047] text-[#0d261e] shadow-[0_2px_0_#0d261e] ring-2 ring-[#0d261e]/25 cursor-pointer'
                  : unlocked
                    ? 'border-[#0d261e] bg-[#fffdf7] text-[#0d261e] hover:bg-[#fef3c7] shadow-[0_2px_0_#0d261e] active:translate-y-0.5 cursor-pointer'
                    : 'border-[#0d261e]/45 bg-[#e8dfc8] text-[#4b6158] cursor-not-allowed'
              }`}
            >
              <div className="relative">
                <WeaponEmblem
                  id={kit.id}
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg border-[1.5px] shadow-none p-0.5 ${unlocked ? '' : 'grayscale opacity-55'}`}
                />
                {!unlocked && (
                  <span
                    aria-hidden
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0d261e] text-[#fde047] grid place-items-center"
                  >
                    <Lock className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>
              <span className={`text-[9px] sm:text-[10px] font-black leading-none truncate max-w-full ${unlocked ? '' : 'opacity-70'}`}>
                {tText(kit.shortName, lang)}
              </span>
            </button>
          );
        })}
      </div>
      {activeLockedDef && lockedReqMap && (
        <div className="flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-extrabold text-[#365246] leading-tight text-center">
          <Lock className="w-3 h-3 shrink-0 text-amber-700" />
          <span className="truncate">
            {tText(WEAPONS_BY_ID[activeLockedDef.id].name, lang)}:{' '}
            {lang === 'pt'
              ? `Vença ${lockedReqMap.mandate.pt} para liberar`
              : `Clear ${lockedReqMap.mandate.en} to unlock`}
          </span>
        </div>
      )}
    </div>
  );

  // One map chip with arrows (once Map 1 is cleared) + Hard-Mode pacts & crowns on cleared map cards.
  const isSelectedMapCleared = clearedMaps.includes(selectedMapDef.id);
  const selectedMapCrowns = profile.mapCrowns[selectedMapDef.id] ?? 0;
  const selectedMapPacts = isSelectedMapCleared ? profile.selectedPactsByMap[selectedMapDef.id] ?? [] : [];
  const selectedBonusPct = pactBonusPct(selectedMapPacts);

  const mapChip = (
    <>
      {(openMaps.length > 1 || isSelectedMapCleared) && (
        <div className="space-y-1.5">
          <div className="flex items-stretch gap-1.5">
            {openMaps.length > 1 && (
              <button
                type="button"
                onClick={() => cycleMap(-1)}
                aria-label={lang === 'pt' ? 'Mapa anterior' : 'Previous map'}
                className="comic-btn-cream rounded-xl w-11 inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <div
              data-map-card={selectedMapDef.id}
              data-crowns={selectedMapCrowns}
              style={{ backgroundImage: `linear-gradient(90deg, rgba(13,38,30,0.92), rgba(13,38,30,0.38)), url(${selectedMapDef.card})` }}
              className="flex-1 min-w-0 rounded-xl border-[3px] border-[#fde047] ring-2 ring-[#0d261e] bg-cover bg-center px-3 py-1.5 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-wider text-[#fde68a] leading-none">
                  {lang === 'pt' ? 'Mapa' : 'Map'} {selectedMapDef.order}
                  {isSelectedMapCleared && selectedMapCrowns === 0 ? ' ✓' : ''}
                  {openMaps.length > 1 ? ` • ${openMaps.indexOf(selectedMapDef.id) + 1}/${openMaps.length}` : ''}
                </div>
                <div className="font-display text-base leading-tight text-white truncate">{selectedMapDef.mandate[lang]}</div>
              </div>
              {selectedMapCrowns > 0 && (
                <span
                  data-map-crowns={selectedMapCrowns}
                  title={
                    lang === 'pt'
                      ? `Mandato Difícil concluído com ${selectedMapCrowns}/3 pactos`
                      : `Hard Mandate cleared with ${selectedMapCrowns}/3 pacts`
                  }
                  className="shrink-0 rounded-lg bg-[#0d261e]/90 border-2 border-[#fde047] px-2 py-0.5 text-sm font-black tracking-wider text-[#fde047] leading-none shadow-[0_2px_0_#0d261e]"
                >
                  {crownsText(selectedMapCrowns)}
                </span>
              )}
            </div>
            {openMaps.length > 1 && (
              <button
                type="button"
                onClick={() => cycleMap(1)}
                aria-label={lang === 'pt' ? 'Próximo mapa' : 'Next map'}
                className="comic-btn-cream rounded-xl w-11 inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Compact Hard-Mode Pacts toggle panel — shown once this map is cleared */}
          {isSelectedMapCleared && (
            <div
              data-pact-panel={selectedMapDef.id}
              className="rounded-xl border-[2.5px] border-[#0d261e] bg-[#fffaf0]/95 shadow-[0_2.5px_0_#0d261e] px-2 py-1.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider leading-none">
                <span className="inline-flex items-center gap-1 text-rose-800">
                  <span aria-hidden>⚔️</span>
                  <span>{lang === 'pt' ? 'Mandato Difícil' : 'Hard Mandate'}</span>
                </span>
                <span
                  className={`rounded-md px-1.5 py-[2px] text-[10px] font-black tabular-nums ${
                    selectedBonusPct > 0
                      ? 'bg-rose-700 text-[#fde047] border border-[#0d261e]'
                      : 'text-[#3a5449]'
                  }`}
                >
                  {selectedBonusPct > 0
                    ? `${crownsText(selectedMapPacts.length)} +${selectedBonusPct}% ${lang === 'pt' ? 'pts & ✦' : 'score & ✦'}`
                    : lang === 'pt'
                      ? '0/3 pactos'
                      : '0/3 pacts'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {PACTS.map((pact) => {
                  const active = selectedMapPacts.includes(pact.id);
                  return (
                    <button
                      key={pact.id}
                      type="button"
                      data-pact-toggle={pact.id}
                      aria-pressed={active}
                      title={tText(pact.description, lang)}
                      onClick={() => onTogglePact(selectedMapDef.id, pact.id)}
                      className={`rounded-lg border-2 px-1 py-1 text-[10px] font-black leading-tight flex items-center justify-center gap-1 transition cursor-pointer ${
                        active
                          ? 'border-[#0d261e] bg-rose-600 text-white shadow-[0_2px_0_#0d261e]'
                          : 'border-[#0d261e]/45 bg-[#f4ebd4] text-[#1e3d31] hover:bg-[#fef3c7]'
                      }`}
                    >
                      <span aria-hidden className="text-xs leading-none shrink-0">
                        {pact.icon}
                      </span>
                      <span className="truncate">{tText(pact.shortLabel, lang)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );

  const utilityBar = (
    <div className="w-full flex items-center justify-between gap-2 relative">
      <a
        href="https://gabriel-rodrigues.com/"
        target="_blank"
        rel="noreferrer"
        className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-2.5 lg:px-3.5 py-1 lg:py-1.5 text-[11px] lg:text-xs font-black tracking-tight"
      >
        <SolarpunkSunIcon className="w-4 h-4 lg:w-5 lg:h-5 shrink-0" />
        <span>gabriel-rodrigues.com</span>
      </a>

      <div className="flex items-center gap-1.5 lg:gap-2 relative">
        <SettingsQuickButtons
          lang={lang}
          muted={profile.muted}
          hapticsEnabled={profile.hapticsEnabled}
          onToggleLang={onToggleLang}
          onToggleHaptics={onToggleHaptics}
          onToggleMute={onToggleMute}
          responsive
          className="gap-1.5 lg:gap-2"
        />
        <button
          type="button"
          onClick={() => setDesktopMenuOpen((o) => !o)}
          aria-label={lang === 'pt' ? 'Configurações de áudio' : 'Audio settings'}
          title={lang === 'pt' ? 'Configurações de áudio' : 'Audio settings'}
          aria-expanded={desktopMenuOpen}
          className="comic-btn-cream inline-flex items-center justify-center rounded-xl p-1.5 lg:p-2 cursor-pointer"
        >
          {desktopMenuOpen ? <X className="w-4 h-4 text-[#0d261e]" /> : <Settings className="w-4 h-4 text-emerald-700" />}
        </button>

        {desktopMenuOpen && (
          <>
            <button
              type="button"
              aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
              onClick={() => setDesktopMenuOpen(false)}
              className="fixed inset-0 z-20 cursor-default"
            />
            <div className="absolute right-0 top-full mt-2 z-30 w-72">
              <div className="comic-panel rounded-2xl overflow-hidden text-left animate-modal-pop">
                <div className="comic-azulejo-strip" />
                <div className="p-3 space-y-2">
                  <VolumeSliders
                    lang={lang}
                    musicVolume={profile.musicVolume}
                    sfxVolume={profile.sfxVolume}
                    muted={profile.muted}
                    onChangeMusicVolume={onChangeMusicVolume}
                    onChangeSfxVolume={onChangeSfxVolume}
                    compact
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );

  const actionDock = (
    <div className="animate-dock-up space-y-2 lg:space-y-2.5 w-full">
      {/* Friend Challenge Comic Stamp (?desafio=...) */}
      {challenge && (
        <div className="comic-panel rounded-2xl px-3.5 py-2 text-center">
          <div className="inline-flex items-center gap-1 text-[10px] lg:text-xs font-black uppercase tracking-wider text-rose-700">
            <Swords className="w-3.5 h-3.5" />
            <span>{lang === 'pt' ? 'DESAFIO RECEBIDO!' : 'FRIEND CHALLENGE!'}</span>
          </div>
          <p className="text-xs lg:text-sm font-extrabold text-[#0d261e]">
            {lang === 'pt'
              ? `${challenge.challengerName} fez ${challenge.targetScore.toLocaleString('pt-BR')} pts em ${city.name}. Consegue bater?`
              : `${challenge.challengerName} scored ${challenge.targetScore.toLocaleString('en-US')} pts in ${city.name}. Can you beat it?`}
          </p>
        </div>
      )}

      {mapChip}

      {starterPicker}

      {freeMandateToggle}

      {/* Primary Chunky Comic Play Button */}
      <button
        type="button"
        onClick={onPlay}
        className="w-full comic-btn-gold btn-shine animate-cta-pulse rounded-2xl py-3 lg:py-3.5 px-6 font-display text-2xl lg:text-3xl tracking-wide inline-flex items-center justify-center gap-2.5 cursor-pointer"
      >
        <Play className="w-6 h-6 lg:w-7 lg:h-7 fill-[#0d261e]" />
        <span>{tText(UI_STRINGS.play, lang)}</span>
        <KeyCap className="ml-1">Enter</KeyCap>
      </button>

      {/* Secondary Tactile Sunlit Cream Comic Buttons — single 3-column row so everything stays above the 900px fold */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onOpenCivicHub}
          className="comic-btn-cream rounded-2xl py-2 lg:py-2.5 px-2 font-display text-[12px] lg:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer min-w-0"
        >
          <HudActionComicIcon kind="law" className="w-5 h-5 lg:w-6 lg:h-6 shrink-0" />
          <span className="truncate">{tText(UI_STRINGS.civicHub, lang)}</span>
        </button>

        <button
          type="button"
          onClick={onOpenHowToPlay}
          className="comic-btn-cream rounded-2xl py-2 lg:py-2.5 px-2 font-display text-[12px] lg:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer min-w-0"
        >
          <SolarpunkSunIcon className="w-5 h-5 lg:w-6 lg:h-6 shrink-0" />
          <span className="truncate">{tText(UI_STRINGS.howToPlay, lang)}</span>
        </button>

        <button
          type="button"
          onClick={onOpenHistory}
          className="comic-btn-cream rounded-2xl py-2 lg:py-2.5 px-2 font-display text-[12px] lg:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer min-w-0"
        >
          <History className="w-5 h-5 lg:w-6 lg:h-6 shrink-0 text-[#0d261e]" />
          <span className="truncate">{lang === 'pt' ? 'Histórico' : 'History'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 app-viewport z-30 overflow-hidden bg-[#102c22]">
      {/* MOBILE PORTRAIT COMIC GAME COVER (< md) */}
      <div className="md:hidden relative w-full h-full flex flex-col">
        <picture>
          <source srcSet={assetUrl('/assets/hero-keyart.webp')} type="image/webp" />
          <img
            src="/assets/hero-keyart.jpg"
            fetchPriority="high"
            decoding="async"
            onLoad={onHeroLoad}
            alt="Brasil Solarpunk 2030"
            className="animate-hero-breathe absolute inset-0 w-full h-full object-cover object-[50%_20%]"
          />
        </picture>
        <AnimatedPetalsLayer />

        <div className="pointer-events-none absolute inset-x-0 top-0 h-[28%] bg-gradient-to-b from-[#0b231b]/75 via-[#0b231b]/30 to-transparent z-[5]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%] bg-gradient-to-t from-[#091e17]/95 via-[#0b241c]/65 to-transparent z-[5]" />

        {/* Gear menu: settings plus the pitch and the player's record, kept off the cover */}
        {menuOpen && (
          <>
            <button
              type="button"
              aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 z-20 bg-[#071812]/40 cursor-default"
            />
          </>
        )}

        <div className={`relative ${menuOpen ? 'z-30' : 'z-10'} max-w-lg w-full mx-auto px-3.5 pt-2 safe-top flex flex-col items-center`}>
          {/* Phone top bar: site badge + one gear (language, sound, vibration, pitch, stats) */}
          <div className="w-full flex items-center justify-between gap-2">
            <a
              href="https://gabriel-rodrigues.com/"
              target="_blank"
              rel="noreferrer"
              className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-black tracking-tight"
            >
              <SolarpunkSunIcon className="w-4 h-4 shrink-0" />
              <span>gabriel-rodrigues.com</span>
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={lang === 'pt' ? 'Configurações' : 'Settings'}
              aria-expanded={menuOpen}
              className="comic-btn-cream inline-flex items-center justify-center rounded-xl w-10 h-10 cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5 text-[#0d261e]" /> : <Settings className="w-5 h-5 text-emerald-700" />}
            </button>
          </div>

          <div className="relative w-full">
            {menuOpen && (
            <div className="absolute inset-x-0 top-2 comic-panel rounded-2xl overflow-hidden text-left">
                <div className="comic-azulejo-strip" />
                <div className="p-3.5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <HeroPortraitBadge mood="coach" className="w-11 h-11 shrink-0" />
                    <p className="text-[13px] font-extrabold leading-snug text-[#0d261e]">{tText(UI_STRINGS.pitch, lang)}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="comic-stat-box rounded-xl px-2.5 py-1.5">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[#0d261e]/60">{lang === 'pt' ? 'Recorde' : 'Record'}</div>
                      <div className="inline-flex items-center gap-1.5 text-sm font-black tabular-nums">
                        <Trophy className="w-4 h-4 text-amber-600" />
                        {formatScore(profile.bestScore, lang)}
                      </div>
                    </div>
                    <div className="comic-stat-box rounded-xl px-2.5 py-1.5">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[#0d261e]/60">{lang === 'pt' ? 'Gratidão' : 'Gratitude'}</div>
                      <div className="inline-flex items-center gap-1.5 text-sm font-black tabular-nums">
                        <GratitudeCrestIcon className="w-4 h-4" />
                        {profile.metaGratitude}
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-wider text-[#0d261e]/60 mb-1">{lang === 'pt' ? 'Idioma • vibração • som' : 'Language • vibration • sound'}</div>
                    <SettingsQuickButtons
                      lang={lang}
                      muted={profile.muted}
                      hapticsEnabled={profile.hapticsEnabled}
                      onToggleLang={onToggleLang}
                      onToggleHaptics={onToggleHaptics}
                      onToggleMute={onToggleMute}
                      showControls={false}
                      className="gap-2"
                    />
                  </div>
                  <VolumeSliders
                    lang={lang}
                    musicVolume={profile.musicVolume}
                    sfxVolume={profile.sfxVolume}
                    muted={profile.muted}
                    onChangeMusicVolume={onChangeMusicVolume}
                    onChangeSfxVolume={onChangeSfxVolume}
                    compact
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-2 text-center animate-logo-pop">
            <div className="animate-logo-float flex flex-col items-center">
              <div className="comic-ribbon-emerald rounded-xl px-3 py-0.5 text-[10px] font-black tracking-widest uppercase">
                <span>
                  {lang === 'pt'
                    ? `EDIÇÃO ${missionCity.toUpperCase()}`
                    : `${missionCity.toUpperCase()} EDITION`}
                </span>
              </div>
              <h1 className="game-logo-text mt-1 text-[28px] leading-[0.96] tracking-wide">
                <span className="text-[#fffdf5] block">{tText(UI_STRINGS.titleMain, lang)}</span>
                <span className="text-[#fde047] text-[32px] inline-block -mt-0.5">2030</span>
              </h1>
            </div>
          </div>
        </div>

        <div className="flex-1" />

        <div className="relative z-10 max-w-lg w-full mx-auto px-3.5 safe-bottom pb-2 animate-dock-up space-y-2">
          {challenge && (
            <div className="comic-panel rounded-2xl px-3.5 py-2 text-center">
              <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-rose-700">
                <Swords className="w-3.5 h-3.5" />
                <span>{lang === 'pt' ? 'DESAFIO RECEBIDO!' : 'FRIEND CHALLENGE!'}</span>
              </div>
              <p className="text-xs font-extrabold text-[#0d261e]">
                {lang === 'pt'
                  ? `${challenge.challengerName} fez ${challenge.targetScore.toLocaleString('pt-BR')} pts em ${city.name}. Consegue bater?`
                  : `${challenge.challengerName} scored ${challenge.targetScore.toLocaleString('en-US')} pts in ${city.name}. Can you beat it?`}
              </p>
            </div>
          )}

          {renderDailyCard('mobile')}

          {mapChip}

          {starterPicker}

          {freeMandateToggle}

          <button
            type="button"
            onClick={onPlay}
            className="w-full comic-btn-gold btn-shine animate-cta-pulse rounded-2xl py-3.5 px-6 font-display text-2xl tracking-wide inline-flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <Play className="w-6 h-6 fill-[#0d261e]" />
            <span>{tText(UI_STRINGS.play, lang)}</span>
          </button>

          {/* Icon dock: the secondary screens as small labelled icons */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: tText(UI_STRINGS.civicHub, lang), icon: <HudActionComicIcon kind="law" className="w-6 h-6" />, onClick: onOpenCivicHub },
              { label: tText(UI_STRINGS.howToPlay, lang), icon: <SolarpunkSunIcon className="w-6 h-6" />, onClick: onOpenHowToPlay },
              { label: lang === 'pt' ? 'Histórico' : 'History', icon: <History className="w-6 h-6 text-[#0d261e]" />, onClick: onOpenHistory },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={b.onClick}
                className="comic-btn-cream rounded-xl py-1.5 px-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                {b.icon}
                <span className="text-[10px] font-black leading-tight text-center truncate max-w-full">{b.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* DESKTOP WIDESCREEN BALANCED COMIC LOBBY (>= md) — ZERO empty right void! */}
      <div className="hidden md:flex w-full h-full bg-[#fbf4e2]">
        {/* Left Hero Art Panel (~47%) */}
        <div className="w-[46%] lg:w-[47%] relative overflow-hidden border-r-[4px] border-[#0d261e] shrink-0">
          <picture>
            <source srcSet={assetUrl('/assets/hero-keyart.webp')} type="image/webp" />
            <img
              src="/assets/hero-keyart.jpg"
              fetchPriority="high"
              decoding="async"
              onLoad={onHeroLoad}
              alt="Brasil Solarpunk 2030"
              className="animate-hero-breathe w-full h-full object-cover object-top"
            />
          </picture>
          <AnimatedPetalsLayer />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#081c16]/70 to-transparent z-[5]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#081c16]/92 via-[#081c16]/60 to-transparent z-[5]" />
          <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between gap-2">
            <div className="comic-ribbon-gold rounded-xl px-3.5 py-1 text-xs font-black uppercase tracking-wider truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {selectedMapDef.id === 'goiania'
                  ? `${city.name} (${city.uf}) — ${tText(city.tagline, lang)}`
                  : `${lang === 'pt' ? 'Mapa' : 'Map'} ${selectedMapDef.order} • ${selectedMapDef.mandate[lang]} — ${selectedMapDef.cityName}`}
              </span>
            </div>
          </div>
          <div className="absolute bottom-4 left-4 right-4 z-10">
            {renderDailyCard('desktop')}
          </div>
        </div>

        {/* Right Centered Comic Lobby Dashboard (~53%) */}
        <div
          className="flex-1 flex flex-col overflow-y-auto"
          style={{
            backgroundColor: '#fbf4e2',
            backgroundImage:
              'radial-gradient(rgba(13, 38, 30, 0.07) 1.4px, transparent 1.4px), linear-gradient(180deg, #fffaf0 0%, #f5e6c5 100%)',
            backgroundSize: '14px 14px, 100% 100%',
          }}
        >
          <div className="comic-azulejo-strip shrink-0" />

          <div className="flex-1 w-full max-w-2xl mx-auto px-7 lg:px-12 py-4 lg:py-5 flex flex-col justify-between gap-3">
            {utilityBar}

            <div className="my-auto space-y-3 lg:space-y-3.5">
              {/* Heroic Title Lockup */}
              <div className="animate-logo-pop flex flex-col items-center text-center">
                <div className="comic-ribbon-outline rounded-xl px-3.5 py-0.5 text-xs lg:text-sm font-black tracking-widest uppercase">
                  <span>{tText(UI_STRINGS.subtitle, lang)}</span>
                </div>
                {/* White comic lettering with a green ink border; only 2030 gets a yellow paint splash */}
                <h1 className="game-logo-light mt-2 text-5xl lg:text-[52px] xl:text-6xl leading-[0.98]">
                  <span className="block">{tText(UI_STRINGS.titleMain, lang)}</span>
                  <span className="logo-splash mt-1">2030</span>
                </h1>
                <p className="mt-2.5 max-w-md text-sm lg:text-base font-bold text-[#1d4537] leading-snug [@media(max-height:820px)]:hidden">
                  {tText(UI_STRINGS.tagline, lang)}
                </p>
              </div>

              {/* Editorial Daily Mission & 4-Districts Comic Dossier Card */}
              <div className="comic-stat-box rounded-2xl p-3.5 lg:p-4 bg-[#fffdf7] space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-200 border-2 border-[#0d261e] px-2.5 py-0.5 text-xs font-black text-[#0d261e]">
                      <MapPin className="w-3.5 h-3.5" />
                      {lang === 'pt' ? `Missão em ${missionCity}` : `Mission in ${missionCity}`}
                    </span>
                    <span className="text-xs font-extrabold text-[#2b5848]">
                      {lang === 'pt' ? 'Ilumine 4 bairros • 3 Fases' : 'Liberate 4 districts • 3 Phases'}
                    </span>
                  </div>

                  {/* Quick Auto-Build Toggle right in the Lobby */}
                  <button
                    type="button"
                    onClick={onToggleAutoUpgrade}
                    className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0d261e] px-2.5 py-1 text-xs font-black cursor-pointer transition shadow-[0_2px_0_#0d261e] active:translate-y-0.5 ${
                      profile.autoUpgrade
                        ? 'bg-[#fde047] text-[#0d261e]'
                        : 'bg-[#efe4c8] text-[#3a5449]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'pt'
                        ? `Auto-Upgrade: ${profile.autoUpgrade ? 'ON' : 'OFF'}`
                        : `Auto-Build: ${profile.autoUpgrade ? 'ON' : 'OFF'}`}
                    </span>
                  </button>
                </div>

                {/* Progress Strip: Record, Banked Gratitude, Bairro Perks */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t-2 border-dashed border-[#0d261e]/15 text-xs font-black">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-[#0d261e]">
                      <Trophy className="w-4 h-4 text-amber-600" />
                      <span>
                        {lang === 'pt' ? 'Recorde:' : 'Best:'}{' '}
                        {formatScore(profile.bestScore, lang)}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-800">
                      <GratitudeCrestIcon className="w-4 h-4" />
                      <span>{profile.metaGratitude}</span>
                    </span>
                  </div>
                  <span className="text-emerald-800">
                    {lang === 'pt'
                      ? `Melhorias de Bairro: Nv. ${totalMetaLevels}`
                      : `Neighborhood Perks: Lv. ${totalMetaLevels}`}
                  </span>
                </div>
              </div>

              {actionDock}
            </div>

            <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#2b5848]">
              <span>
                {lang === 'pt'
                  ? 'WASD / Setas: Mover • Espaço: Dash • 1/2/3: Loja • M: Mapa • Esc: Pausa'
                  : 'WASD / Arrows: Move • Space: Dash • 1/2/3: Shop • M: Map • Esc: Pause'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
