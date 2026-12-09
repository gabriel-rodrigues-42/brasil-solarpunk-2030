import { useCallback, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ComicModal } from './ComicModal';
import { KeyCap, useHotkeys } from './KeyCap';
import type { RelicModalPayload } from '../game/types';
import { RELICS_BY_ID, type RelicId } from '../data/relics';
import { tText, type Lang } from '../i18n/translations';
import { GratitudeCrestIcon, HeroPortraitBadge } from './GameIcons';

interface RelicModalProps {
  payload: RelicModalPayload;
  lang: Lang;
  onBuyRelic: (id: RelicId) => void;
  onClose: () => void;
}

/** Travelling "Feira Livre" 3-relic picker modal (pauses the run like ChoiceModal). */
export function RelicModal({ payload, lang, onBuyRelic, onClose }: RelicModalProps) {
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, [payload]);

  const onHotkey = useCallback(
    (e: KeyboardEvent) => {
      if (performance.now() - shownAt.current < 350) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= payload.options.length) {
        const opt = payload.options[n - 1];
        if (opt && payload.gratitude >= opt.cost) {
          e.preventDefault();
          onBuyRelic(opt.relicId);
        }
      }
    },
    [payload, onBuyRelic, onClose],
  );
  useHotkeys(onHotkey);

  return (
    <ComicModal overlayClassName="p-3 sm:p-5" panelClassName="max-w-3xl flex flex-col">
      {/* Header */}
      <div className="shrink-0 border-b-[2.5px] border-[#0d261e]/15 bg-[#fffdf7]/80 px-4 sm:px-5 pt-3.5 pb-3">
        <div className="flex items-center gap-3">
          <HeroPortraitBadge mood="coach" className="w-14 h-14 sm:w-16 sm:h-16" />
          <div className="flex-1 min-w-0">
            <div className="comic-ribbon-gold rounded-xl px-3 py-0.5 text-xs sm:text-sm lg:text-base font-display tracking-wider uppercase inline-flex items-center gap-1.5">
              <span aria-hidden>🎪</span>
              <span>{lang === 'pt' ? 'FEIRA LIVRE — RELÍQUIAS' : 'STREET FAIR — RELICS'}</span>
            </div>
            <div className="comic-speech rounded-2xl px-3 py-1.5 mt-1.5 text-xs sm:text-sm font-bold leading-snug">
              {lang === 'pt'
                ? 'Escolha até 1 relíquia válida para o resto desta partida — ou siga em frente sem gastar!'
                : 'Pick up to 1 relic for the rest of this run — or walk away with zero penalty!'}
            </div>
          </div>
        </div>
      </div>

      {/* 3 Relic Cards */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {payload.options.map((opt, idx) => {
            const def = RELICS_BY_ID[opt.relicId];
            const canAfford = payload.gratitude >= opt.cost;
            return (
              <div
                key={opt.relicId}
                data-relic-card={opt.relicId}
                style={{ animationDelay: `${idx * 70}ms` }}
                className={`relative animate-card-pop rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 ${
                  canAfford ? 'comic-card bg-[#fffdf7]' : 'rounded-2xl border-[2.5px] border-[#0d261e]/45 bg-[#e7dac0]/85 opacity-80'
                }`}
              >
                <KeyCap className="absolute top-1.5 left-1.5">{String(idx + 1)}</KeyCap>
                <div className="flex md:flex-col items-start gap-3 md:gap-2">
                  <div className="flex items-center justify-between md:w-full gap-2 shrink-0">
                    <div
                      className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl ${def.accent} border-[2.5px] border-[#0d261e] shadow-[2px_3px_0_#0d261e] grid place-items-center text-2xl sm:text-3xl leading-none select-none`}
                      aria-hidden
                    >
                      {def.icon}
                    </div>
                    <span
                      className={`hidden md:inline-flex items-center gap-1 rounded-lg border-2 border-[#0d261e] px-2 py-0.5 text-xs font-black tabular-nums ${
                        canAfford ? 'bg-[#fef08a] text-[#0d261e]' : 'bg-[#d8c8a2] text-rose-900'
                      }`}
                    >
                      <GratitudeCrestIcon className="w-3.5 h-3.5" />
                      {opt.cost}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0 w-full">
                    <div className="flex md:hidden items-start justify-between gap-2 mb-0.5">
                      <h3 className="font-display text-base text-[#0d261e] leading-tight">
                        {tText(def.name, lang)}
                      </h3>
                      <span
                        className={`shrink-0 inline-flex items-center gap-0.5 rounded-lg border-2 border-[#0d261e] px-1.5 py-0.5 text-[11px] font-black tabular-nums ${
                          canAfford ? 'bg-[#fef08a] text-[#0d261e]' : 'bg-[#d8c8a2] text-rose-900'
                        }`}
                      >
                        <GratitudeCrestIcon className="w-3 h-3" />
                        {opt.cost}
                      </span>
                    </div>
                    <h3 className="hidden md:block font-display text-lg text-[#0d261e] leading-snug mb-1">
                      {tText(def.name, lang)}
                    </h3>
                    <p className="text-xs sm:text-sm font-extrabold text-emerald-800 leading-snug">
                      {tText(def.shortEffect, lang)}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold italic text-[#3d5c51] leading-snug">
                      “{tText(def.flavor, lang)}”
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  data-buy-relic={opt.relicId}
                  onClick={() => onBuyRelic(opt.relicId)}
                  className={`w-full rounded-xl py-2 text-xs sm:text-sm font-display inline-flex items-center justify-center gap-1.5 ${
                    canAfford ? 'comic-btn-gold cursor-pointer' : 'comic-btn-disabled cursor-not-allowed'
                  }`}
                >
                  <span>
                    {canAfford
                      ? lang === 'pt'
                        ? 'Comprar'
                        : 'Buy'
                      : lang === 'pt'
                        ? 'Gratidão insuficiente'
                        : 'Not enough ✦'}
                  </span>
                  <GratitudeCrestIcon className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{opt.cost}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="shrink-0 px-4 sm:px-5 py-3 bg-[#efe0bb] border-t-[3px] border-[#0d261e] flex items-center justify-between gap-2">
        <span className="comic-stat-box inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs sm:text-sm font-black">
          <GratitudeCrestIcon className="w-4 h-4" />
          <span className="tabular-nums">{payload.gratitude}</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs sm:text-sm font-display cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>{lang === 'pt' ? 'Sair da feira' : 'Leave fair'}</span>
          <KeyCap>Esc</KeyCap>
        </button>
      </div>
    </ComicModal>
  );
}
