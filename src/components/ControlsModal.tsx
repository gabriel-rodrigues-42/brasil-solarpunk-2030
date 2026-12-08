import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { ComicModal } from './ComicModal';
import { CONTROLS } from '../data/controls';
import { tText, type Lang } from '../i18n/translations';

/** "Controles" settings tab: every keyboard shortcut on one card. Esc closes it (before the pause toggle). */
export function ControlsModal({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <ComicModal panelClassName="max-w-md max-h-[calc(var(--app-h,100dvh)-2rem)] flex flex-col" overlayClassName="p-4 z-50">
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
        <div className="comic-ribbon-emerald rounded-xl px-3 py-0.5 font-display text-sm inline-flex items-center gap-1.5">
          <Keyboard className="w-4 h-4" />
          {lang === 'pt' ? 'CONTROLES' : 'CONTROLS'}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
          className="comic-btn-cream rounded-xl p-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="overflow-y-auto px-4 pb-4 space-y-1.5">
        {CONTROLS.map((c) => (
          <div
            key={tText(c.action, 'en')}
            className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#0d261e]/20 bg-[#fffdf7] px-2.5 py-1.5"
          >
            <span className="text-xs font-extrabold text-[#0d261e]">{tText(c.action, lang)}</span>
            <span className="flex flex-wrap justify-end gap-1">
              {c.keys.map((k) => (
                <kbd
                  key={k}
                  className="inline-flex items-center rounded-md border-[1.5px] border-[#0d261e] bg-white px-1.5 py-0.5 text-[11px] font-black text-[#0d261e] shadow-[0_1.5px_0_#0d261e] whitespace-nowrap"
                >
                  {k === 'Espaço' && lang === 'en' ? 'Space' : k}
                </kbd>
              ))}
            </span>
          </div>
        ))}
        <p className="text-[10px] font-semibold text-[#0d261e]/70 text-center pt-1">
          {lang === 'pt'
            ? 'No celular: arraste para mover e use os botões na tela.'
            : 'On mobile: drag to move and use the on-screen buttons.'}
        </p>
      </div>
    </ComicModal>
  );
}
