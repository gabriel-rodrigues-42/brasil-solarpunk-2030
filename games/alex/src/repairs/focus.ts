/**
 * Safe, non-trapping focus recovery for keyboard & gamepad navigation.
 *
 * `src/input.ts` cycles through `[data-menu] button:not(:disabled)`.
 * If a player activates a button (e.g. a one-time stamp, Undo, Reset, or final move)
 * and that button immediately becomes disabled, focus can drop to `document.body`,
 * causing the next Gamepad A / Enter press to trigger the wrong button.
 *
 * These helpers only move focus when focus was actively on the control that became
 * unavailable, and never intercept Tab, Escape, or Arrow navigation.
 */

export function isFocusableButton(el: HTMLElement | null | undefined): el is HTMLButtonElement {
  return Boolean(
    el &&
      el.tagName === 'BUTTON' &&
      !(el as HTMLButtonElement).disabled &&
      el.isConnected,
  );
}

export function scheduleFocusRecovery(
  root: HTMLElement | null,
  preferred?: HTMLElement | null,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !root) return;

  const focusNow = () => {
    if (!root.isConnected) return;
    const active = document.activeElement as HTMLElement | null;
    // If focus already landed on a valid enabled element inside the dialog, do not override it.
    if (
      active &&
      active !== document.body &&
      active !== document.documentElement &&
      !(active.tagName === 'BUTTON' && (active as HTMLButtonElement).disabled)
    ) {
      return;
    }

    if (isFocusableButton(preferred)) {
      preferred.focus();
      return;
    }

    const firstEnabled = root.querySelector<HTMLButtonElement>('button:not(:disabled)');
    if (firstEnabled) {
      firstEnabled.focus();
    }
  };

  if (typeof queueMicrotask === 'function') {
    queueMicrotask(focusNow);
  } else {
    setTimeout(focusNow, 0);
  }
}
