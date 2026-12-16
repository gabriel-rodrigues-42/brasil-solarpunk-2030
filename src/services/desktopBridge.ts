export interface SolarpunkDesktopBridge {
  isDesktop: boolean;
  platform: string;
  readProfileSync?: () => string | null;
  writeProfile?: (json: string) => Promise<void> | void;
  toggleFullscreen?: () => Promise<boolean> | boolean;
  isFullscreen?: () => Promise<boolean> | boolean;
  quit?: () => void;
  openExternal?: (url: string) => void;
}

declare global {
  interface Window {
    solarpunkDesktop?: SolarpunkDesktopBridge;
  }
}

export function getDesktopBridge(): SolarpunkDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  return window.solarpunkDesktop?.isDesktop ? window.solarpunkDesktop : null;
}

export function isDesktopApp(): boolean {
  return getDesktopBridge() !== null;
}

export async function toggleAppFullscreen(): Promise<boolean> {
  const bridge = getDesktopBridge();
  if (bridge?.toggleFullscreen) {
    return Boolean(await bridge.toggleFullscreen());
  }
  if (typeof document === 'undefined') return false;
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      return true;
    }
    await document.exitFullscreen();
    return false;
  } catch {
    return Boolean(document.fullscreenElement);
  }
}

export function canUseFullscreen(): boolean {
  if (isDesktopApp()) return true;
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenEnabled);
}

export function quitDesktopApp(): void {
  getDesktopBridge()?.quit?.();
}
