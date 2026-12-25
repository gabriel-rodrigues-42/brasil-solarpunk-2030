const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const GITHUB_REPO = 'gabriel-rodrigues-42/brasil-solarpunk-2030';
const ALLOWED_GITHUB_REPOS = [GITHUB_REPO, 'gabriel-rodrigues-42/galera-games'];
const RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=30`;
const EXPECTED_APPIMAGE_NAME = 'Brasil-Solarpunk-2030-x86_64.AppImage';
const EXPECTED_CHECKSUMS_NAME = 'SHA256SUMS.txt';
const SOLARPUNK_TAG_RE = /^(?:solarpunk-v|brasil-solarpunk-2030-v|v)(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/i;
const ELF_MAGIC = Buffer.from([0x7f, 0x45, 0x4c, 0x46]);

/**
 * Extracts a Solarpunk semver string from a release tag.
 * Accepts monorepo-scoped tags (`solarpunk-v0.9.9`, `brasil-solarpunk-2030-v0.9.9`)
 * and legacy pre-monorepo tags (`v0.9.8`). Rejects tags belonging to other games.
 */
function parseSolarpunkReleaseTag(tag) {
  const match = String(tag || '')
    .trim()
    .match(SOLARPUNK_TAG_RE);
  return match ? match[1] : null;
}

/**
 * Compares two semver strings (e.g. "v0.9.2" vs "0.9.1").
 * Returns >0 if a > b, <0 if a < b, 0 if equal.
 */
function compareVersions(a, b) {
  const parse = (raw) => {
    const cleaned = String(raw || '')
      .trim()
      .replace(/^v/i, '');
    const [core, pre = ''] = cleaned.split('-', 2);
    const nums = core.split('.').map((n) => {
      const parsed = Number.parseInt(n, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    });
    while (nums.length < 3) nums.push(0);
    return { nums, pre };
  };
  const va = parse(a);
  const vb = parse(b);
  for (let i = 0; i < 3; i++) {
    if (va.nums[i] !== vb.nums[i]) return va.nums[i] - vb.nums[i];
  }
  // Stable release is newer than a prerelease of the same version.
  if (!va.pre && vb.pre) return 1;
  if (va.pre && !vb.pre) return -1;
  return va.pre.localeCompare(vb.pre);
}

/**
 * Only allows downloading release assets from GitHub's official release hosts.
 */
function isAllowedReleaseDownloadUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (host === 'github.com') {
    return ALLOWED_GITHUB_REPOS.some((repo) => url.pathname.startsWith(`/${repo}/releases/download/`));
  }
  return host === 'objects.githubusercontent.com' || host === 'release-assets.githubusercontent.com';
}

/**
 * Extracts the expected lowercase SHA-256 hex digest for `filename` from a SHA256SUMS file.
 */
function parseSha256Sums(text, filename) {
  if (typeof text !== 'string' || !filename) return null;
  const targetBase = path.basename(filename);
  for (const line of text.split(/\r?\n/)) {
    const match = line.trim().match(/^([0-9a-fA-F]{64})\s+\*?(.+)$/);
    if (!match) continue;
    const [, hash, name] = match;
    if (path.basename(name.trim()) === targetBase) {
      return hash.toLowerCase();
    }
  }
  return null;
}

/**
 * Selects the newest non-draft, non-prerelease Solarpunk GitHub Release that ships the exact
 * `Brasil-Solarpunk-2030-x86_64.AppImage` asset. Ignores releases from other games in the monorepo.
 */
function pickLatestSolarpunkRelease(payload) {
  const releases = Array.isArray(payload) ? payload : payload && typeof payload === 'object' ? [payload] : [];
  let best = null;

  for (const release of releases) {
    if (!release || release.draft || release.prerelease) continue;
    const latestVersion = parseSolarpunkReleaseTag(release.tag_name);
    if (!latestVersion) continue;

    const assets = Array.isArray(release.assets) ? release.assets : [];
    const appImageAsset = assets.find((a) => a && a.name === EXPECTED_APPIMAGE_NAME);
    if (!appImageAsset || !isAllowedReleaseDownloadUrl(appImageAsset.browser_download_url)) continue;

    const shaAsset = assets.find(
      (a) => a && typeof a.name === 'string' && a.name.toLowerCase() === EXPECTED_CHECKSUMS_NAME.toLowerCase(),
    );

    const candidate = {
      latestVersion,
      releaseUrl: typeof release.html_url === 'string' ? release.html_url : undefined,
      assetName: appImageAsset.name,
      downloadUrl: appImageAsset.browser_download_url,
      sha256Url:
        shaAsset && isAllowedReleaseDownloadUrl(shaAsset.browser_download_url)
          ? shaAsset.browser_download_url
          : undefined,
      assetSize: typeof appImageAsset.size === 'number' ? appImageAsset.size : undefined,
    };

    if (!best || compareVersions(candidate.latestVersion, best.latestVersion) > 0) {
      best = candidate;
    }
  }

  return best;
}

/**
 * Queries GitHub Releases for a newer Solarpunk x86_64 AppImage.
 */
async function checkForUpdates({ currentVersion, appImagePath = null, fetchImpl = globalThis.fetch }) {
  const canAutoUpdate = Boolean(appImagePath);
  try {
    const res = await fetchImpl(RELEASES_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `Brasil-Solarpunk-2030/${currentVersion}`,
      },
    });
    if (!res.ok) {
      return {
        status: 'error',
        currentVersion,
        canAutoUpdate,
        error: `GitHub API HTTP ${res.status}`,
      };
    }
    const payload = await res.json();
    const best = pickLatestSolarpunkRelease(payload);

    if (!best) {
      return {
        status: 'up-to-date',
        currentVersion,
        latestVersion: currentVersion,
        canAutoUpdate,
      };
    }

    const isNewer = compareVersions(best.latestVersion, currentVersion) > 0;
    return {
      status: isNewer ? 'available' : 'up-to-date',
      currentVersion,
      latestVersion: best.latestVersion,
      releaseUrl: best.releaseUrl,
      assetName: best.assetName,
      downloadUrl: best.downloadUrl,
      sha256Url: best.sha256Url,
      assetSize: best.assetSize,
      canAutoUpdate,
    };
  } catch (err) {
    return {
      status: 'error',
      currentVersion,
      canAutoUpdate,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Downloads the verified AppImage into a sibling temp file, validates ELF header + optional SHA-256,
 * marks it executable, and atomically replaces `appImagePath`.
 */
async function downloadAndApplyUpdate({
  downloadUrl,
  assetName = EXPECTED_APPIMAGE_NAME,
  sha256Url,
  expectedSize,
  appImagePath,
  fetchImpl = globalThis.fetch,
  onProgress,
}) {
  if (!appImagePath) {
    throw new Error('Auto-update is only available when running as an AppImage.');
  }
  if (!isAllowedReleaseDownloadUrl(downloadUrl)) {
    throw new Error('Blocked update download URL outside official GitHub Releases.');
  }

  // Verify target directory is writable before downloading ~100MB.
  const dir = path.dirname(appImagePath);
  await fs.promises.access(dir, fs.constants.W_OK);

  let expectedSha256 = null;
  if (sha256Url) {
    if (!isAllowedReleaseDownloadUrl(sha256Url)) {
      throw new Error('Blocked checksum URL outside official GitHub Releases.');
    }
    const shaRes = await fetchImpl(sha256Url, { redirect: 'follow' });
    if (shaRes.ok) {
      expectedSha256 = parseSha256Sums(await shaRes.text(), assetName);
    }
  }

  const res = await fetchImpl(downloadUrl, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Download failed (HTTP ${res.status})`);
  }
  if (res.url && !isAllowedReleaseDownloadUrl(res.url)) {
    throw new Error('Blocked redirect to non-GitHub host during update download.');
  }

  const headerLen = Number(res.headers?.get?.('content-length') || 0);
  const totalBytes = headerLen > 0 ? headerLen : expectedSize || 0;
  const tmpPath = `${appImagePath}.update-${process.pid}.tmp`;
  const hash = crypto.createHash('sha256');
  const writeStream = fs.createWriteStream(tmpPath, { mode: 0o755 });

  let receivedBytes = 0;
  let headBuf = Buffer.alloc(0);
  let lastProgressAt = 0;

  try {
    const reader = res.body?.getReader?.();
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = Buffer.from(value);
        if (headBuf.length < 4) {
          headBuf = Buffer.concat([headBuf, chunk.subarray(0, 4 - headBuf.length)]);
        }
        hash.update(chunk);
        receivedBytes += chunk.length;
        if (!writeStream.write(chunk)) {
          await new Promise((resolve) => writeStream.once('drain', resolve));
        }
        const now = Date.now();
        if (onProgress && (now - lastProgressAt >= 120 || (totalBytes > 0 && receivedBytes >= totalBytes))) {
          lastProgressAt = now;
          const pct = totalBytes > 0 ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100)) : 0;
          onProgress({ phase: 'downloading', receivedBytes, totalBytes, pct });
        }
      }
    } else {
      const buf = Buffer.from(await res.arrayBuffer());
      headBuf = buf.subarray(0, 4);
      hash.update(buf);
      receivedBytes = buf.length;
      writeStream.write(buf);
    }

    await new Promise((resolve, reject) => {
      writeStream.end((err) => (err ? reject(err) : resolve()));
    });

    if (receivedBytes < 4 || !headBuf.subarray(0, 4).equals(ELF_MAGIC)) {
      throw new Error('Downloaded file is not a valid Linux AppImage binary.');
    }

    if (expectedSha256) {
      const actualSha256 = hash.digest('hex');
      if (actualSha256 !== expectedSha256) {
        throw new Error('SHA-256 checksum mismatch on downloaded AppImage.');
      }
    }

    if (onProgress) {
      onProgress({ phase: 'applying', receivedBytes, totalBytes: totalBytes || receivedBytes, pct: 100 });
    }

    await fs.promises.chmod(tmpPath, 0o755);
    await fs.promises.rename(tmpPath, appImagePath);
    return { ok: true, receivedBytes };
  } catch (err) {
    writeStream.destroy();
    await fs.promises.rm(tmpPath, { force: true }).catch(() => {});
    throw err;
  }
}

module.exports = {
  RELEASES_API,
  EXPECTED_APPIMAGE_NAME,
  EXPECTED_CHECKSUMS_NAME,
  parseSolarpunkReleaseTag,
  pickLatestSolarpunkRelease,
  compareVersions,
  isAllowedReleaseDownloadUrl,
  parseSha256Sums,
  checkForUpdates,
  downloadAndApplyUpdate,
};
