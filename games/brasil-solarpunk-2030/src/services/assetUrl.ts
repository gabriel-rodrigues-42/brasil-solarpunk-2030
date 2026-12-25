/**
 * Appends the build-time asset content hash so Cloudflare & browsers can cache /assets/*
 * immutably for 1 year while immediately busting the cache whenever any art file changes.
 */
export const ASSET_REV = typeof __ASSET_REV__ === 'string' ? __ASSET_REV__ : 'v6';

export function assetUrl(path: string): string {
  if (!path || path.includes('?')) return path;
  return `${path}?v=${ASSET_REV}`;
}
