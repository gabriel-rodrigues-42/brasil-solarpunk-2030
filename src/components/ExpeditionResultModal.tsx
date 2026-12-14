import { ArrowRight, Backpack, RotateCcw, Sparkles, Trophy, Unlock } from 'lucide-react';
import { getExpedition } from '../data/expeditions';
import { GEAR_BY_ID, GEAR_SLOT_ICON_URL, RARITY_META } from '../data/gear';
import { getMap } from '../data/maps';
import type { Lang } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import type { ExpeditionSummary } from '../game/expedition/types';
import { ComicModal } from './ComicModal';

const ICON_SHARD = assetUrl('/assets/expedition/icons/icon_shard.webp');
const ICON_GRAT = assetUrl('/assets/icons/icon_gratitude.webp');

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
    <ComicModal panelClassName="max-w-lg overflow-y-auto" overlayClassName="z-50 p-4">
      <div className="bg-[#0b2019] text-[#ecfdf5] rounded-2xl border-[3px] border-[#0d261e] overflow-hidden">
        {/* Banner */}
        <div
          className={`px-5 py-4 text-center border-b-2 border-[#0d261e] ${
            summary.victory
              ? 'bg-gradient-to-b from-[#065f46] to-[#0b2019]'
              : 'bg-gradient-to-b from-[#4c0519] to-[#0b2019]'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0d261e] border border-[#facc15] px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#fde047]">
            {summary.victory ? <Trophy className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
            {exp.title[lang]}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-white mt-1.5">
            {summary.victory
              ? lang === 'pt'
                ? 'Expedição Concluída!'
                : 'Expedition Complete!'
              : lang === 'pt'
                ? 'Você caiu na trilha!'
                : 'Fallen on the Trail!'}
          </h2>
          <p className="text-xs sm:text-sm text-[#d1fae5]/90 mt-1">
            {summary.victory
              ? exp.victoryBrief[lang]
              : lang === 'pt'
                ? 'Volte ao último acampamento com vida cheia e equipamentos preservados.'
                : 'Respawn at your last camp checkpoint with full HP and all loot kept.'}
          </p>
        </div>

        {/* Stats & Loot */}
        <div className="p-4 space-y-3">
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-xl bg-[#102c22] border border-[#34d399]/30 py-2 px-1">
              <div className="text-[10px] font-bold text-[#a7f3d0]">{lang === 'pt' ? 'Tempo' : 'Time'}</div>
              <div className="font-display text-base text-white">{mins}:{secs}</div>
            </div>
            <div className="rounded-xl bg-[#102c22] border border-[#34d399]/30 py-2 px-1">
              <div className="text-[10px] font-bold text-[#a7f3d0]">{lang === 'pt' ? 'Alvos' : 'Foes'}</div>
              <div className="font-display text-base text-white">{summary.mobsDefeated}</div>
            </div>
            <div className="rounded-xl bg-[#102c22] border border-[#34d399]/30 py-2 px-1">
              <div className="text-[10px] font-bold text-[#a7f3d0] inline-flex items-center justify-center gap-1">
                <img src={ICON_SHARD} alt="" className="w-3 h-3 object-contain" />
                {lang === 'pt' ? 'Frag.' : 'Shards'}
              </div>
              <div className="font-display text-base text-[#38bdf8]">+{summary.shardsEarned}</div>
            </div>
            <div className="rounded-xl bg-[#102c22] border border-[#34d399]/30 py-2 px-1">
              <div className="text-[10px] font-bold text-[#a7f3d0] inline-flex items-center justify-center gap-1">
                <img src={ICON_GRAT} alt="" className="w-3 h-3 object-contain" />
                Meta
              </div>
              <div className="font-display text-base text-[#fde047]">+{summary.metaGratitudeEarned}</div>
            </div>
          </div>

          {summary.lootedGearIds.length > 0 && (
            <div className="rounded-xl bg-[#071611] border border-[#facc15]/40 p-3">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#fde047] flex items-center gap-1 mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                {lang === 'pt' ? 'Equipamentos Obtidos' : 'Gear Looted'}
              </div>
              <div className="flex flex-wrap gap-2">
                {summary.lootedGearIds.map((id) => {
                  const def = GEAR_BY_ID[id];
                  if (!def) return null;
                  const rMeta = RARITY_META[def.rarity];
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold"
                      style={{ borderColor: rMeta.border, backgroundColor: rMeta.bg, color: rMeta.color }}
                    >
                      <img src={GEAR_SLOT_ICON_URL[def.slot]} alt="" className="w-4 h-4 object-contain" />
                      <span>{def.name[lang]}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {summary.victory && (
            <div className="rounded-xl bg-[#064e3b]/55 border-2 border-[#4ade80] px-3 py-2 text-xs font-bold text-[#d1fae5] flex items-center justify-center gap-1.5 text-center">
              <Unlock className="w-4 h-4 text-[#4ade80] shrink-0" />
              <span>
                {lang === 'pt'
                  ? `Ato II liberado: Mandato — ${map.mandate.pt} (${map.cityName})!`
                  : `Act II unlocked: Mandate — ${map.mandate.en} (${map.cityName})!`}
              </span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col gap-2 pt-1">
            {summary.victory ? (
              <button
                type="button"
                onClick={onLaunchActTwo}
                className="w-full comic-btn-gold rounded-2xl py-3 px-4 font-display text-lg inline-flex items-center justify-center gap-2 cursor-pointer"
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
                className="w-full comic-btn-gold rounded-2xl py-3 px-4 font-display text-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" />
                <span>{lang === 'pt' ? 'Voltar ao Acampamento' : 'Respawn at Checkpoint'}</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenGear}
                className="comic-btn-cream rounded-xl py-2 px-3 font-display text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Backpack className="w-4 h-4" />
                <span>{lang === 'pt' ? 'Equipar Gear' : 'Equip Gear'}</span>
              </button>
              <button
                type="button"
                onClick={summary.victory ? onReplay : onBackToTitle}
                className="rounded-xl py-2 px-3 font-display text-sm bg-[#123127] hover:bg-[#184134] border-2 border-[#34d399]/40 text-[#d1fae5] cursor-pointer"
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
    </ComicModal>
  );
}
