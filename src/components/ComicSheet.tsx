import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { UiScale } from './UiScale';
import { useHotkeys } from './KeyCap';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';

interface ComicSheetProps {
  lang: Lang;
  title: ReactNode;
  onClose: () => void;
  footer: ReactNode;
  panelClassName?: string;
  children: ReactNode;
}

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Title-screen dialog: a bottom sheet on phones, a centred comic card from 640 px up.
 * Esc and a backdrop click close it; focus moves in on open and back to the opener on close.
 */
export function ComicSheet({
  lang,
  title,
  onClose,
  footer,
  panelClassName = 'max-w-md short-landscape:max-w-[600px]',
  children,
}: ComicSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => opener?.focus();
  }, []);

  useHotkeys((e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  });

  const trapTab = (e: ReactKeyboardEvent) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const items = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="comic-sheet-backdrop fixed inset-0 app-viewport z-40 bg-[#071812]/70 overflow-hidden">
      <UiScale>
        <div
          className="w-full h-full flex items-end sm:items-center justify-center pt-10 sm:p-4 short-landscape:!p-2 short-landscape:pl-[max(0.5rem,env(safe-area-inset-left))] short-landscape:pr-[max(0.5rem,env(safe-area-inset-right))]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {/* `animate-modal-pop` also keeps the title screen's Enter-to-play hotkey off (openModalCount). */}
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            onKeyDown={trapTab}
            className={`comic-sheet animate-modal-pop comic-panel w-full ${panelClassName} max-h-full flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl max-sm:!border-x-0 max-sm:!border-b-0 outline-none`}
          >
            <div className="comic-azulejo-strip shrink-0" />
            <div className="shrink-0 flex items-center justify-between gap-2 px-4 pt-3 pb-2 short-landscape:pt-1.5 short-landscape:pb-1">
              <h2 id={titleId} className="font-display text-2xl short-landscape:text-xl leading-tight text-[#0d261e]">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={tText(UI_STRINGS.close, lang)}
                data-gp-back="true"
                className="comic-btn-cream rounded-xl w-10 h-10 short-landscape:w-9 short-landscape:h-9 shrink-0 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5 text-[#0d261e]" />
              </button>
            </div>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-1 pb-4 short-landscape:pb-3 space-y-4 short-landscape:space-y-3">
              {children}
            </div>
            <div className="shrink-0 flex items-stretch gap-2 border-t-[3px] border-[#0d261e] bg-[#efe0bb] px-4 pt-3 pb-3 short-landscape:pt-2 short-landscape:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-sm:pb-[max(1.45rem,calc(env(safe-area-inset-bottom)+0.9rem))]">
              {footer}
            </div>
          </div>
        </div>
      </UiScale>
    </div>
  );
}
