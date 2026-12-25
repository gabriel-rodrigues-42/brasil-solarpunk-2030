import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyCap, useHotkeys } from './KeyCap';
import { ExternalLink, RefreshCw, Sparkles, Smartphone } from 'lucide-react';
import { ComicModal } from './ComicModal';
import { ProposalQrModal, type ProposalQrInfo } from './ProposalQrModal';
import { isDesktopApp } from '../services/desktopBridge';
import { useGamepadActive } from '../services/gamepadUi';
import type { ChoiceModalPayload } from '../game/types';
import { useHudSnapshot } from '../game/hudStore';
import { WEAPONS, WEAPONS_BY_ID, type WeaponId } from '../data/weapons';
import { LAWS_BY_ID, type LawId } from '../data/laws';
import { getMap } from '../data/maps';
import { PASSIVES_BY_ID, type PassiveId } from '../data/passives';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import {
  GratitudeCrestIcon,
  HeroPortraitBadge,
  LawEmblem,
  PassiveEmblem,
  SolarpunkSunIcon,
  WeaponEmblem,
} from './GameIcons';
import { track } from '../services/analytics';

interface ChoiceModalProps {
  choice: ChoiceModalPayload;
  lang: Lang;
  onPickWeapon: (id: WeaponId) => void;
  onPickPassive: (id: PassiveId) => void;
  onPickLaw: (id: LawId) => void;
  onReroll: () => void;
  /** Weapon/item cards only: turn auto-upgrade on for the rest of the run (and remember it). */
  onAutoFromNow?: () => void;
  onOpenProposalLink: (id: LawId) => void;
}

