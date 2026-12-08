import type { ReactNode } from 'react';

interface ComicModalProps {
  /** Width / height / layout classes for the ivory panel, e.g. `max-w-md flex flex-col`. */
  panelClassName: string;
  /** Padding (and safe-area) classes for the dimmed backdrop. */
  overlayClassName?: string;
  children: ReactNode;
}

/**
 * Shared in-game modal shell: dimmed backdrop, springy ivory comic panel and azulejo top strip.
 * On phones (< 640 px) every modal is a full-screen sheet: no margins or rounded corners, and the
 * panel scrolls if its content is taller than the screen. Desktop keeps the centred card.
 */
export function ComicModal({ panelClassName, overlayClassName = 'p-4', children }: ComicModalProps) {
  return (
    <div
      className={`fixed inset-0 app-viewport z-40 flex items-center justify-center bg-[#071812]/80 backdrop-blur-sm ${overlayClassName} max-sm:!p-0`}
    >
      <div
        className={`animate-modal-pop w-full rounded-3xl comic-panel overflow-hidden ${panelClassName} max-sm:!max-w-none max-sm:!h-full max-sm:!max-h-none max-sm:!rounded-none max-sm:!border-x-0 max-sm:flex max-sm:flex-col max-sm:overflow-y-auto safe-top safe-bottom`}
      >
        <div className="comic-azulejo-strip shrink-0" />
        {children}
      </div>
    </div>
  );
}
