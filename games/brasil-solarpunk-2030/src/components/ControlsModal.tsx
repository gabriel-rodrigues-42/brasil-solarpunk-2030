import { useEffect } from 'react';
import { Gamepad2, Keyboard, X } from 'lucide-react';
import { ComicModal } from './ComicModal';
import { CONTROLS } from '../data/controls';
import { tText, type Lang } from '../i18n/translations';

const GAMEPAD_CONTROLS = [
  { action: { pt: 'Mover / Navegar Menus', en: 'Move / Navigate Menus' }, keys: ['L-Stick', 'D-Pad'] },
  { action: { pt: 'Mirar Habilidades (Ato I)', en: 'Aim Skills (Act I)' }, keys: ['R-Stick'] },
  { action: { pt: 'Dash / Confirmar', en: 'Dash / Confirm' }, keys: ['A', 'RB'] },
  { action: { pt: 'Habilidade 1 / Aliado', en: 'Skill 1 / Ally' }, keys: ['X', 'RT'] },
  { action: { pt: 'Habilidade 2 / Leis', en: 'Skill 2 / Laws' }, keys: ['Y'] },
  { action: { pt: 'Impacto Cívico / Mutirão / Voltar', en: 'Civic Slam / Mutirão / Back' }, keys: ['B'] },
  { action: { pt: 'Cantil / Curar / Trocar Aba', en: 'Flask / Heal / Switch Tab' }, keys: ['LB'] },
  { action: { pt: 'Abrir Mapa', en: 'Toggle Map' }, keys: ['Select', 'View'] },
  { action: { pt: 'Pausar / Retomar', en: 'Pause / Resume' }, keys: ['Start'] },
] as const;

/** "Controles" settings tab: keyboard + SteamOS/gamepad shortcuts on one card. Esc/B closes it. */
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
    <ComicModal panelClassName="max-w-md flex flex-col" overlayClassName="p-4 z-50">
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
      <div className="overflow-y-auto overflow-x-hidden px-4 pb-4 space-y-2">
        <div className="text-[10px] font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1 pt-0.5">
          <Gamepad2 className="w-3.5 h-3.5 text-emerald-700" />
          <span>{lang === 'pt' ? 'Steam Deck / Legion Go / Controle' : 'Steam Deck / Legion Go / Controller'}</span>
        </div>
        {GAMEPAD_CONTROLS.map((c) => (
          <div
            key={tText(c.action, 'en')}
            className="flex items-center justify-between gap-3 rounded-xl border-2 border-emerald-900/20 bg-emerald-50/60 px-2.5 py-1.5"
          >
            <span className="text-xs font-extrabold text-[#0d261e]">{tText(c.action, lang)}</span>
            <span className="flex flex-wrap justify-end gap-1">
              {c.keys.map((k) => (
                <kbd
                  key={k}
                  className="inline-flex items-center rounded-md border-[1.5px] border-[#0d261e] bg-[#fde047] px-1.5 py-0.5 text-[11px] font-black text-[#0d261e] shadow-[0_1.5px_0_#0d261e] whitespace-nowrap"
                >
                  {k}
                </kbd>
              ))}
            </span>
          </div>
        ))}

        <div className="rounded-xl border-2 border-amber-500/60 bg-amber-50 px-2.5 py-2 text-[11px] font-bold text-[#0d261e] leading-snug">
          {lang === 'pt'
            ? '💡 Dica SteamOS / Legion Go S / Steam Deck: se B abrir a Pausa e Y der Dash, aperte o botão Steam → Controle → mude o layout para "Gamepad with Joystick Trackpad".'
            : '💡 SteamOS / Legion Go S / Steam Deck Tip: if B opens Pause and Y dashes, press the Steam button → Controller Settings → switch layout to "Gamepad with Joystick Trackpad".'}
        </div>

        <div className="text-[10px] font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1 pt-1.5">
          <Keyboard className="w-3.5 h-3.5 text-emerald-700" />
          <span>{lang === 'pt' ? 'Teclado & Mouse' : 'Keyboard & Mouse'}</span>
        </div>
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
