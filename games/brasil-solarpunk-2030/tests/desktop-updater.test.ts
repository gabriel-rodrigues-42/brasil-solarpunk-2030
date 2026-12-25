import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const updater = require('../desktop/updater.cjs') as {
  RELEASES_API: string;
  EXPECTED_APPIMAGE_NAME: string;
  parseSolarpunkReleaseTag: (tag: string) => string | null;
  compareVersions: (a: string, b: string) => number;
  isAllowedReleaseDownloadUrl: (raw: string) => boolean;
  parseSha256Sums: (text: string, filename: string) => string | null;
  checkForUpdates: (opts: {
    currentVersion: string;
    appImagePath?: string | null;
    fetchImpl: typeof fetch;
  }) => Promise<{
    status: string;
    currentVersion: string;
    latestVersion?: string;
    downloadUrl?: string;
    sha256Url?: string;
    canAutoUpdate: boolean;
    error?: string;
  }>;
  downloadAndApplyUpdate: (opts: {
    downloadUrl: string;
    assetName?: string;
    sha256Url?: string;
    expectedSize?: number;
    appImagePath: string;
    fetchImpl: typeof fetch;
    onProgress?: (p: { phase: string; pct: number }) => void;
  }) => Promise<{ ok: boolean; receivedBytes: number }>;
};

