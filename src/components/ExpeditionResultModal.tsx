import { ArrowRight, Flame, Home, RotateCcw, Sparkles, Trophy, Unlock } from 'lucide-react';
import { getExpedition } from '../data/expeditions';
import { GEAR_BY_ID, GEAR_SLOT_ICON_URL, RARITY_META, type GearRarity } from '../data/gear';
import { getMap } from '../data/maps';
import type { Lang } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import type { ExpeditionSummary } from '../game/expedition/types';
import { ComicModal } from './ComicModal';
import { HeroPortraitBadge } from './GameIcons';

const ICON_SHARD = assetUrl('/assets/expedition/icons/icon_shard.webp');
const ICON_GRAT = assetUrl('/assets/icons/icon_gratitude.webp');
const ICON_GEAR_BAG = assetUrl('/assets/expedition/icons/icon_gear_bag.webp');

const LIGHT_RARITY_PILL: Record<GearRarity, { bg: string; text: string; badgeBg: string; badgeText: string }> = {
  common: {
    bg: 'bg-emerald-100',
    text: 'text-[#064e3b]',
    badgeBg: 'bg-emerald-600',
    badgeText: 'text-white',
  },
  rare: {
    bg: 'bg-sky-100',
    text: 'text-[#0c4a6e]',
    badgeBg: 'bg-sky-600',
    badgeText: 'text-white',
  },
  epic: {
    bg: 'bg-purple-100',
    text: 'text-[#4c1d95]',
    badgeBg: 'bg-purple-600',
    badgeText: 'text-white',
  },
  solar: {
    bg: 'bg-amber-100',
    text: 'text-[#78350f]',
    badgeBg: 'bg-amber-500',
    badgeText: 'text-[#0d261e]',
  },
};

interface ExpeditionResultModalProps {
  lang: Lang;
  summary: ExpeditionSummary;
  onLaunchActTwo: () => void;
  onLaunchNextChapter?: () => void;
  onOpenGear: () => void;
  onRetryCheckpoint: () => void;
  onReplay: () => void;
  onBackToTitle: () => void;
}

