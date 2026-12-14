import { useCallback, useEffect, useRef } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import type { ExpeditionBlessingDef, ExpeditionBlessingId } from '../data/expeditionBlessings';
import type { Lang } from '../i18n/translations';
import { soundEngine } from '../services/audio';
import { ComicModal } from './ComicModal';
import { HeroPortraitBadge } from './GameIcons';
import { KeyCap, useHotkeys } from './KeyCap';

interface ExpeditionBlessingModalProps {
  lang: Lang;
  tierIndex: number;
  options: ExpeditionBlessingDef[];
  onPick: (id: ExpeditionBlessingId) => void;
}

export function ExpeditionBlessingModal({
  lang,
  tierIndex,
  options,
  onPick,
}: ExpeditionBlessingModalProps) {
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = performance.now();
  }, [options]);

  const handleSelect = useCallback(
    (id: ExpeditionBlessingId) => {
      soundEngine.playGratitudeBurst();
      onPick(id);
    },
    [onPick],
  );

  const onHotkey = useCallback(
    (e: KeyboardEvent) => {
      if (performance.now() - shownAt.current < 350) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= options.length) {
        e.preventDefault();
        handleSelect(options[n - 1].id);
      }
    },
    [options, handleSelect],
  );
  useHotkeys(onHotkey);

  return (
    <ComicModal overlayClassName="p-3.5 z-50" panelClassName="max-w-lg flex flex-col">
      {/* Header: Gabriel Coach Portrait + Solar Campfire Gold Ribbon + Subtitle */}
      <div className="shrink-0 border-b-[2.5px] border-[#0d261e]/15 bg-[#fffdf7]/80 px-4 sm:px-5 pt-4 pb-3.5">
        <div className="flex items-center gap-3">
          <HeroPortraitBadge mood="coach" className="w-14 h-14 sm:w-16 sm:h-16" />
          <div className="flex-1 min-w-0">
            <div className="comic-ribbon-gold rounded-xl px-3 py-0.5 text-base sm:text-lg font-display leading-tight">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {lang === 'pt' ? 'Bênção do Farol Solar!' : 'Solar Campfire Blessing!'}
              </span>
            </div>
            <p className="mt-2 text-xs sm:text-sm font-extrabold text-[#1e3d31] leading-snug">
              {lang === 'pt'
                ? `Terraço ${tierIndex} • Escolha 1 melhoria para esta expedição`
                : `Terrace ${tierIndex} • Choose 1 upgrade for this expedition`}
            </p>
          </div>
        </div>
      </div>

      {/* 3 Chunky Tappable Comic Blessing Cards */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-2.5">
        {options.map((blessing, idx) => (
          <button
            key={blessing.id}
            type="button"
            onClick={() => handleSelect(blessing.id)}
            style={{ animationDelay: `${idx * 65}ms` }}
            className="relative animate-card-pop w-full comic-btn-cream hover:brightness-[1.03] hover:ring-2 hover:ring-[#facc15] rounded-2xl p-3 sm:p-3.5 text-left flex items-center gap-3 cursor-pointer group"
          >
            <KeyCap className="absolute top-1.5 left-1.5">{String(idx + 1)}</KeyCap>

            <div
              className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl border-[2.5px] border-[#0d261e] shadow-[2px_3px_0_#0d261e] p-1.5 flex items-center justify-center shrink-0 ${blessing.accentClass}`}
            >
              <img
                src={blessing.iconSrc}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-full h-full object-contain select-none"
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-base sm:text-lg text-[#0d261e] group-hover:text-emerald-800 leading-tight">
                  {blessing.name[lang]}
                </h3>
                <span
                  className={`inline-flex items-center rounded-lg border-[1.5px] border-[#0d261e] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider leading-none ${blessing.accentClass}`}
                >
                  {blessing.tag[lang]}
                </span>
              </div>
              <p className="mt-1 text-xs sm:text-sm font-bold text-[#234d3e] leading-snug">
                {blessing.desc[lang]}
              </p>
            </div>

            <span
              aria-hidden="true"
              className="w-8 h-8 rounded-xl bg-[#0d261e]/10 group-hover:bg-[#facc15] border-2 border-[#0d261e] flex items-center justify-center shrink-0 transition-colors"
            >
              <ChevronRight className="w-4 h-4 text-[#0d261e]" />
            </span>
          </button>
        ))}
      </div>
    </ComicModal>
  );
}
