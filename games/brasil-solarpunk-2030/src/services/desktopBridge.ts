export interface DesktopUpdateCheckResult {
  status: 'up-to-date' | 'available' | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseUrl?: string;
  assetSize?: number;
  canAutoUpdate: boolean;
  error?: string;
}

export interface DesktopUpdateInstallResult {
  ok: boolean;
  error?: string;
}

export interface DesktopUpdateProgress {
  phase: 'downloading' | 'applying';
  receivedBytes: number;
  totalBytes: number;
  pct: number;
}

export interface SolarpunkDesktopBridge {
  isDesktop: boolean;
  platform: string;
  appVersion?: string;
  canAutoUpdate?: boolean;
  readProfileSync?: () => string | null;
  writeProfile?: (json: string) => Promise<void> | void;
  toggleFullscreen?: () => Promise<boolean> | boolean;
  isFullscreen?: () => Promise<boolean> | boolean;
  quit?: () => void;
  openExternal?: (url: string) => void;
  checkForUpdates?: () => Promise<DesktopUpdateCheckResult>;
  installUpdate?: () => Promise<DesktopUpdateInstallResult>;
  onUpdateProgress?: (cb: (progress: DesktopUpdateProgress) => void) => () => void;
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

export function getDesktopAppVersion(): string {
  return getDesktopBridge()?.appVersion ?? (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev');
}

export async function checkDesktopUpdates(): Promise<DesktopUpdateCheckResult> {
  const bridge = getDesktopBridge();
  if (!bridge?.checkForUpdates) {
    return { status: 'error', currentVersion: getDesktopAppVersion(), canAutoUpdate: false, error: 'Unavailable' };
  }
  return bridge.checkForUpdates();
}

export async function installDesktopUpdate(): Promise<DesktopUpdateInstallResult> {
  const bridge = getDesktopBridge();
  if (!bridge?.installUpdate) {
    return { ok: false, error: 'Unavailable' };
  }
  return bridge.installUpdate();
}

export function subscribeDesktopUpdateProgress(cb: (progress: DesktopUpdateProgress) => void): () => void {
  return getDesktopBridge()?.onUpdateProgress?.(cb) ?? (() => {});
}

export function openExternalUrl(url: string): void {
  const bridge = getDesktopBridge();
  if (bridge?.openExternal) {
    bridge.openExternal(url);
  } else if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
