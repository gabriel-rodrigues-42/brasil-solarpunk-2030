const RAW_ORIGIN =
  typeof import.meta !== 'undefined' && typeof import.meta.env?.VITE_API_ORIGIN === 'string'
    ? import.meta.env.VITE_API_ORIGIN.trim().replace(/\/+$/, '')
    : '';

/**
 * Resolves `/api/...` paths against `VITE_API_ORIGIN` when configured (e.g. standalone SteamOS /
 * desktop builds pointing to `https://brasil-solarpunk-2030.gabrielr47.workers.dev`), or relative
 * same-origin paths on the web.
 */
export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return RAW_ORIGIN ? `${RAW_ORIGIN}${cleanPath}` : cleanPath;
}
