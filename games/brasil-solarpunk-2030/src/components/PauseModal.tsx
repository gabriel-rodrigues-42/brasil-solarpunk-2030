import { Play, RotateCcw, Home, BookOpen, ShieldAlert, Sparkles, BellMinus, Monitor, ChevronRight } from 'lucide-react';
import { UI_SIZES, type UiSize } from '../services/uiScale';
import { assetUrl } from '../services/assetUrl';
import { ComicModal } from './ComicModal';
import { FeedbackPanel } from './FeedbackPanel';
import { useHudSnapshot } from '../game/hudStore';
import { useExpeditionHudSnapshot } from '../game/expeditionHudStore';
import type { ExpeditionHudSnapshot, GameMode } from '../game/expedition/types';
import type { HudSnapshot } from '../game/types';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { WEAPONS_BY_ID, type WeaponId } from '../data/weapons';
import { PASSIVES_BY_ID, type PassiveId } from '../data/passives';
import type { ReactNode } from 'react';
import { LAWS_BY_ID } from '../data/laws';
import { RELICS_BY_ID } from '../data/relics';
import { PACTS_BY_ID, crownsText, pactBonusPct } from '../data/pacts';
import { DAILY_TWISTS_BY_ID, formatDayLabel } from '../data/dailyChallenge';
import { ALLIES, BRIGADISTA, RIVER_ALLIES } from '../data/allies';
import { HeroPortraitBadge, LawEmblem, PassiveEmblem, WeaponEmblem } from './GameIcons';
import { SettingsQuickButtons } from './SettingsQuickButtons';
import { VolumeSliders } from './VolumeSliders';
import { DisplaySettings, type DisplayPrefs } from './DisplaySettings';
import { KeyCap } from './KeyCap';
import { useGamepadActive } from '../services/gamepadUi';
import { useState } from 'react';
import { formatTime } from '../services/shareCard';

