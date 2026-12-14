import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { UiScale } from './UiScale';
import { useHotkeys } from './KeyCap';

interface ComicModalProps {
  /** Width / height / layout classes for the ivory panel, e.g. `max-w-md flex flex-col`. */
  panelClassName: string;
  /** Padding (and safe-area) classes for the dimmed backdrop. */
  overlayClassName?: string;
  /** Optional close handler invoked when the user presses Escape. */
  onClose?: () => void;
  /** Accessible name for the dialog when no visible heading id is provided. */
  ariaLabel?: string;
  /** ID of the heading element that labels the dialog. */
  ariaLabelledBy?: string;
  children: ReactNode;
}

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Shared in-game modal shell: dimmed backdrop, springy ivory comic panel and azulejo top strip.
 * On phones (< 640 px) and short landscape viewports every modal is a full-screen edge-to-edge sheet.
 * Desktop keeps the centred card. Traps Tab focus, restores focus on unmount, and closes on Escape when `onClose` is provided.
 */
export function ComicModal({
  panelClassName,
  overlayClassName = 'p-4',
  onClose,
  ariaLabel,
  ariaLabelledBy,
  children,
}: ComicModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => {
      opener?.focus?.();
    };
  }, []);

  const handleEscape = useCallback(
    (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !onClose) return;
      const panels = document.querySelectorAll('.animate-modal-pop');
      const topPanel = panels[panels.length - 1];
      if (topPanel && panelRef.current && topPanel !== panelRef.current) return;
      e.preventDefault();
      onClose();
    },
    [onClose],
  );
  useHotkeys(handleEscape, Boolean(onClose));

  const trapTab = (e: ReactKeyboardEvent) => {
    if (e.key !== 'Tab' || !panelRef.current) return;
    const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.getClientRects().length > 0,
    );
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      e.preventDefault();
      return;
    }
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  // z-index classes stay on the fixed overlay; padding goes inside the scaled layer.
  const tokens = overlayClassName.split(/\s+/).filter(Boolean);
  const zCls = tokens.filter((t) => /^z-/.test(t)).join(' ');
  const padCls = tokens.filter((t) => !/^z-/.test(t)).join(' ');

  return (
    <div className={`fixed inset-0 app-viewport z-40 bg-[#061812]/80 overflow-hidden ${zCls}`}>
      <UiScale className={`flex items-center justify-center ${padCls} max-sm:!p-0 short-landscape:!p-0`}>
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          tabIndex={-1}
          onKeyDown={trapTab}
          className={`animate-modal-pop w-full max-h-full rounded-3xl comic-panel overflow-hidden flex flex-col outline-none ${panelClassName} max-sm:!h-full max-sm:!max-h-full max-sm:!w-full max-sm:!max-w-none max-sm:!rounded-none max-sm:!border-0 max-sm:pt-[env(safe-area-inset-top)] max-sm:pb-[env(safe-area-inset-bottom)] max-sm:pl-[env(safe-area-inset-left)] max-sm:pr-[env(safe-area-inset-right)] short-landscape:!h-full short-landscape:!max-h-full short-landscape:!w-full short-landscape:!max-w-none short-landscape:!rounded-none short-landscape:!border-0 short-landscape:pt-[env(safe-area-inset-top)] short-landscape:pb-[env(safe-area-inset-bottom)] short-landscape:pl-[env(safe-area-inset-left)] short-landscape:pr-[env(safe-area-inset-right)]`}
        >
          <div className="comic-azulejo-strip shrink-0" />
          {children}
        </div>
      </UiScale>
    </div>
  );
}