const tmpDirs: string[] = [];

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('desktop AppImage self-updater', () => {
  it('compares semver versions accurately', () => {
    expect(updater.compareVersions('0.9.2', '0.9.1')).toBeGreaterThan(0);
    expect(updater.compareVersions('v0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(updater.compareVersions('0.9.2', '0.9.2-beta.1')).toBeGreaterThan(0);
    expect(updater.compareVersions('v0.9.1', '0.9.1')).toBe(0);
    expect(updater.compareVersions('0.9.0', '0.9.1')).toBeLessThan(0);
  });

  it('parses Solarpunk-scoped and legacy tags while rejecting other games', () => {
    expect(updater.parseSolarpunkReleaseTag('solarpunk-v0.9.9')).toBe('0.9.9');
    expect(updater.parseSolarpunkReleaseTag('brasil-solarpunk-2030-v0.10.0')).toBe('0.10.0');
    expect(updater.parseSolarpunkReleaseTag('v0.9.8')).toBe('0.9.8');
    expect(updater.parseSolarpunkReleaseTag('alex-v1.0.0')).toBeNull();
    expect(updater.parseSolarpunkReleaseTag('galera-v2.0.0')).toBeNull();
    expect(updater.parseSolarpunkReleaseTag('')).toBeNull();
  });

  it('restricts download URLs to official GitHub Release hosts', () => {
    expect(
      updater.isAllowedReleaseDownloadUrl(
        'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/solarpunk-v0.9.9/Brasil-Solarpunk-2030-x86_64.AppImage',
      ),
    ).toBe(true);
    expect(
      updater.isAllowedReleaseDownloadUrl(
        'https://github.com/gabriel-rodrigues-42/galera-games/releases/download/solarpunk-v0.9.9/Brasil-Solarpunk-2030-x86_64.AppImage',
      ),
    ).toBe(true);
    expect(
      updater.isAllowedReleaseDownloadUrl('https://objects.githubusercontent.com/github-production-release-asset/1'),
    ).toBe(true);
    expect(updater.isAllowedReleaseDownloadUrl('https://release-assets.githubusercontent.com/abc')).toBe(true);
    expect(
      updater.isAllowedReleaseDownloadUrl(
        'http://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/v0.9.2/a',
      ),
    ).toBe(false);
    expect(updater.isAllowedReleaseDownloadUrl('https://github.com/evil/repo/releases/download/v1.0.0/a')).toBe(false);
    expect(updater.isAllowedReleaseDownloadUrl('https://evil.example.com/app.AppImage')).toBe(false);
  });

  it('parses SHA256SUMS.txt lines', () => {
    const hash = 'a'.repeat(64);
    expect(
      updater.parseSha256Sums(
        `${hash}  Brasil-Solarpunk-2030-x86_64.AppImage\n`,
        'Brasil-Solarpunk-2030-x86_64.AppImage',
      ),
    ).toBe(hash);
    expect(
      updater.parseSha256Sums(
        `${hash.toUpperCase()} *dist/Brasil-Solarpunk-2030-x86_64.AppImage`,
        'Brasil-Solarpunk-2030-x86_64.AppImage',
      ),
    ).toBe(hash);
    expect(updater.parseSha256Sums('not a checksum', 'Brasil-Solarpunk-2030-x86_64.AppImage')).toBeNull();
  });

  it('detects available Solarpunk updates and ignores other games, drafts, and non-matching assets', async () => {
    const releaseDownload =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/solarpunk-v0.9.9/Brasil-Solarpunk-2030-x86_64.AppImage';
    const shaDownload =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/solarpunk-v0.9.9/SHA256SUMS.txt';
    const legacyDownload =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/v0.9.8/Brasil-Solarpunk-2030-x86_64.AppImage';
    const otherGameDownload =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/alex-v9.9.9/Alex-x86_64.AppImage';

    let requestedUrl = '';
    const fakeFetch = (async (url: string) => {
      requestedUrl = url;
      return new Response(
        JSON.stringify([
          {
            tag_name: 'alex-v9.9.9',
            html_url: 'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/tag/alex-v9.9.9',
            assets: [{ name: 'Alex-x86_64.AppImage', browser_download_url: otherGameDownload, size: 90_000_000 }],
          },
          {
            tag_name: 'v9.9.8',
            html_url: 'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/tag/v9.9.8',
            assets: [{ name: 'Alex-x86_64.AppImage', browser_download_url: otherGameDownload, size: 90_000_000 }],
          },
          {
            tag_name: 'solarpunk-v1.0.0',
            draft: true,
            assets: [
              {
                name: 'Brasil-Solarpunk-2030-x86_64.AppImage',
                browser_download_url: releaseDownload,
                size: 120_000_000,
              },
            ],
          },
          {
            tag_name: 'solarpunk-v0.9.9',
            html_url: 'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/tag/solarpunk-v0.9.9',
            assets: [
              {
                name: 'Brasil-Solarpunk-2030-x86_64.AppImage',
                browser_download_url: releaseDownload,
                size: 120_000_000,
              },
              { name: 'SHA256SUMS.txt', browser_download_url: shaDownload, size: 100 },
            ],
          },
          {
            tag_name: 'v0.9.8',
            html_url: 'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/tag/v0.9.8',
            assets: [
              {
                name: 'Brasil-Solarpunk-2030-x86_64.AppImage',
                browser_download_url: legacyDownload,
                size: 118_000_000,
              },
            ],
          },
        ]),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const avail = await updater.checkForUpdates({
      currentVersion: '0.9.8',
      appImagePath: '/home/deck/Applications/Brasil-Solarpunk-2030-x86_64.AppImage',
      fetchImpl: fakeFetch,
    });
    expect(requestedUrl).toBe(updater.RELEASES_API);
    expect(avail.status).toBe('available');
    expect(avail.latestVersion).toBe('0.9.9');
    expect(avail.canAutoUpdate).toBe(true);
    expect(avail.downloadUrl).toBe(releaseDownload);
    expect(avail.sha256Url).toBe(shaDownload);

    const same = await updater.checkForUpdates({
      currentVersion: '0.9.9',
      appImagePath: '/home/deck/Applications/Brasil-Solarpunk-2030-x86_64.AppImage',
      fetchImpl: fakeFetch,
    });
    expect(same.status).toBe('up-to-date');
    expect(same.latestVersion).toBe('0.9.9');
  });

  it('verifies ELF + SHA-256 and atomically replaces the AppImage on disk', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'solarpunk-upd-'));
    tmpDirs.push(dir);
    const target = path.join(dir, 'Brasil-Solarpunk-2030-x86_64.AppImage');
    fs.writeFileSync(target, Buffer.from('\x7fELF-old-binary'));

    const nextPayload = Buffer.concat([Buffer.from([0x7f, 0x45, 0x4c, 0x46]), Buffer.from('-new-appimage-v0.9.2')]);
    const expectedSha = crypto.createHash('sha256').update(nextPayload).digest('hex');

    const downloadUrl =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/v0.9.2/Brasil-Solarpunk-2030-x86_64.AppImage';
    const sha256Url =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/v0.9.2/SHA256SUMS.txt';

    const fakeFetch = (async (url: string) => {
      if (url === sha256Url) {
        return new Response(`${expectedSha}  Brasil-Solarpunk-2030-x86_64.AppImage\n`, { status: 200 });
      }
      return new Response(nextPayload, {
        status: 200,
        headers: { 'content-length': String(nextPayload.length) },
      });
    }) as unknown as typeof fetch;

    const phases: string[] = [];
    const res = await updater.downloadAndApplyUpdate({
      downloadUrl,
      sha256Url,
      appImagePath: target,
      fetchImpl: fakeFetch,
      onProgress: (p) => phases.push(p.phase),
    });

    expect(res.ok).toBe(true);
    expect(fs.readFileSync(target).equals(nextPayload)).toBe(true);
    expect(phases).toContain('applying');
    expect(fs.readdirSync(dir)).toEqual(['Brasil-Solarpunk-2030-x86_64.AppImage']);
  });

  it('rejects checksum mismatch and preserves the existing AppImage', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'solarpunk-upd-'));
    tmpDirs.push(dir);
    const target = path.join(dir, 'Brasil-Solarpunk-2030-x86_64.AppImage');
    const original = Buffer.from('\x7fELF-original');
    fs.writeFileSync(target, original);

    const badPayload = Buffer.concat([Buffer.from([0x7f, 0x45, 0x4c, 0x46]), Buffer.from('-tampered')]);
    const downloadUrl =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/v0.9.2/Brasil-Solarpunk-2030-x86_64.AppImage';
    const sha256Url =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/v0.9.2/SHA256SUMS.txt';

    const fakeFetch = (async (url: string) => {
      if (url === sha256Url) {
        return new Response(`${'0'.repeat(64)}  Brasil-Solarpunk-2030-x86_64.AppImage\n`, { status: 200 });
      }
      return new Response(badPayload, { status: 200 });
    }) as unknown as typeof fetch;

    await expect(
      updater.downloadAndApplyUpdate({
        downloadUrl,
        sha256Url,
        appImagePath: target,
        fetchImpl: fakeFetch,
      }),
    ).rejects.toThrow(/SHA-256 checksum mismatch/);

    expect(fs.readFileSync(target).equals(original)).toBe(true);
    expect(fs.readdirSync(dir)).toEqual(['Brasil-Solarpunk-2030-x86_64.AppImage']);
  });

  it('rejects non-ELF files and preserves the existing AppImage', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'solarpunk-upd-'));
    tmpDirs.push(dir);
    const target = path.join(dir, 'Brasil-Solarpunk-2030-x86_64.AppImage');
    const original = Buffer.from('\x7fELF-original');
    fs.writeFileSync(target, original);

    const downloadUrl =
      'https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases/download/v0.9.2/Brasil-Solarpunk-2030-x86_64.AppImage';
    const fakeFetch = (async () =>
      new Response('<html>404 Not Found</html>', { status: 200 })) as unknown as typeof fetch;

    await expect(
      updater.downloadAndApplyUpdate({
        downloadUrl,
        appImagePath: target,
        fetchImpl: fakeFetch,
      }),
    ).rejects.toThrow(/not a valid Linux AppImage/);

    expect(fs.readFileSync(target).equals(original)).toBe(true);
    expect(fs.readdirSync(dir)).toEqual(['Brasil-Solarpunk-2030-x86_64.AppImage']);
  });
});