export function ExpeditionResultModal({
  lang,
  summary,
  onLaunchActTwo,
  onLaunchNextChapter,
  onOpenGear,
  onRetryCheckpoint,
  onReplay,
  onBackToTitle,
}: ExpeditionResultModalProps) {
  const exp = getExpedition(summary.mapId);
  const map = getMap(summary.mapId);
  const nextMapDef = map.nextMap ? getMap(map.nextMap) : null;
  const mins = Math.floor(summary.timeSec / 60);
  const secs = String(summary.timeSec % 60).padStart(2, '0');

  return (
    <ComicModal
      overlayClassName="p-3.5"
      panelClassName="max-w-lg flex flex-col"
      ariaLabel={
        summary.victory
          ? lang === 'pt'
            ? 'Expedição Concluída'
            : 'Expedition Complete'
          : lang === 'pt'
            ? 'Você caiu na trilha'
            : 'Fallen on the Trail'
      }
    >
      {/* Scrollable Sunlit Content */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-5 short-landscape:p-3 space-y-3.5 short-landscape:space-y-2.5">
        {/* Header Row: Portrait + Chapter Pill + Ribbon + Narrative Speech Bubble */}
        <div className="flex items-start gap-3 short-landscape:items-center">
          <HeroPortraitBadge
            mood={summary.victory ? 'victory' : 'resolute'}
            className="w-16 h-16 sm:w-20 sm:h-20 short-landscape:w-12 short-landscape:h-12"
          />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span
                className={`inline-flex items-center gap-1 rounded-lg border-2 border-[#0d261e] px-2 py-0.5 text-[11px] font-black text-[#0d261e] ${
                  summary.victory ? 'bg-emerald-200' : 'bg-rose-200'
                }`}
              >
                {summary.victory ? (
                  <Trophy className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{exp.title[lang]}</span>
              </span>
              {summary.heroic && (
                <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#0d261e] bg-rose-700 px-2 py-0.5 text-[11px] font-black text-[#fde047]">
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'pt' ? 'HERÓICO • 2×' : 'HEROIC • 2×'}</span>
                </span>
              )}
            </div>

            <div
              className={`${
                summary.victory ? 'comic-ribbon-gold' : 'comic-ribbon-crimson'
              } rounded-xl px-3 py-0.5 text-lg sm:text-xl font-display leading-tight`}
            >
              {summary.victory
                ? lang === 'pt'
                  ? 'Expedição Concluída!'
                  : 'Expedition Complete!'
                : lang === 'pt'
                  ? 'Você caiu na trilha!'
                  : 'Fallen on the Trail!'}
            </div>

            <div className="comic-speech rounded-2xl px-3 py-1.5 mt-2 text-xs font-bold leading-snug">
              {summary.victory
                ? exp.victoryBrief[lang]
                : lang === 'pt'
                  ? 'Volte ao último acampamento com vida cheia e equipamentos preservados.'
                  : 'Respawn at your last camp checkpoint with full HP and all loot kept.'}
            </div>
          </div>
        </div>

        {/* 4-Column Comic Stat Stamps (2x2 on narrow portrait phones, 4-col on sm+ and short-landscape) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 short-landscape:grid-cols-4 gap-2 text-center">
          <div className="comic-stat-box rounded-2xl py-2.5 px-1">
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
              {lang === 'pt' ? 'Tempo' : 'Time'}
            </div>
            <div className="font-display text-base sm:text-lg text-[#0d261e] mt-0.5 tabular-nums">
              {mins}:{secs}
            </div>
          </div>

          <div className="comic-stat-box rounded-2xl py-2.5 px-1">
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
              {lang === 'pt' ? 'Alvos' : 'Foes'}
            </div>
            <div className="font-display text-base sm:text-lg text-rose-700 mt-0.5 tabular-nums">
              {summary.mobsDefeated}
            </div>
          </div>

          <div className="comic-stat-box rounded-2xl py-2.5 px-1">
            <div className="text-[10px] font-black uppercase tracking-wider text-sky-800 inline-flex items-center justify-center gap-1">
              <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain shrink-0" />
              <span>{lang === 'pt' ? 'Frag.' : 'Shards'}</span>
            </div>
            <div className="font-display text-base sm:text-lg text-sky-700 mt-0.5 tabular-nums">
              +{summary.shardsEarned}
            </div>
          </div>

          <div className="comic-stat-box rounded-2xl py-2.5 px-1 bg-[#fffbeb]">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-800 inline-flex items-center justify-center gap-1">
              <img src={ICON_GRAT} alt="" className="w-3.5 h-3.5 object-contain shrink-0" />
              <span>Meta</span>
            </div>
            <div className="font-display text-base sm:text-lg text-amber-700 mt-0.5 tabular-nums">
              +{summary.metaGratitudeEarned}
            </div>
          </div>
        </div>

        {/* Gear Looted Card */}
        {summary.lootedGearIds.length > 0 && (
          <div className="bg-[#fffdf7] border-2 border-[#0d261e] shadow-[0_3px_0_#0d261e] rounded-2xl p-3">
            <div className="text-xs font-black uppercase tracking-wider text-[#0d261e] flex items-center gap-1.5 mb-2.5">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{lang === 'pt' ? 'Equipamentos Obtidos' : 'Gear Looted'}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {summary.lootedGearIds.map((id, idx) => {
                const def = GEAR_BY_ID[id];
                if (!def) return null;
                const rMeta = RARITY_META[def.rarity];
                const pillStyle = LIGHT_RARITY_PILL[def.rarity];
                return (
                  <span
                    key={`${id}-${idx}`}
                    className={`inline-flex items-center gap-2 rounded-xl border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-2.5 py-1.5 text-xs font-extrabold ${pillStyle.bg} ${pillStyle.text}`}
                  >
                    <span
                      className="w-6 h-6 rounded-lg border-[1.5px] border-[#0d261e] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: rMeta.border }}
                    >
                      <img src={GEAR_SLOT_ICON_URL[def.slot]} alt="" className="w-4 h-4 object-contain" />
                    </span>
                    <span className="leading-tight">{def.name[lang]}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider border border-[#0d261e]/40 ${pillStyle.badgeBg} ${pillStyle.badgeText}`}
                    >
                      {rMeta.label[lang]}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Act II & Dual-Track Next Chapter Unlock Banner */}
        {summary.victory && (
          <div className="rounded-2xl bg-emerald-100 border-2 border-[#0d261e] shadow-[0_3px_0_#0d261e] px-3.5 py-2.5 text-xs sm:text-sm font-extrabold text-[#0d261e] flex items-center justify-center gap-2 text-center">
            <Unlock className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              {nextMapDef
                ? lang === 'pt'
                  ? `Liberados: Ato II (${map.cityName}) e Capítulo ${nextMapDef.order} ARPG (${nextMapDef.cityName})!`
                  : `Unlocked: Act II (${map.cityName}) & Chapter ${nextMapDef.order} ARPG (${nextMapDef.cityName})!`
                : lang === 'pt'
                  ? `Ato II liberado: Mandato — ${map.mandate.pt} (${map.cityName})!`
                  : `Act II unlocked: Mandate — ${map.mandate.en} (${map.cityName})!`}
            </span>
          </div>
        )}
      </div>

      {/* Pinned Bottom Footer */}
      <div className="shrink-0 border-t-2 border-[#0d261e]/15 bg-[#fffaf0]/95 px-4 sm:px-5 pt-3 pb-3 short-landscape:px-3 short-landscape:py-2 flex flex-col gap-2 short-landscape:flex-row short-landscape:items-stretch">
        {summary.victory ? (
          <div className="flex flex-col gap-2 w-full short-landscape:contents">
            <button
              type="button"
              onClick={onLaunchActTwo}
              className="w-full short-landscape:w-auto short-landscape:flex-[1.5] min-h-[50px] short-landscape:min-h-[42px] comic-btn-gold rounded-2xl py-2.5 short-landscape:py-2 px-4 short-landscape:px-3 font-display text-base sm:text-lg short-landscape:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="truncate">
                {lang === 'pt' ? `Jogar Ato II: ${map.mandate.pt}` : `Play Act II: ${map.mandate.en}`}
              </span>
              <ArrowRight className="w-5 h-5 short-landscape:w-4 short-landscape:h-4 shrink-0" />
            </button>
            {nextMapDef && onLaunchNextChapter && (
              <button
                type="button"
                onClick={onLaunchNextChapter}
                className="w-full short-landscape:w-auto short-landscape:flex-[1.3] min-h-[44px] short-landscape:min-h-[42px] comic-btn-emerald rounded-2xl py-2 px-3.5 font-display text-sm sm:text-base short-landscape:text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="truncate">
                  {lang === 'pt'
                    ? `Avançar ARPG: Cap. ${nextMapDef.order} • ${nextMapDef.cityName}`
                    : `Next ARPG: Ch. ${nextMapDef.order} • ${nextMapDef.cityName}`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={onRetryCheckpoint}
            className="w-full short-landscape:w-auto short-landscape:flex-[1.6] min-h-[52px] short-landscape:min-h-[42px] comic-btn-gold rounded-2xl py-3 short-landscape:py-2 px-4 short-landscape:px-3 font-display text-lg sm:text-xl short-landscape:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5 short-landscape:w-4 short-landscape:h-4 shrink-0" />
            <span className="truncate">{lang === 'pt' ? 'Voltar ao Acampamento' : 'Respawn at Checkpoint'}</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-2 short-landscape:contents">
          <button
            type="button"
            onClick={onOpenGear}
            className="min-h-[46px] short-landscape:min-h-[42px] short-landscape:flex-1 comic-btn-cream rounded-2xl py-2.5 short-landscape:py-2 px-3 short-landscape:px-2.5 font-display text-sm sm:text-base short-landscape:text-xs inline-flex items-center justify-center gap-2 short-landscape:gap-1.5 cursor-pointer"
          >
            <img
              src={ICON_GEAR_BAG}
              alt=""
              className="w-5 h-5 short-landscape:w-4 short-landscape:h-4 object-contain shrink-0"
            />
            <span className="truncate">{lang === 'pt' ? 'Equipar Gear' : 'Equip Gear'}</span>
          </button>
          <button
            type="button"
            onClick={summary.victory ? onReplay : onBackToTitle}
            className="min-h-[46px] short-landscape:min-h-[42px] short-landscape:flex-1 comic-btn-cream rounded-2xl py-2.5 short-landscape:py-2 px-3 short-landscape:px-2.5 font-display text-sm sm:text-base short-landscape:text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {summary.victory ? (
              <>
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span className="truncate">{lang === 'pt' ? 'Rejogar Ato I' : 'Replay Act I'}</span>
              </>
            ) : (
              <>
                <Home className="w-4 h-4 shrink-0" />
                <span className="truncate">{lang === 'pt' ? 'Tela Inicial' : 'Title Screen'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </ComicModal>
  );
}
