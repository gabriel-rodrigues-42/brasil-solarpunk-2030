import type { ReactNode } from 'react';

interface ComicModalProps {
  /** Width / height / layout classes for the ivory panel, e.g. `max-w-md flex flex-col`. */
  panelClassName: string;
  /** Padding (and safe-area) classes for the dimmed backdrop. */
  overlayClassName?: string;
  children: ReactNode;
}

/** Shared in-game modal shell: dimmed backdrop, springy ivory comic panel and azulejo top strip. */
export function ComicModal({ panelClassName, overlayClassName = 'p-4', children }: ComicModalProps) {
  return (
    <div
      className={`fixed inset-0 app-viewport z-40 flex items-center justify-center bg-[#071812]/80 backdrop-blur-sm ${overlayClassName}`}
    >
      <div className={`animate-modal-pop w-full rounded-3xl comic-panel overflow-hidden ${panelClassName}`}>
        <div className="comic-azulejo-strip shrink-0" />
        {children}
      </div>
    </div>
  );
}
