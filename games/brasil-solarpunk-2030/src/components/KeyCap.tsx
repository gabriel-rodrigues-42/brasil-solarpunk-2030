import { useEffect } from 'react';

/** Small keyboard-key or controller button badge; always shown when `gamepad` is true (SteamOS / handhelds). */
export function KeyCap({
  children,
  className = '',
  gamepad = false,
}: {
  children: string;
  className?: string;
  gamepad?: boolean;
}) {
  return (
    <kbd
      aria-hidden
      className={`${
        gamepad
          ? 'inline-flex bg-[#0d261e] text-[#fde047] border-[#facc15] rounded-full shadow-[0_2px_0_#051410]'
          : 'hidden pointer-fine:inline-flex bg-white text-[#0d261e] border-[#0d261e] rounded-md shadow-[0_1.5px_0_#0d261e]'
      } items-center justify-center min-w-[1.35rem] h-5 px-1.5 border-[1.5px] font-display text-[10px] font-bold leading-none ${className}`}
    >
      {children}
    </kbd>
  );
}

/** True when the key event comes from a text field (so hotkeys don't eat typing). */
export function isTypingTarget(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return Boolean(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable));
}

/** Window keydown hook that ignores typing and auto-repeat. */
export function useHotkeys(handler: (e: KeyboardEvent) => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || isTypingTarget(e)) return;
      handler(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handler, active]);
}

/** Number of in-game modal panels on screen (ComicModal panels carry `animate-modal-pop`). */
export function openModalCount() {
  return document.querySelectorAll('.animate-modal-pop, [data-story-prologue]').length;
}