export function ChoiceModal({
  choice,
  lang,
  onPickWeapon,
  onPickPassive,
  onPickLaw,
  onReroll,
  onAutoFromNow,
  onOpenProposalLink,
}: ChoiceModalProps) {
  const isLaw = choice.kind === 'law';
  const hud = useHudSnapshot();
  const gamepadActive = useGamepadActive();
  const desktopApp = isDesktopApp();
  const [qrProposal, setQrProposal] = useState<ProposalQrInfo | null>(null);
  const [focusedLawId, setFocusedLawId] = useState<LawId | null>(null);
  const activeLawId: LawId | null =
    focusedLawId && choice.lawOptions?.includes(focusedLawId) ? focusedLawId : (choice.lawOptions?.[0] ?? null);

  const openLawProposal = useCallback(
    (lawId: LawId) => {
      const law = LAWS_BY_ID[lawId];
      if (!law) return;
      track('proposal_open', { law: law.id, from: 'choice' });
      onOpenProposalLink(lawId);
      const url = tText(law.proposalUrl, lang);
      if (desktopApp) {
        setQrProposal({
          title: tText(law.title, lang),
          summary: tText(law.realProposalSummary, lang),
          url,
        });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    },
    [desktopApp, lang, onOpenProposalLink],
  );
  const ownedWeapons = hud ? (Object.entries(hud.weapons) as [WeaponId, number][]).filter(([, lv]) => lv > 0) : [];
  const ownedPassives = hud ? (Object.entries(hud.passives) as [PassiveId, number][]).filter(([, lv]) => lv > 0) : [];
  const evolvedSet = new Set(hud?.evolvedWeapons ?? []);
  const totalLevelChoices = !isLaw ? (choice.weaponOptions?.length ?? 0) + (choice.passiveOptions?.length ?? 0) : 0;
  const isFour = !isLaw && totalLevelChoices >= 4;
  const isFreeReroll = Boolean(choice.isFreeReroll || choice.rerollCost === 0);

  // Keyboard: 1..n picks the n-th card (weapons, then items; or laws), R rerolls.
  const picks: (() => void)[] = isLaw
    ? (choice.lawOptions ?? []).map((id) => () => onPickLaw(id))
    : [
        ...(choice.weaponOptions ?? []).map((o) => () => onPickWeapon(o.weaponId)),
        ...(choice.passiveOptions ?? []).map((o) => () => onPickPassive(o.passiveId)),
      ];
  // Ignore keys for a moment after the cards appear, so a shop keypress (1–4) can't pick a card by accident.
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, [choice]);
  const onHotkey = useCallback(
    (e: KeyboardEvent) => {
      if (performance.now() - shownAt.current < 400) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= picks.length) {
        e.preventDefault();
        picks[n - 1]();
      } else if ((e.key === 'r' || e.key === 'R') && choice.canReroll) {
        e.preventDefault();
        onReroll();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [choice, onPickWeapon, onPickPassive, onPickLaw, onReroll],
  );
  useHotkeys(onHotkey);

  return (
    <ComicModal
      overlayClassName={isFour ? 'p-2 sm:p-5' : 'p-3 sm:p-6'}
      panelClassName={isFour ? 'max-w-5xl flex flex-col' : 'max-w-4xl flex flex-col'}
      ariaLabel={isLaw ? tText(UI_STRINGS.passLawTitle, lang) : tText(UI_STRINGS.levelUpTitle, lang)}
    >
      {/* Illustrated Gabriel Portrait + Comic Speech Header */}
      <div
        className={`shrink-0 border-b-[2.5px] border-[#0d261e]/15 bg-[#fffdf7]/70 short-landscape:px-3 short-landscape:py-1.5 ${
          isFour ? 'px-3 sm:px-6 pt-2.5 sm:pt-4 pb-2 sm:pb-3.5' : 'px-4 sm:px-6 pt-4 pb-3.5'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3.5 short-landscape:gap-2">
          <HeroPortraitBadge
            mood="determined"
            className={
              isFour
                ? 'w-12 h-12 sm:w-20 sm:h-20 lg:w-24 lg:h-24 short-landscape:w-10 short-landscape:h-10'
                : 'w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 short-landscape:w-10 short-landscape:h-10'
            }
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div
                className={`${
                  isLaw ? 'comic-ribbon-emerald' : 'comic-ribbon-gold'
                } rounded-xl px-3 sm:px-3.5 py-0.5 short-landscape:px-2.5 text-xs sm:text-sm lg:text-base short-landscape:text-xs font-display tracking-wider uppercase truncate`}
              >
                <span>{isLaw ? tText(UI_STRINGS.passLawTitle, lang) : tText(UI_STRINGS.levelUpTitle, lang)}</span>
              </div>
              {/* Gratitude coin badge moved cleanly to top-right so footer buttons fit in one row */}
              <span className="comic-stat-box shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1 short-landscape:px-2 short-landscape:py-0.5 text-xs lg:text-sm font-black">
                <GratitudeCrestIcon className="w-4 h-4 lg:w-5 lg:h-5" />
                <span className="tabular-nums">{choice.gratitude}</span>
              </span>
            </div>
            <p className="hidden short-landscape:block text-[11px] font-extrabold text-[#1e3d31] leading-tight truncate mt-0.5">
              {isLaw ? tText(UI_STRINGS.passLawSub, lang) : tText(UI_STRINGS.levelUpSub, lang)}
            </p>
            <div
              className={`short-landscape:hidden comic-speech rounded-2xl px-3 sm:px-3.5 py-1.5 sm:py-2 mt-1.5 sm:mt-2 font-bold leading-snug ${
                isFour ? 'text-[11px] sm:text-sm lg:text-base' : 'text-xs sm:text-sm lg:text-base'
              }`}
            >
              {isLaw ? tText(UI_STRINGS.passLawSub, lang) : tText(UI_STRINGS.levelUpSub, lang)}
            </div>
          </div>
        </div>
      </div>

      {/* Wide Uncramped Upgrade / Law Cards — ZERO text truncation on titles! */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto short-landscape:p-2 ${
          isFour ? 'p-2.5 sm:p-4 lg:p-5' : 'p-3.5 sm:p-5 lg:p-6'
        }`}
      >
        {!isLaw && choice.weaponOptions && (
          <div
            className={
              isFour
                ? 'grid grid-cols-2 md:grid-cols-4 short-landscape:grid short-landscape:grid-cols-4 gap-2 sm:gap-3 short-landscape:gap-2'
                : 'grid grid-cols-1 md:grid-cols-3 short-landscape:grid short-landscape:grid-cols-3 gap-3 lg:gap-4 short-landscape:gap-2'
            }
          >
            {choice.weaponOptions.map((opt, idx) => {
              const def = WEAPONS_BY_ID[opt.weaponId];
              const title = tText(opt.willEvolve && def.evolution ? def.evolution.name : def.name, lang);
              const badgeCls = opt.willEvolve
                ? 'bg-[#0d261e] text-[#fde047]'
                : opt.isNew
                  ? 'bg-[#facc15] text-[#0d261e]'
                  : 'bg-[#bae6fd] text-[#0c4a6e]';
              const badgeLabel = opt.willEvolve
                ? lang === 'pt'
                  ? '★ EVOLUÇÃO'
                  : '★ EVOLVE'
                : opt.isNew
                  ? tText(UI_STRINGS.newBadge, lang)
                  : `${tText(UI_STRINGS.level, lang)} ${opt.nextLevel}`;
              return (
                <button
                  key={opt.weaponId}
                  type="button"
                  data-gp-default={idx === 0 ? 'true' : undefined}
                  data-gp-card="true"
                  onClick={() => onPickWeapon(opt.weaponId)}
                  style={{ animationDelay: `${idx * 70}ms` }}
                  className={`relative animate-card-pop group text-left rounded-2xl cursor-pointer short-landscape:p-2 short-landscape:gap-1.5 ${
                    isFour
                      ? 'flex flex-col items-start gap-1.5 sm:gap-2.5 p-2.5 sm:p-3.5 lg:p-4'
                      : 'flex md:flex-col short-landscape:flex-col items-start gap-3.5 p-3.5 lg:p-5'
                  } ${
                    opt.willEvolve
                      ? 'comic-card-evolve animate-gold-glow ring-2 ring-amber-400'
                      : 'comic-card hover:bg-[#fffef9]'
                  }`}
                >
                  {!gamepadActive && <KeyCap className="absolute top-1.5 left-1.5">{String(idx + 1)}</KeyCap>}
                  {/* Top Icon + Status Badge row so title ALWAYS gets 100% full card width! */}
                  <div
                    className={`flex items-center justify-between gap-1.5 shrink-0 short-landscape:w-full ${
                      isFour ? 'w-full' : 'md:w-full gap-2'
                    }`}
                  >
                    <WeaponEmblem
                      id={opt.weaponId}
                      className={
                        isFour
                          ? 'w-11 h-11 sm:w-14 sm:h-14 short-landscape:w-9 short-landscape:h-9'
                          : 'w-14 h-14 lg:w-16 lg:h-16 short-landscape:w-9 short-landscape:h-9'
                      }
                    />
                    <span
                      className={`${
                        isFour
                          ? 'inline-block text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5'
                          : 'hidden md:inline-block short-landscape:inline-block text-xs short-landscape:text-[10px] px-2.5 short-landscape:px-1.5 py-1 short-landscape:py-0.5'
                      } font-black rounded-lg border-2 border-[#0d261e] shadow-[1px_2px_0_#0d261e] leading-tight ${badgeCls}`}
                    >
                      {badgeLabel}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 w-full">
                    {!isFour && (
                      <div className="flex md:hidden short-landscape:hidden items-start justify-between gap-2 mb-1">
                        <h3 className="font-display text-base text-[#0d261e] leading-tight">{title}</h3>
                        <span
                          className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-lg border-2 border-[#0d261e] ${badgeCls}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                    )}

                    <h3
                      className={
                        isFour
                          ? 'font-display text-sm sm:text-base lg:text-lg short-landscape:text-xs text-[#0d261e] leading-tight mb-1 short-landscape:mb-0.5'
                          : 'hidden md:block short-landscape:block font-display text-lg lg:text-xl short-landscape:text-sm text-[#0d261e] leading-snug mb-1.5 short-landscape:mb-0.5'
                      }
                    >
                      {title}
                    </h3>

                    <p
                      className={`font-semibold text-[#234d3e] short-landscape:text-[11px] short-landscape:leading-snug ${
                        isFour ? 'text-[11px] sm:text-xs leading-snug' : 'text-xs sm:text-sm leading-relaxed'
                      }`}
                    >
                      {opt.willEvolve && def.evolution
                        ? tText(def.evolution.description, lang)
                        : opt.isNew
                          ? tText(def.description, lang)
                          : tText(def.upgradeDesc, lang)}
                    </p>
                    {opt.willEvolve && (
                      <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#0d261e] text-[#fde047] border-2 border-[#0d261e] px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-black leading-tight shadow-[1px_2px_0_rgba(13,38,30,0.4)]">
                        <span>★</span>
                        <span>{lang === 'pt' ? 'Completa evolução!' : 'Completes an evolution!'}</span>
                      </div>
                    )}
                    {def.evolution && !opt.willEvolve && (
                      <p
                        className={`mt-1.5 font-bold text-amber-800 leading-snug ${isFour ? 'text-[10px] sm:text-[11px]' : 'text-[11px]'}`}
                      >
                        ★ {lang === 'pt' ? 'Evolui no Nv. 5 com' : 'Evolves at Lv 5 with'}{' '}
                        <PassiveEmblem
                          id={def.evolution.pairedPassive}
                          bare
                          className="w-3.5 h-3.5 sm:w-4 sm:h-4 inline-block align-text-bottom mr-0.5"
                        />
                        {tText(PASSIVES_BY_ID[def.evolution.pairedPassive].name, lang)}{' '}
                        {lang === 'pt' ? 'ou a lei' : 'or the law'}{' '}
                        {tText(LAWS_BY_ID[def.evolution.requiredLaw].title, lang)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
            {choice.passiveOptions?.map((opt, idx) => {
              const def = PASSIVES_BY_ID[opt.passiveId];
              const completes = (opt.completesEvolutions?.length ?? 0) > 0;
              const badgeCls = completes
                ? 'bg-[#0d261e] text-[#fde047]'
                : opt.isNew
                  ? 'bg-[#fde68a] text-[#0d261e]'
                  : 'bg-[#fed7aa] text-[#7c2d12]';
              const badgeLabel = completes
                ? lang === 'pt'
                  ? '★ EVOLUÇÃO'
                  : '★ EVOLVE'
                : opt.isNew
                  ? lang === 'pt'
                    ? 'NOVO ITEM'
                    : 'NEW ITEM'
                  : `${tText(UI_STRINGS.level, lang)} ${opt.nextLevel}`;
              const completedNames = (opt.completesEvolutions ?? [])
                .map((wId) => WEAPONS_BY_ID[wId]?.evolution?.name)
                .filter((n): n is NonNullable<typeof n> => Boolean(n))
                .map((n) => tText(n, lang))
                .join(', ');
              return (
                <button
                  key={opt.passiveId}
                  type="button"
                  data-gp-card="true"
                  onClick={() => onPickPassive(opt.passiveId)}
                  style={{ animationDelay: `${((choice.weaponOptions?.length ?? 0) + idx) * 70}ms` }}
                  className={`relative animate-card-pop group text-left rounded-2xl cursor-pointer short-landscape:p-2 short-landscape:gap-1.5 ${
                    isFour
                      ? 'flex flex-col items-start gap-1.5 sm:gap-2.5 p-2.5 sm:p-3.5 lg:p-4'
                      : 'flex md:flex-col short-landscape:flex-col items-start gap-3.5 p-3.5 lg:p-5'
                  } ${
                    completes
                      ? 'comic-card-evolve animate-gold-glow ring-2 ring-amber-400'
                      : 'comic-card hover:bg-[#fffef9]'
                  }`}
                >
                  <KeyCap className="absolute top-1.5 left-1.5">
                    {String((choice.weaponOptions?.length ?? 0) + idx + 1)}
                  </KeyCap>
                  <div
                    className={`flex items-center justify-between gap-1.5 shrink-0 short-landscape:w-full ${
                      isFour ? 'w-full' : 'md:w-full gap-2'
                    }`}
                  >
                    <PassiveEmblem
                      id={opt.passiveId}
                      className={
                        isFour
                          ? 'w-11 h-11 sm:w-14 sm:h-14 short-landscape:w-9 short-landscape:h-9'
                          : 'w-14 h-14 lg:w-16 lg:h-16 short-landscape:w-9 short-landscape:h-9'
                      }
                    />
                    <span
                      className={`${
                        isFour
                          ? 'inline-block text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5'
                          : 'hidden md:inline-block short-landscape:inline-block text-xs short-landscape:text-[10px] px-2.5 short-landscape:px-1.5 py-1 short-landscape:py-0.5'
                      } font-black rounded-lg border-2 border-[#0d261e] shadow-[1px_2px_0_#0d261e] leading-tight ${badgeCls}`}
                    >
                      {badgeLabel}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 w-full">
                    {!isFour && (
                      <div className="flex md:hidden short-landscape:hidden items-start justify-between gap-2 mb-1">
                        <h3 className="font-display text-base text-[#0d261e] leading-tight">{tText(def.name, lang)}</h3>
                        <span
                          className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-lg border-2 border-[#0d261e] ${badgeCls}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                    )}
                    <h3
                      className={
                        isFour
                          ? 'font-display text-sm sm:text-base lg:text-lg short-landscape:text-xs text-[#0d261e] leading-tight mb-1 short-landscape:mb-0.5'
                          : 'hidden md:block short-landscape:block font-display text-lg lg:text-xl short-landscape:text-sm text-[#0d261e] leading-snug mb-1.5 short-landscape:mb-0.5'
                      }
                    >
                      {tText(def.name, lang)}
                    </h3>
                    <p
                      className={`font-semibold text-[#234d3e] short-landscape:text-[11px] short-landscape:leading-snug ${
                        isFour ? 'text-[11px] sm:text-xs leading-snug' : 'text-xs sm:text-sm leading-relaxed'
                      }`}
                    >
                      {tText(def.description, lang)}
                    </p>
                    {completes && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#0d261e] text-[#fde047] border-2 border-[#0d261e] px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-black leading-tight shadow-[1px_2px_0_rgba(13,38,30,0.4)]">
                          <span>★</span>
                          <span>{lang === 'pt' ? 'Completa evolução!' : 'Completes an evolution!'}</span>
                        </span>
                        {completedNames && (
                          <span className="text-[10px] sm:text-[11px] font-black text-[#0d261e]">
                            → {completedNames}
                          </span>
                        )}
                      </div>
                    )}
                    <p
                      className={`mt-1.5 font-bold text-amber-900 leading-snug ${isFour ? 'text-[10px] sm:text-[11px]' : 'text-[11px]'}`}
                    >
                      ★ {lang === 'pt' ? 'Evolui:' : 'Evolves:'}{' '}
                      {WEAPONS.filter((w) => w.evolution?.pairedPassive === opt.passiveId)
                        .map((w) => tText(w.name, lang))
                        .join(', ')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {isLaw && choice.lawOptions && (
          <div className="grid grid-cols-1 md:grid-cols-3 short-landscape:grid short-landscape:grid-cols-3 gap-3 lg:gap-4 short-landscape:gap-2">
            {choice.lawOptions.map((lawId, idx) => {
              const law = LAWS_BY_ID[lawId];
              const completesList = choice.lawCompletesEvolutions?.[lawId] ?? [];
              const completes = completesList.length > 0;
              const completedNames = completesList
                .map((wId) => WEAPONS_BY_ID[wId]?.evolution?.name)
                .filter((n): n is NonNullable<typeof n> => Boolean(n))
                .map((n) => tText(n, lang))
                .join(', ');
              return (
                <div
                  key={lawId}
                  style={{ animationDelay: `${idx * 70}ms` }}
                  className={`relative animate-card-pop flex flex-col justify-between rounded-2xl p-4 lg:p-5 short-landscape:p-2.5 ${
                    completes ? 'comic-card-evolve animate-gold-glow ring-2 ring-amber-400' : 'comic-card'
                  }`}
                >
                  {!gamepadActive && <KeyCap className="absolute top-1.5 left-1.5">{String(idx + 1)}</KeyCap>}
                  <button
                    type="button"
                    data-gp-default={idx === 0 ? 'true' : undefined}
                    data-gp-card="true"
                    onFocus={() => setFocusedLawId(lawId)}
                    onMouseEnter={() => setFocusedLawId(lawId)}
                    onClick={() => onPickLaw(lawId)}
                    className="text-left flex-1 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5 short-landscape:mb-1">
                      <LawEmblem
                        id={lawId}
                        className="w-13 h-13 lg:w-15 lg:h-15 short-landscape:w-9 short-landscape:h-9"
                      />
                      <div className="flex flex-col items-end gap-1">
                        <span className="inline-flex items-center gap-1 text-xs short-landscape:text-[10px] font-black px-2.5 short-landscape:px-1.5 py-0.5 rounded-lg bg-emerald-200 text-[#0d261e] border-2 border-[#0d261e] shadow-[1px_2px_0_#0d261e]">
                          <SolarpunkSunIcon className="w-4 h-4 short-landscape:w-3 short-landscape:h-3" />+
                          {law.effects.solarpunkInstant}%
                        </span>
                        {law.mapId && (
                          <span className="short-landscape:hidden inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-md bg-sky-100 text-sky-950 border border-[#0d261e]/60">
                            🗺️ {lang === 'pt' ? `Mapa ${getMap(law.mapId).order}` : `Map ${getMap(law.mapId).order}`} •{' '}
                            {getMap(law.mapId).cityName}
                          </span>
                        )}
                      </div>
                    </div>
                    {completes && (
                      <div className="mb-2 short-landscape:mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-[#0d261e] text-[#fde047] border-2 border-[#0d261e] px-2 py-0.5 text-[11px] short-landscape:text-[10px] font-black leading-tight shadow-[1px_2px_0_rgba(13,38,30,0.4)]">
                          <span>★</span>
                          <span>{lang === 'pt' ? 'Completa evolução!' : 'Completes an evolution!'}</span>
                        </span>
                        {completedNames && (
                          <span className="text-[11px] short-landscape:text-[10px] font-black text-[#0d261e]">
                            → {completedNames}
                          </span>
                        )}
                      </div>
                    )}
                    <h3 className="font-display text-base lg:text-xl short-landscape:text-sm text-[#0d261e] group-hover:text-emerald-800 mb-1.5 short-landscape:mb-0.5 leading-snug">
                      {tText(law.title, lang)}
                    </h3>
                    <p className="text-xs lg:text-sm short-landscape:text-[11px] font-extrabold text-emerald-800 mb-2 short-landscape:mb-1 leading-snug">
                      {tText(law.shortEffect, lang)}
                    </p>
                    <p className="text-xs short-landscape:text-[10px] font-semibold text-[#2d5244] leading-relaxed short-landscape:leading-snug short-landscape:line-clamp-2 border-t-2 border-dashed border-[#0d261e]/20 pt-2 short-landscape:pt-1">
                      {tText(law.realProposalSummary, lang)}
                    </p>
                  </button>

                  <div className="mt-3.5 short-landscape:mt-1.5 pt-2.5 short-landscape:pt-1.5 border-t-2 border-[#0d261e]/15 flex items-center justify-between gap-2">
                    <a
                      href={tText(law.proposalUrl, lang)}
                      target="_blank"
                      rel="noreferrer"
                      data-gp-skip="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (desktopApp) {
                          e.preventDefault();
                          openLawProposal(lawId);
                        } else {
                          track('proposal_open', { law: law.id, from: 'choice' });
                          onOpenProposalLink(lawId);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-extrabold text-sky-800 hover:underline"
                    >
                      <span>
                        {law.sourceLabel
                          ? lang === 'pt'
                            ? 'Fonte pública'
                            : 'Public source'
                          : tText(UI_STRINGS.readProposal, lang)}
                      </span>
                      {desktopApp ? (
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </a>
                    <button
                      type="button"
                      data-gp-skip="true"
                      onClick={() => onPickLaw(lawId)}
                      className="comic-btn-gold inline-flex items-center gap-1.5 rounded-xl text-xs lg:text-sm font-display px-4 py-1.5 cursor-pointer"
                    >
                      <span>{lang === 'pt' ? 'Aprovar' : 'Pass'}</span>
                      {gamepadActive && activeLawId === lawId && <KeyCap gamepad>A</KeyCap>}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact Owned Arsenal & Passives Bar so players can verify pairings before picking */}
      {!isLaw && hud && (ownedWeapons.length > 0 || ownedPassives.length > 0) && (
        <div
          data-choice-arsenal
          className="shrink-0 px-3 sm:px-6 py-2 bg-[#fbf4e2] border-t-2 border-[#0d261e]/15 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-900/80 mr-0.5">
              {lang === 'pt' ? `Armas ${ownedWeapons.length}/4` : `Weapons ${ownedWeapons.length}/4`}
            </span>
            {ownedWeapons.map(([wId, lv]) => (
              <span
                key={wId}
                title={tText(WEAPONS_BY_ID[wId].name, lang)}
                className={`inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#0d261e] px-1.5 py-0.5 text-[10px] font-black leading-none ${
                  evolvedSet.has(wId) ? 'bg-[#fde047] text-[#0d261e]' : 'bg-[#fffdf7] text-[#0d261e]'
                }`}
              >
                <WeaponEmblem id={wId} className="w-4 h-4 rounded-sm border-0 shadow-none p-0 shrink-0" />
                <span>{evolvedSet.has(wId) ? '★' : `Nv.${lv}`}</span>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-900/80 mr-0.5">
              {lang === 'pt'
                ? `Itens ${ownedPassives.length}/${hud.maxPassives}`
                : `Items ${ownedPassives.length}/${hud.maxPassives}`}
            </span>
            {ownedPassives.map(([pId, lv]) => (
              <span
                key={pId}
                title={tText(PASSIVES_BY_ID[pId].name, lang)}
                className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[#0d261e] bg-[#fffdf7] px-1.5 py-0.5 text-[10px] font-black text-[#0d261e] leading-none"
              >
                <PassiveEmblem id={pId} bare className="w-4 h-4 shrink-0" />
                <span>Nv.{lv}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Reroll Comic Footer — single clean row: Reroll on left, Auto on right */}
      <div className="shrink-0 px-3 sm:px-6 py-3 short-landscape:py-1.5 short-landscape:px-3 bg-[#efe0bb] border-t-[3px] border-[#0d261e] flex flex-nowrap items-center justify-between gap-2">
        <button
          type="button"
          data-gp-x="true"
          disabled={!choice.canReroll}
          onClick={onReroll}
          className={`flex-1 sm:flex-initial min-h-[44px] short-landscape:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-display whitespace-nowrap ${
            choice.canReroll ? 'comic-btn-cream cursor-pointer' : 'comic-btn-disabled'
          }`}
        >
          <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="max-[400px]:hidden truncate">{lang === 'pt' ? 'Sortear novamente' : 'Reroll'}</span>
          <span className="hidden max-[400px]:inline">{lang === 'pt' ? 'Sortear' : 'Reroll'}</span>
          <KeyCap gamepad={gamepadActive}>{gamepadActive ? 'X' : 'R'}</KeyCap>
          {isFreeReroll ? (
            <span className="inline-flex items-center rounded-md bg-emerald-200 border border-[#0d261e] px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-emerald-950 leading-none shrink-0">
              {lang === 'pt' ? 'Grátis' : 'Free'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 font-black text-amber-800 shrink-0">
              <GratitudeCrestIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {choice.rerollCost}
            </span>
          )}
        </button>
        {isLaw && gamepadActive && activeLawId && (
          <button
            type="button"
            data-gp-y="true"
            onClick={() => openLawProposal(activeLawId)}
            className="min-h-[44px] short-landscape:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs sm:text-sm font-display comic-btn-cream cursor-pointer whitespace-nowrap"
          >
            {desktopApp ? (
              <Smartphone className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <ExternalLink className="w-4 h-4 text-sky-700 shrink-0" />
            )}
            <span>{lang === 'pt' ? 'Ler proposta' : 'Read proposal'}</span>
            <KeyCap gamepad>Y</KeyCap>
          </button>
        )}
        {!isLaw && onAutoFromNow && (
          <button
            type="button"
            data-gp-y="true"
            onClick={onAutoFromNow}
            title={
              lang === 'pt'
                ? 'Escolhe sozinho daqui pra frente (pode desligar no menu de pausa)'
                : 'Picks for you from now on (turn it off in the pause menu)'
            }
            className="flex-1 sm:flex-initial min-h-[44px] short-landscape:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-display comic-btn-cream cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 shrink-0" />
            <span className="max-[400px]:hidden truncate">
              {lang === 'pt' ? 'Auto daqui pra frente' : 'Auto from now on'}
            </span>
            <span className="hidden max-[400px]:inline">Auto</span>
            {gamepadActive && <KeyCap gamepad>Y</KeyCap>}
          </button>
        )}
      </div>
      {qrProposal && <ProposalQrModal proposal={qrProposal} lang={lang} onClose={() => setQrProposal(null)} />}
    </ComicModal>
  );
}
