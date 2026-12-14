import { ArrowRight, RotateCcw, Sparkles, Trophy, Unlock } from 'lucide-react';
import { getExpedition } from '../data/expeditions';
import { GEAR_BY_ID, GEAR_SLOT_ICON_URL, RARITY_META } from '../data/gear';
import { getMap } from '../data/maps';
import type { Lang } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import type { ExpeditionSummary } from '../game/expedition/types';

const ICON_SHARD = assetUrl('/assets/expedition/icons/icon_shard.webp');
const ICON_GRAT = assetUrl('/assets/icons/icon_gratitude.webp');
const ICON_GEAR_BAG = assetUrl('/assets/expedition/icons/icon_gear_bag.webp');

interface ExpeditionResultModalProps {
  lang: Lang;
  summary: ExpeditionSummary;
  onLaunchActTwo: () => void;
  onOpenGear: () => void;
  onRetryCheckpoint: () => void;
  onReplay: () => void;
  onBackToTitle: () => void;
}

export function ExpeditionResultModal({
  lang,
  summary,
  onLaunchActTwo,
  onOpenGear,
  onRetryCheckpoint,
  onReplay,
  onBackToTitle,
}: ExpeditionResultModalProps) {
  const exp = getExpedition(summary.mapId);
  const map = getMap(summary.mapId);
  const mins = Math.floor(summary.timeSec / 60);
  const secs = String(summary.timeSec % 60).padStart(2, '0');

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 app-viewport z-50 md:bg-[#05120e]/82 md:backdrop-blur-sm md:flex md:items-center md:justify-center md:p-5"
    >
      {/* True full-screen edge-to-edge dark Solarpunk dialog on mobile; centered sleek frame on desktop */}
      <div className="w-full h-full md:max-w-xl md:max-h-[90vh] md:rounded-3xl md:border-[3px] md:border-[#34d399]/40 md:shadow-2xl bg-[#071913] text-[#ecfdf5] flex flex-col overflow-hidden">
        {/* Top Hero Banner */}
        <div
          className={`shrink-0 safe-top px-5 pb-5 text-center border-b border-[#34d399]/25 ${
            summary.victory
              ? 'bg-gradient-to-b from-[#065f46] via-[#09382b] to-[#071913]'
              : 'bg-gradient-to-b from-[#4c0519] via-[#2c0a14] to-[#071913]'
          }`}
        >
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#0d261e] border border-[#facc15] px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-[#fde047]">
            {summary.victory ? <Trophy className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
            <span>{exp.title[lang]}</span>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl text-white mt-2.5 leading-tight">
            {summary.victory
              ? lang === 'pt'
                ? 'Expedição Concluída!'
                : 'Expedition Complete!'
              : lang === 'pt'
                ? 'Você caiu na trilha!'
                : 'Fallen on the Trail!'}
          </h2>
          <p className="text-sm text-[#d1fae5]/90 mt-1.5 max-w-md mx-auto leading-snug">
            {summary.victory
              ? exp.victoryBrief[lang]
              : lang === 'pt'
                ? 'Volte ao último acampamento com vida cheia e equipamentos preservados.'
                : 'Respawn at your last camp checkpoint with full HP and all loot kept.'}
          </p>
        </div>

        {/* Scrollable Middle Content: Stats, Looted Gear & Unlock Banner */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4">
          <div className="grid grid-cols-4 gap-2.5 text-center">
            <div className="rounded-2xl bg-[#0f2c22] border border-[#34d399]/35 py-3 px-1">
              <div className="text-[11px] font-bold text-[#a7f3d0]">{lang === 'pt' ? 'Tempo' : 'Time'}</div>
              <div className="font-display text-lg text-white mt-0.5 tabular-nums">
                {mins}:{secs}
              </div>
            </div>
            <div className="rounded-2xl bg-[#0f2c22] border border-[#34d399]/35 py-3 px-1">
              <div className="text-[11px] font-bold text-[#a7f3d0]">{lang === 'pt' ? 'Alvos' : 'Foes'}</div>
              <div className="font-display text-lg text-white mt-0.5 tabular-nums">{summary.mobsDefeated}</div>
            </div>
            <div className="rounded-2xl bg-[#0f2c22] border border-[#34d399]/35 py-3 px-1">
              <div className="text-[11px] font-bold text-[#a7f3d0] inline-flex items-center justify-center gap-1">
                <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain" />
                {lang === 'pt' ? 'Frag.' : 'Shards'}
              </div>
              <div className="font-display text-lg text-[#38bdf8] mt-0.5 tabular-nums">+{summary.shardsEarned}</div>
            </div>
            <div className="rounded-2xl bg-[#0f2c22] border border-[#34d399]/35 py-3 px-1">
              <div className="text-[11px] font-bold text-[#a7f3d0] inline-flex items-center justify-center gap-1">
                <img src={ICON_GRAT} alt="" className="w-3.5 h-3.5 object-contain" />
                Meta
              </div>
              <div className="font-display text-lg text-[#fde047] mt-0.5 tabular-nums">
                +{summary.metaGratitudeEarned}
              </div>
            </div>
          </div>

          {summary.lootedGearIds.length > 0 && (
            <div className="rounded-2xl bg-[#05130e] border border-[#facc15]/40 p-3.5">
              <div className="text-xs font-black uppercase tracking-wider text-[#fde047] flex items-center gap-1.5 mb-2.5">
                <Sparkles className="w-4 h-4" />
                <span>{lang === 'pt' ? 'Equipamentos Obtidos' : 'Gear Looted'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {summary.lootedGearIds.map((id) => {
                  const def = GEAR_BY_ID[id];
                  if (!def) return null;
                  const rMeta = RARITY_META[def.rarity];
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-bold"
                      style={{ borderColor: rMeta.border, backgroundColor: rMeta.bg, color: rMeta.color }}
                    >
                      <img src={GEAR_SLOT_ICON_URL[def.slot]} alt="" className="w-5 h-5 object-contain" />
                      <span>{def.name[lang]}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {summary.victory && (
            <div className="rounded-2xl bg-[#064e3b]/55 border-2 border-[#4ade80] px-4 py-3 text-xs sm:text-sm font-bold text-[#d1fae5] flex items-center justify-center gap-2 text-center">
              <Unlock className="w-4 h-4 text-[#4ade80] shrink-0" />
              <span>
                {lang === 'pt'
                  ? `Ato II liberado: Mandato — ${map.mandate.pt} (${map.cityName})!`
                  : `Act II unlocked: Mandate — ${map.mandate.en} (${map.cityName})!`}
              </span>
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Dock */}
        <div className="shrink-0 safe-bottom px-4 pt-3 bg-[#0a2119] border-t border-[#34d399]/30 flex flex-col gap-2.5">
          {summary.victory ? (
            <button
              type="button"
              onClick={onLaunchActTwo}
              className="w-full min-h-[54px] comic-btn-gold rounded-2xl py-3 px-4 font-display text-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                {lang === 'pt' ? `Jogar Ato II: ${map.mandate.pt}` : `Play Act II: ${map.mandate.en}`}
              </span>
              <ArrowRight className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onRetryCheckpoint}
              className="w-full min-h-[54px] comic-btn-gold rounded-2xl py-3 px-4 font-display text-xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
              <span>{lang === 'pt' ? 'Voltar ao Acampamento' : 'Respawn at Checkpoint'}</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenGear}
              className="min-h-[48px] comic-btn-cream rounded-2xl py-2.5 px-3 font-display text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <img src={ICON_GEAR_BAG} alt="" className="w-5 h-5 object-contain" />
              <span>{lang === 'pt' ? 'Equipar Gear' : 'Equip Gear'}</span>
            </button>
            <button
              type="button"
              onClick={summary.victory ? onReplay : onBackToTitle}
              className="min-h-[48px] rounded-2xl py-2.5 px-3 font-display text-base bg-[#123127] active:bg-[#1a4738] border-2 border-[#34d399]/40 text-[#d1fae5] cursor-pointer"
            >
              {summary.victory
                ? lang === 'pt'
                  ? 'Rejogar Ato I'
                  : 'Replay Act I'
                : lang === 'pt'
                  ? 'Tela Inicial'
                  : 'Title Screen'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