function ToggleRow({
  icon,
  label,
  on,
  onClass,
  lang,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  on: boolean;
  onClass: string;
  lang: Lang;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className="comic-btn-cream w-full rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-extrabold cursor-pointer"
    >
      <span className="inline-flex items-center gap-1.5 min-w-0">
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </span>
      <span
        className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-black border-2 border-[#0d261e] ${
          on ? onClass : 'bg-[#e7d8b5] text-[#3f594f]'
        }`}
      >
        {on ? (lang === 'pt' ? 'LIGADO' : 'ON') : lang === 'pt' ? 'DESLIGADO' : 'OFF'}
      </span>
    </button>
  );
}

interface PauseModalProps {
  gameMode: GameMode;
  lang: Lang;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  hapticsEnabled: boolean;
  reduceShake: boolean;
  compactNotifs: boolean;
  autoUpgrade: boolean;
  hasNewGear?: boolean;
  equippedGearCount?: number;
  ownedGearCount?: number;
  onOpenGear?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
  onToggleMute: () => void;
  onChangeMusicVolume: (val: number) => void;
  onChangeSfxVolume: (val: number) => void;
  onToggleHaptics: () => void;
  onToggleReduceShake: () => void;
  onToggleCompactNotifs: () => void;
  uiSize: UiSize;
  onSetUiSize: (s: UiSize) => void;
  /** Game size / Button size / Hand / Button opacity, adjustable mid-run with live preview. */
  displayPrefs?: DisplayPrefs;
  onChangeDisplayPrefs?: (patch: Partial<DisplayPrefs>) => void;
  onToggleAutoUpgrade: () => void;
  onToggleLang: () => void;
  onOpenHowToPlay: () => void;
}

const EXP_ICON_HEART = assetUrl('/assets/expedition/icons/icon_heart.webp');
const EXP_ICON_SHARD = assetUrl('/assets/expedition/icons/icon_shard.webp');
const EXP_ICON_GRAT = assetUrl('/assets/icons/icon_gratitude.webp');
const EXP_ICON_REVIVE = assetUrl('/assets/expedition/icons/icon_revive.webp');
const EXP_ICON_GEAR_BAG = assetUrl('/assets/expedition/icons/icon_gear_bag.webp');

type ViewExtras = { onPeekChange: (peek: boolean) => void };

/** Desktop-only menu text size (`--ui-scale`); phones and short landscape always use the 1× layout. */
function MenuTextSizeRow({
  lang,
  uiSize,
  onSetUiSize,
}: {
  lang: Lang;
  uiSize: UiSize;
  onSetUiSize: (s: UiSize) => void;
}) {
  const label = tText(UI_STRINGS.menuTextSize, lang);
  return (
    <div className="hidden [@media(min-width:768px)_and_(min-height:560px)]:flex short-landscape:hidden items-center justify-between gap-2 rounded-2xl border-2 border-[#0d261e] bg-[#fffaf0] shadow-[0_3px_0_#0d261e] px-3 py-2">
      <span className="inline-flex items-center gap-2 text-sm font-black text-[#0d261e]">
        <Monitor className="w-4 h-4 text-sky-700" />
        {label}
      </span>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {UI_SIZES.map((sz) => (
          <button
            key={sz}
            type="button"
            role="radio"
            aria-checked={uiSize === sz}
            onClick={() => onSetUiSize(sz)}
            className={`rounded-lg border-2 border-[#0d261e] px-2 py-0.5 text-xs font-black uppercase cursor-pointer ${
              uiSize === sz ? 'bg-sky-300 text-[#0d261e]' : 'bg-white text-[#0d261e]/70'
            }`}
          >
            {sz === 'auto' ? 'Auto' : sz}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PauseModal(props: PauseModalProps) {
  const arenaHud = useHudSnapshot();
  const expHud = useExpeditionHudSnapshot();
  // While a Display slider is held, everything but its card hides so the live game + HUD show through.
  const [peek, setPeek] = useState(false);
  const view =
    props.gameMode === 'expedition' ? (
      <ExpeditionPauseModalView expHud={expHud} {...props} onPeekChange={setPeek} />
    ) : arenaHud ? (
      <PauseModalView hud={arenaHud} {...props} onPeekChange={setPeek} />
    ) : null;
  return view ? <div data-display-peek={peek ? 'true' : 'false'}>{view}</div> : null;
}

function ExpeditionPauseModalView({
  expHud,
  lang,
  muted,
  musicVolume,
  sfxVolume,
  hapticsEnabled,
  reduceShake,
  hasNewGear = false,
  equippedGearCount = 0,
  ownedGearCount = 0,
  onOpenGear,
  onResume,
  onRestart,
  onQuitToTitle,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onToggleHaptics,
  onToggleReduceShake,
  uiSize,
  onSetUiSize,
  displayPrefs,
  onChangeDisplayPrefs,
  onPeekChange,
  onToggleLang,
  onOpenHowToPlay,
}: PauseModalProps & ViewExtras & { expHud: ExpeditionHudSnapshot | null }) {
  const gamepadActive = useGamepadActive();
  return (
    <ComicModal
      overlayClassName="p-3.5"
      panelClassName="max-w-md md:max-w-3xl flex flex-col"
      onClose={onResume}
      ariaLabel={tText(UI_STRINGS.paused, lang)}
    >
      <div
        data-pause-modal="true"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5 short-landscape:p-3 space-y-3.5 short-landscape:space-y-2.5"
      >
        {/* Header with Gabriel Coach Portrait + Utility Buttons */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <HeroPortraitBadge
            mood="coach"
            className="w-13 h-13 sm:w-16 sm:h-16 short-landscape:w-11 short-landscape:h-11 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
              <div className="comic-ribbon-gold rounded-xl px-2.5 sm:px-3 py-0.5 text-base sm:text-lg font-display leading-tight shrink-0">
                {tText(UI_STRINGS.paused, lang)}
              </div>
              <SettingsQuickButtons
                lang={lang}
                muted={muted}
                hapticsEnabled={hapticsEnabled}
                onToggleLang={onToggleLang}
                onToggleHaptics={onToggleHaptics}
                onToggleMute={onToggleMute}
                className="gap-1 shrink-0"
              />
            </div>
            <p className="text-[11px] font-extrabold text-emerald-900 mt-1.5 truncate">
              {expHud
                ? `${expHud.tierName[lang]} • ${lang === 'pt' ? 'Nv.' : 'Lv.'} ${expHud.level} • ${lang === 'pt' ? 'Poder' : 'Power'} ${expHud.powerScore}`
                : lang === 'pt'
                  ? 'Ato I • Expedição Solarpunk'
                  : 'Act I • Solarpunk Expedition'}
            </p>
          </div>
        </div>

        {/* 2-column layout on desktop so all controls fit with zero vertical scrollbar */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 md:gap-4 items-start">
          <div className="space-y-3">
            {/* Prominent Gear & Equipment Button (moved out of live HUD to declutter playfield) */}
            {onOpenGear && (
              <button
                type="button"
                data-gp-x="true"
                onClick={onOpenGear}
                className="comic-btn-emerald w-full rounded-2xl px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-[#0d261e]/15 border-2 border-[#0d261e] flex items-center justify-center shrink-0">
                  <img src={EXP_ICON_GEAR_BAG} alt="" className="w-8 h-8 object-contain" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base text-[#0d261e] leading-none">
                      {lang === 'pt' ? 'Equipar Gear' : 'Equip Gear'}
                    </span>
                    {hasNewGear && (
                      <span className="rounded-md bg-[#facc15] border-2 border-[#0d261e] px-1.5 py-0.5 text-[10px] font-black text-[#0d261e] leading-none uppercase animate-pulse">
                        {lang === 'pt' ? 'Novo' : 'New'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-extrabold text-[#0d261e]/80 mt-0.5">
                    {lang === 'pt'
                      ? `${equippedGearCount}/4 equipados • ${ownedGearCount} na mochila`
                      : `${equippedGearCount}/4 equipped • ${ownedGearCount} in bag`}
                  </p>
                </div>
                {gamepadActive ? (
                  <KeyCap gamepad>X</KeyCap>
                ) : (
                  <ChevronRight className="w-5 h-5 text-[#0d261e] shrink-0" />
                )}
              </button>
            )}

            {/* Expedition Stat Stamps (zero OS emojis) */}
            {expHud && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="comic-stat-box rounded-2xl py-2 px-1">
                  <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800 inline-flex items-center justify-center gap-1">
                    <img src={EXP_ICON_HEART} alt="" className="w-3.5 h-3.5 object-contain" />
                    HP
                  </div>
                  <div className="font-display text-base text-emerald-700 tabular-nums mt-0.5">
                    {expHud.hp}/{expHud.maxHp}
                  </div>
                </div>
                <div className="comic-stat-box rounded-2xl py-2 px-1">
                  <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800 inline-flex items-center justify-center gap-1">
                    <img src={EXP_ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain" />
                    {lang === 'pt' ? 'Frag.' : 'Shards'}
                  </div>
                  <div className="font-display text-base text-sky-700 tabular-nums mt-0.5">{expHud.shardsEarned}</div>
                </div>
                <div className="comic-stat-box rounded-2xl py-2 px-1">
                  <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800 inline-flex items-center justify-center gap-1">
                    <img src={EXP_ICON_GRAT} alt="" className="w-3.5 h-3.5 object-contain" />
                    {lang === 'pt' ? 'Gratidão' : 'Gratitude'}
                  </div>
                  <div className="font-display text-base text-amber-700 tabular-nums mt-0.5">
                    {expHud.gratitudeEarned}
                  </div>
                </div>
              </div>
            )}

            <ToggleRow
              icon={<ShieldAlert className="w-4 h-4 text-emerald-700" />}
              label={lang === 'pt' ? 'Reduzir tremor de tela' : 'Reduce screen shake'}
              on={reduceShake}
              onClass="bg-emerald-300 text-[#0d261e]"
              lang={lang}
              onClick={onToggleReduceShake}
            />
            <MenuTextSizeRow lang={lang} uiSize={uiSize} onSetUiSize={onSetUiSize} />

            <button
              type="button"
              onClick={onOpenHowToPlay}
              className="comic-btn-ink w-full inline-flex items-center justify-center gap-1.5 rounded-2xl font-display py-2 text-xs cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-yellow-300" />
              {tText(UI_STRINGS.howToPlay, lang)}
            </button>
          </div>

          {/* Right column: Audio Volume Sliders + Display & Controls */}
          <div className="space-y-2.5">
            <VolumeSliders
              lang={lang}
              musicVolume={musicVolume}
              sfxVolume={sfxVolume}
              muted={muted}
              onChangeMusicVolume={onChangeMusicVolume}
              onChangeSfxVolume={onChangeSfxVolume}
              compact
            />
            {displayPrefs && onChangeDisplayPrefs && (
              <DisplaySettings
                lang={lang}
                prefs={displayPrefs}
                onChange={onChangeDisplayPrefs}
                onPeekChange={onPeekChange}
                compact
              />
            )}
          </div>
        </div>
      </div>

      {/* Pinned footer: main actions within thumb reach (single row on desktop & short-landscape) */}
      <div className="shrink-0 border-t-2 border-[#0d261e]/15 bg-[#fffaf0]/95 px-4 sm:px-5 pt-3 pb-3 short-landscape:px-3 short-landscape:py-2">
        <div className="flex flex-col gap-2 md:flex-row md:items-stretch short-landscape:flex-row short-landscape:items-stretch">
          <button
            type="button"
            data-gp-default="true"
            data-gp-back="true"
            onClick={onResume}
            className="comic-btn-gold w-full md:w-auto md:flex-[2] short-landscape:w-auto short-landscape:flex-[2] inline-flex items-center justify-center gap-2 rounded-2xl font-display py-3 md:py-2.5 short-landscape:py-2 short-landscape:px-3 text-lg short-landscape:text-base cursor-pointer"
          >
            <Play className="w-5 h-5 short-landscape:w-4 short-landscape:h-4 fill-[#0d261e] shrink-0" />
            <span className="truncate">{tText(UI_STRINGS.resume, lang)}</span>
            {gamepadActive && <KeyCap gamepad>A</KeyCap>}
          </button>
          <div className="grid grid-cols-2 gap-2 md:contents short-landscape:contents">
            <button
              type="button"
              data-gp-y="true"
              onClick={onRestart}
              className="comic-btn-cream md:flex-1 short-landscape:flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl font-display py-2.5 short-landscape:py-2 short-landscape:px-2 text-sm short-landscape:text-xs cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span className="truncate">{tText(UI_STRINGS.restart, lang)}</span>
              {gamepadActive && <KeyCap gamepad>Y</KeyCap>}
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="comic-btn-cream md:flex-1 short-landscape:flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl font-display py-2.5 short-landscape:py-2 short-landscape:px-2 text-sm short-landscape:text-xs cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span className="truncate">{tText(UI_STRINGS.backToTitle, lang)}</span>
            </button>
          </div>
        </div>
      </div>
    </ComicModal>
  );
}

function PauseModalView({
  hud,
  lang,
  muted,
  musicVolume,
  sfxVolume,
  hapticsEnabled,
  reduceShake,
  compactNotifs,
  autoUpgrade,
  onResume,
  onRestart,
  onQuitToTitle,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onToggleHaptics,
  onToggleReduceShake,
  onToggleCompactNotifs,
  uiSize,
  onSetUiSize,
  displayPrefs,
  onChangeDisplayPrefs,
  onPeekChange,
  onToggleAutoUpgrade,
  onToggleLang,
  onOpenHowToPlay,
  hasNewGear = false,
  equippedGearCount = 0,
  ownedGearCount = 0,
  onOpenGear,
}: PauseModalProps & ViewExtras & { hud: HudSnapshot }) {
  const gamepadActive = useGamepadActive();
  const activeWeapons = Object.entries(hud.weapons) as [WeaponId, number][];

  return (
    <ComicModal
      overlayClassName="p-3.5"
      panelClassName="max-w-md md:max-w-3xl flex flex-col"
      onClose={onResume}
      ariaLabel={tText(UI_STRINGS.paused, lang)}
    >
      <div
        data-pause-modal="true"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3.5 sm:p-5 short-landscape:p-3 space-y-3.5 short-landscape:space-y-2.5"
      >
        {/* Comic Header with Gabriel Coach Portrait + Utility Buttons */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <HeroPortraitBadge
            mood="coach"
            className="w-13 h-13 sm:w-16 sm:h-16 short-landscape:w-11 short-landscape:h-11 shrink-0"
          />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
              <div className="comic-ribbon-gold rounded-xl px-2.5 sm:px-3 py-0.5 text-base sm:text-lg font-display leading-tight shrink-0">
                {tText(UI_STRINGS.paused, lang)}
              </div>
              <SettingsQuickButtons
                lang={lang}
                muted={muted}
                hapticsEnabled={hapticsEnabled}
                onToggleLang={onToggleLang}
                onToggleHaptics={onToggleHaptics}
                onToggleMute={onToggleMute}
                className="gap-1 shrink-0"
              />
            </div>
            <p className="text-[11px] font-extrabold text-emerald-900 mt-1.5">
              {hud.cityName} • {formatTime(hud.timeSurvivedSec)} • {Math.round(hud.solarpunkPct)}%{' '}
              {hud.meter.label[lang]}
            </p>
          </div>
        </div>

        {/* Prominent Gear & Bag Button (works live in Arena too; perks stay off in Daily Challenge) */}
        {onOpenGear && (
          <button
            type="button"
            data-gp-x="true"
            onClick={onOpenGear}
            className="comic-btn-emerald w-full rounded-2xl px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-[#0d261e]/15 border-2 border-[#0d261e] flex items-center justify-center shrink-0">
              <img src={EXP_ICON_GEAR_BAG} alt="" className="w-7 h-7 object-contain" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-base text-[#0d261e] leading-none">
                  {lang === 'pt' ? 'Equipar Gear' : 'Equip Gear'}
                </span>
                {hasNewGear && (
                  <span className="rounded-md bg-[#facc15] border-2 border-[#0d261e] px-1.5 py-0.5 text-[10px] font-black text-[#0d261e] leading-none uppercase animate-pulse">
                    {lang === 'pt' ? 'Novo' : 'New'}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-extrabold text-[#0d261e]/80 mt-0.5 truncate">
                {hud.daily
                  ? lang === 'pt'
                    ? `${equippedGearCount}/4 equipados • ${ownedGearCount} na mochila (bônus off no Diário)`
                    : `${equippedGearCount}/4 equipped • ${ownedGearCount} in bag (perks off in Daily)`
                  : lang === 'pt'
                    ? `${equippedGearCount}/4 equipados • ${ownedGearCount} na mochila`
                    : `${equippedGearCount}/4 equipped • ${ownedGearCount} in bag`}
              </p>
            </div>
            {gamepadActive ? <KeyCap gamepad>X</KeyCap> : <ChevronRight className="w-5 h-5 text-[#0d261e] shrink-0" />}
          </button>
        )}

        {/* Sunlit Comic Stat Stamps */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="comic-stat-box rounded-2xl py-2 px-1">
            <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
              {tText(UI_STRINGS.score, lang)}
            </div>
            <div className="font-display text-lg text-amber-700 tabular-nums">{hud.score}</div>
          </div>
          <div className="comic-stat-box rounded-2xl py-2 px-1">
            <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
              {lang === 'pt' ? 'Resolvidos' : 'Fixed'}
            </div>
            <div className="font-display text-lg text-emerald-700 tabular-nums">{hud.problemsFixed}</div>
          </div>
          <div className="comic-stat-box rounded-2xl py-2 px-1">
            <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
              {lang === 'pt' ? 'Inimigos' : 'Defeated'}
            </div>
            <div className="font-display text-lg text-rose-600 tabular-nums">{hud.enemiesDefeated}</div>
          </div>
        </div>

        {/* Daily Challenge active rules box */}
        {hud.daily && (
          <div className="rounded-2xl border-2 border-[#0d261e] bg-amber-100/90 px-3 py-2 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-wider text-[#0d261e]">
              <span>
                📅 {lang === 'pt' ? 'Desafio do Dia' : 'Daily Challenge'} ({formatDayLabel(hud.daily.dayKey, lang)})
                {hud.daily.isPractice ? (lang === 'pt' ? ' • TREINO' : ' • PRACTICE') : ''}
              </span>
              <span className="rounded-md bg-[#0d261e] text-[#fde047] px-1.5 py-[1px] tabular-nums">
                ⏱ {formatTime(hud.daily.secLeft)}
              </span>
            </div>
            <div className="space-y-0.5">
              {hud.daily.twists.map((tId) => {
                const tw = DAILY_TWISTS_BY_ID[tId];
                return (
                  <div key={tId} className="text-[11px] font-bold text-[#1d4234]">
                    {tw.icon} <span className="font-black text-[#0d261e]">{tText(tw.name, lang)}:</span>{' '}
                    {tText(tw.description, lang)}
                  </div>
                );
              })}
            </div>
            <div className="text-[10px] font-bold text-emerald-900/85 pt-0.5 border-t border-[#0d261e]/15">
              {lang === 'pt'
                ? 'Base igual para todos: melhorias do Bairro e Pactos desativados.'
                : 'Equal baseline: Civic Hub upgrades & Pacts disabled.'}
            </div>
          </div>
        )}

        {/* Active Hard-Mode Pacts ("Mandato Difícil") */}
        {hud.activePacts.length > 0 && (
          <div className="rounded-2xl border-2 border-[#0d261e] bg-rose-100 px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-black text-rose-950">
              <span className="inline-flex items-center gap-1">
                <span aria-hidden>⚔️</span>
                {lang === 'pt' ? 'Mandato Difícil' : 'Hard Mandate'} {crownsText(hud.activePacts.length)}
              </span>
              <span className="rounded-md bg-rose-800 text-[#fde047] px-1.5 py-0.5 text-[10px] tabular-nums">
                +{pactBonusPct(hud.activePacts)}% {lang === 'pt' ? 'pts & ✦' : 'score & ✦'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {hud.activePacts.map((p) => {
                const def = PACTS_BY_ID[p];
                return (
                  <span
                    key={p}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#0d261e] px-2 py-0.5 text-[11px] font-extrabold text-[#0d261e]"
                  >
                    <span aria-hidden>{def.icon}</span>
                    <span>{tText(def.shortLabel, lang)}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Revive token: earned by liberating 2 districts (or ready from the start after clearing Map 1) */}
        {hud.reviveToken !== 'locked' && (
          <div
            className={`rounded-2xl border-2 border-[#0d261e] px-3 py-2 flex items-center gap-2 text-sm font-black text-[#0d261e] ${
              hud.reviveToken === 'ready' ? 'bg-lime-200' : 'bg-stone-200 opacity-70'
            }`}
          >
            <img src={EXP_ICON_REVIVE} alt="" className="w-6 h-6 object-contain shrink-0" />
            {hud.reviveToken === 'ready'
              ? lang === 'pt'
                ? 'Reviver pronto (1 restante): o povo te levanta 1 vez'
                : 'Revive ready (1 left): the people lift you up once'
              : lang === 'pt'
                ? 'Reviver já usado nesta partida (0 restantes)'
                : 'Revive already used this run (0 left)'}
          </div>
        )}

        {/* Loadout Blueprint Card */}
        <div className="comic-stat-box rounded-2xl p-3 space-y-2.5 bg-[#fffdf7]">
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-sky-800 mb-1.5">
              {tText(UI_STRINGS.activeWeapons, lang)}
            </div>
            <div className="flex flex-col gap-1.5">
              {activeWeapons.map(([id, lv]) => {
                const def = WEAPONS_BY_ID[id];
                const evo = def.evolution;
                const evolved = hud.evolvedWeapons.includes(id);
                const maxMet = lv >= def.maxLevel;
                const passiveMet = evo ? (hud.passives[evo.pairedPassive] ?? 0) > 0 : false;
                const lawMet = evo ? hud.lawsPassed.includes(evo.requiredLaw) : false;
                const passiveDef = evo ? PASSIVES_BY_ID[evo.pairedPassive] : null;
                const lawDef = evo ? LAWS_BY_ID[evo.requiredLaw] : null;
                const shortLawTitle = lawDef ? tText(lawDef.title, lang).split(' (')[0] : '';
                return (
                  <div
                    key={id}
                    className={`rounded-xl border-2 border-[#0d261e] px-2.5 py-1.5 ${
                      evolved ? 'bg-amber-200/95' : 'bg-[#f4ebd4]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <WeaponEmblem
                          id={id}
                          className="w-6 h-6 rounded-lg border-[1.5px] shadow-none p-0.5 shrink-0"
                        />
                        <span className="text-xs font-extrabold text-[#0d261e] truncate">
                          {tText(evolved && evo ? evo.name : def.name, lang)}
                        </span>
                      </div>
                      <span
                        className={`shrink-0 text-[11px] font-black px-1.5 py-0.5 rounded-md border border-[#0d261e]/40 ${
                          evolved
                            ? 'bg-[#0d261e] text-[#fde047]'
                            : maxMet
                              ? 'bg-emerald-200 text-emerald-950'
                              : 'bg-white/80 text-emerald-900'
                        }`}
                      >
                        {evolved
                          ? lang === 'pt'
                            ? '★ EVOLUÍDA'
                            : '★ EVOLVED'
                          : `${tText(UI_STRINGS.level, lang)} ${lv}/${def.maxLevel}`}
                      </span>
                    </div>
                    {evo && passiveDef && lawDef && (
                      <div className="mt-1 pt-1 border-t border-[#0d261e]/15 space-y-0.5">
                        {!evolved && (
                          <div className="text-[11px] font-black text-amber-900 leading-tight truncate">
                            ★ {tText(evo.name, lang)}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-extrabold leading-snug">
                          <span className={maxMet ? 'text-emerald-800' : 'text-[#526960]'}>
                            {lang === 'pt' ? `Nv ${def.maxLevel}` : `Lv ${def.maxLevel}`}{' '}
                            <span aria-hidden>{maxMet ? '✓' : '✗'}</span>
                          </span>
                          <span className="text-[#0d261e]/40" aria-hidden>
                            ·
                          </span>
                          <span
                            title={tText(passiveDef.name, lang)}
                            className={`inline-flex items-center gap-0.5 ${passiveMet ? 'text-emerald-800' : 'text-[#526960]'}`}
                          >
                            <PassiveEmblem id={evo.pairedPassive} bare className="w-4 h-4 inline-block shrink-0" />
                            <span aria-hidden>{passiveMet ? '✓' : '✗'}</span>
                          </span>
                          <span className="text-[#0d261e]/40" aria-hidden>
                            ·
                          </span>
                          <span
                            title={tText(lawDef.title, lang)}
                            className={`inline-flex items-center gap-0.5 min-w-0 ${lawMet ? 'text-emerald-800' : 'text-[#526960]'}`}
                          >
                            <span aria-hidden>📜</span>
                            <span className="truncate max-w-[170px] sm:max-w-[200px]">{shortLawTitle}</span>
                            <span aria-hidden>{lawMet ? '✓' : '✗'}</span>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {Object.keys(hud.passives).length > 0 && (
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-orange-800 mb-1.5">
                {lang === 'pt' ? 'Itens' : 'Items'} ({Object.keys(hud.passives).length}/{hud.maxPassives})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.entries(hud.passives) as [PassiveId, number][]).map(([id, lv]) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0d261e] bg-orange-100 px-2 py-1 text-xs font-extrabold text-[#0d261e]"
                  >
                    <PassiveEmblem id={id} className="w-6 h-6 rounded-lg border-[1.5px] shadow-none p-0.5" />
                    {tText(PASSIVES_BY_ID[id].name, lang)}
                    <span className="text-emerald-800 font-black">
                      {tText(UI_STRINGS.level, lang)}
                      {lv}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {hud.activeAllies.length > 0 && (
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800 mb-1.5">
                {lang === 'pt' ? 'Equipe de Apoio' : 'Support Team'} ({hud.activeAllies.length}/{hud.maxAllies})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hud.activeAllies.map((allyId, idx) => {
                  const def = [...ALLIES, ...RIVER_ALLIES, BRIGADISTA].find((a) => a.id === allyId);
                  if (!def) return null;
                  return (
                    <span
                      key={`${allyId}-${idx}`}
                      className="rounded-lg bg-emerald-100 border-2 border-[#0d261e] px-2 py-0.5 text-[11px] font-extrabold text-[#0d261e]"
                    >
                      {tText(def.name, lang)}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {hud.ownedRelics.length > 0 && (
            <div data-pause-relics>
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-800 mb-1.5">
                {lang === 'pt' ? 'Relíquias da Feira' : 'Street Fair Relics'} ({hud.ownedRelics.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hud.ownedRelics.map((relicId) => {
                  const r = RELICS_BY_ID[relicId];
                  return (
                    <span
                      key={relicId}
                      title={tText(r.shortEffect, lang)}
                      className={`inline-flex items-center gap-1.5 rounded-xl ${r.accent} border-2 border-[#0d261e] px-2 py-1 text-xs font-extrabold text-[#0d261e]`}
                    >
                      <span aria-hidden className="text-sm leading-none">
                        {r.icon}
                      </span>
                      <span>{tText(r.name, lang)}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {hud.lawsPassed.length > 0 && (
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-800 mb-1.5">
                {tText(UI_STRINGS.activeLaws, lang)} ({hud.lawsPassed.length}/{hud.maxLawsInRun})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hud.lawsPassed.map((lawId) => {
                  const l = LAWS_BY_ID[lawId];
                  return (
                    <span
                      key={lawId}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 border-2 border-[#0d261e] px-2 py-1 text-xs font-extrabold text-[#0d261e]"
                    >
                      <LawEmblem id={lawId} className="w-6 h-6 rounded-lg border-[1.5px] shadow-none p-0.5" />
                      <span>{tText(l.title, lang)}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Audio Volume Sliders + Gameplay Toggles */}
        <div className="space-y-2">
          <VolumeSliders
            lang={lang}
            musicVolume={musicVolume}
            sfxVolume={sfxVolume}
            muted={muted}
            onChangeMusicVolume={onChangeMusicVolume}
            onChangeSfxVolume={onChangeSfxVolume}
          />
          {displayPrefs && onChangeDisplayPrefs && (
            <DisplaySettings
              lang={lang}
              prefs={displayPrefs}
              onChange={onChangeDisplayPrefs}
              onPeekChange={onPeekChange}
            />
          )}
          <ToggleRow
            icon={<Sparkles className="w-4 h-4 text-amber-600" />}
            label={lang === 'pt' ? 'Auto-Upgrade de Armas' : 'Auto-Level Weapons'}
            on={autoUpgrade}
            onClass="bg-[#fde047] text-[#0d261e]"
            lang={lang}
            onClick={onToggleAutoUpgrade}
          />
          <ToggleRow
            icon={<ShieldAlert className="w-4 h-4 text-emerald-700" />}
            label={lang === 'pt' ? 'Reduzir tremor de tela' : 'Reduce screen shake'}
            on={reduceShake}
            onClass="bg-emerald-300 text-[#0d261e]"
            lang={lang}
            onClick={onToggleReduceShake}
          />
          <ToggleRow
            icon={<BellMinus className="w-4 h-4 text-sky-700" />}
            label={lang === 'pt' ? 'Notificações compactas' : 'Compact notifications'}
            on={compactNotifs}
            onClass="bg-sky-200 text-[#0d261e]"
            lang={lang}
            onClick={onToggleCompactNotifs}
          />
          <MenuTextSizeRow lang={lang} uiSize={uiSize} onSetUiSize={onSetUiSize} />
        </div>

        {/* News: every story line from this run, newest first */}
        {hud.news.length > 0 && (
          <div className="rounded-2xl border-2 border-[#0d261e] bg-[#fffdf7] p-3">
            <div className="text-[11px] font-black uppercase tracking-wider text-sky-800 mb-1.5">
              📜 {lang === 'pt' ? 'Notícias da missão' : 'Mission news'} ({hud.news.length})
            </div>
            <ul className="space-y-1 max-h-48 overflow-y-auto">
              {[...hud.news].reverse().map((line, i) => (
                <li
                  key={i}
                  className={`text-xs font-bold leading-snug ${i === 0 ? 'text-[#0d261e]' : 'text-[#2b5244]/80'}`}
                >
                  • {line}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-col gap-2">
          <FeedbackPanel lang={lang} where="pause" runSec={hud.timeSurvivedSec} score={hud.score} />
          <button
            type="button"
            onClick={onOpenHowToPlay}
            className="comic-btn-ink w-full inline-flex items-center justify-center gap-1.5 rounded-2xl font-display py-2 text-xs cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-yellow-300" />
            {tText(UI_STRINGS.howToPlay, lang)}
          </button>
          <p className="text-[10px] leading-snug text-center font-semibold text-[#0d261e]/70 px-1">
            {tText(UI_STRINGS.privacyNote, lang)}
          </p>
        </div>
      </div>

      {/* Pinned footer: the main actions stay within thumb reach */}
      <div className="shrink-0 border-t-2 border-[#0d261e]/15 bg-[#fffaf0]/95 px-4 sm:px-5 pt-3 pb-3 short-landscape:px-3 short-landscape:py-2">
        {/* Action Buttons */}
        <div className="flex flex-col gap-2 short-landscape:flex-row short-landscape:items-stretch">
          <button
            type="button"
            data-gp-default="true"
            data-gp-back="true"
            onClick={onResume}
            className="comic-btn-gold w-full short-landscape:w-auto short-landscape:flex-[2] inline-flex items-center justify-center gap-2 rounded-2xl font-display py-3 short-landscape:py-2 short-landscape:px-3 text-lg short-landscape:text-base cursor-pointer"
          >
            <Play className="w-5 h-5 short-landscape:w-4 short-landscape:h-4 fill-[#0d261e] shrink-0" />
            <span className="truncate">{tText(UI_STRINGS.resume, lang)}</span>
            {gamepadActive && <KeyCap gamepad>A</KeyCap>}
          </button>
          <div className="grid grid-cols-2 gap-2 short-landscape:contents">
            <button
              type="button"
              data-gp-y="true"
              onClick={onRestart}
              className="comic-btn-cream short-landscape:flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl font-display py-2.5 short-landscape:py-2 short-landscape:px-2 text-sm short-landscape:text-xs cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span className="truncate">{tText(UI_STRINGS.restart, lang)}</span>
              {gamepadActive && <KeyCap gamepad>Y</KeyCap>}
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="comic-btn-cream short-landscape:flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl font-display py-2.5 short-landscape:py-2 short-landscape:px-2 text-sm short-landscape:text-xs cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" />
              <span className="truncate">{tText(UI_STRINGS.backToTitle, lang)}</span>
            </button>
          </div>
        </div>
      </div>
    </ComicModal>
  );
}
