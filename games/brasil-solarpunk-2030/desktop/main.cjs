const { app, BrowserWindow, ipcMain, protocol, session, shell, net } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { checkForUpdates, downloadAndApplyUpdate } = require('./updater.cjs');

// ---------------------------------------------------------------------------------------------
// Chromium sandbox (Linux) — decision and rationale
//
// Chromium's Linux sandbox starts from either
//   a) the unprivileged *user-namespace* sandbox (preferred, needs no special file permissions), or
//   b) the legacy SUID helper `chrome-sandbox` (must be root-owned, mode 4755).
// Inside an AppImage (b) can never work (FUSE mount is `nosuid`, files are user-owned), so the
// AppImage keeps the sandbox exactly when (a) works. SteamOS 3.x (Arch / linux-neptune kernel)
// enables unprivileged user namespaces (Steam's pressure-vessel/bwrap relies on them), so on a
// Steam Deck / Legion Go S the game runs fully sandboxed.
//
// The `--no-sandbox` fallback for systems WITHOUT usable user namespaces (Debian
// `unprivileged_userns_clone=0`, `user.max_user_namespaces=0`, Ubuntu 23.10+ AppArmor
// `apparmor_restrict_unprivileged_userns=1`) is applied by electron-builder's AppImage `AppRun`
// launcher, which probes `unshare -Ur true` and only then adds `--no-sandbox`.
// It cannot be done from here: Electron forks the zygote (and aborts with "The SUID sandbox
// helper binary was found, but is not configured correctly") before this script runs, so
// `app.commandLine.appendSwitch('no-sandbox')` is too late (verified with Electron 45).
// Manual escape hatch for an unforeseen environment: launch with `--no-sandbox` (Steam launch
// options) or set `ELECTRON_DISABLE_SANDBOX=1`, both read by Electron before the zygote starts.
// The previous blanket `--no-sandbox` (here and in electron-builder `executableArgs`) is gone.
// ---------------------------------------------------------------------------------------------
const CHROMIUM_SANDBOX_DISABLED =
  process.platform === 'linux' &&
  (app.commandLine.hasSwitch('no-sandbox') || Boolean(process.env.ELECTRON_DISABLE_SANDBOX));
if (process.platform === 'linux') {
  console.info(
    `[solarpunk] Chromium sandbox ${CHROMIUM_SANDBOX_DISABLED ? 'DISABLED (--no-sandbox)' : 'enabled'}` +
      `${process.env.APPIMAGE ? ' [AppImage]' : ''}`,
  );
}

// SteamOS / Gamescope & handheld controller optimizations:
// 1. SteamOS /dev/shm can be small enough to trigger renderer OOM crashes after ~10 minutes.
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('disable-dev-shm-usage');
}
// 2. Allow procedural Web Audio music & SFX immediately when navigating purely with controller buttons.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('enable-gamepad-button-axis-events');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-unsafe-swiftshader');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const MIME_BY_EXT = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

const PROD_API_ORIGIN = 'https://brasil-solarpunk-2030.gabrielr47.workers.dev';
const DIST_ROOT = path.join(__dirname, 'app-dist');
const APP_ORIGIN = 'app://solarpunk';

function isAppUrl(url) {
  return typeof url === 'string' && (url === APP_ORIGIN || url.startsWith(`${APP_ORIGIN}/`));
}

// --- Content-Security-Policy -----------------------------------------------------------------
// index.html carries one inline event handler (the Google Fonts `<link rel=preload ...
// onload="this.onload=null;this.rel='stylesheet'">` trick). Instead of 'unsafe-inline' for
// scripts we allow exactly the inline handlers/scripts present in the shipped index.html by hash.
// Styles need 'unsafe-inline' (React renders a <style> block in DisplaySettings and Phaser/React
// inject <style> elements). /api/* is proxied through app:// so connect-src 'self' covers it;
// data:/blob: are used by the share card, Phaser texture/audio loaders and canvas exports.
function computeInlineScriptHashes() {
  const hashes = new Set();
  try {
    const html = fs.readFileSync(path.join(DIST_ROOT, 'index.html'), 'utf8');
    const sha = (src) => `'sha256-${crypto.createHash('sha256').update(src, 'utf8').digest('base64')}'`;
    for (const m of html.matchAll(/\son[a-z]+="([^"]*)"/gi)) hashes.add(sha(m[1]));
    for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
      if (m[1].trim()) hashes.add(sha(m[1]));
    }
  } catch {
    // no index.html -> nothing to hash
  }
  return [...hashes];
}

const INLINE_SCRIPT_HASHES = computeInlineScriptHashes();
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self'${INLINE_SCRIPT_HASHES.length ? ` 'unsafe-hashes' ${INLINE_SCRIPT_HASHES.join(' ')}` : ''}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
].join('; ');

// --- External links ----------------------------------------------------------------------------
// Only open links the game actually ships (author site, GitHub releases, WhatsApp share and the
// civic-proposal / source links in the law data). Everything else is dropped.
const EXTERNAL_HOST_SUFFIXES = [
  'gabriel-rodrigues.com',
  'gabrielr47.workers.dev',
  'wa.me',
  'gov.br',
  'wikipedia.org',
  'pactomataatlantica.org.br',
  'consorcionordeste-ne.com.br',
  'asabrasil.org.br',
  'transparenciainternacional.org.br',
  'wri.org',
  'worldbank.org',
  'participatorybudgeting.org',
  'mangrovealliance.org',
  'fao.org',
];
const EXTERNAL_PATH_PREFIXES = [{ host: 'github.com', prefix: '/gabriel-rodrigues-42/' }];

function isAllowedExternalUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (EXTERNAL_HOST_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`))) return true;
  return EXTERNAL_PATH_PREFIXES.some((r) => host === r.host && url.pathname.startsWith(r.prefix));
}

function isSteamOsGameMode() {
  return Boolean(
    process.env.GAMESCOPE_WAYLAND_DISPLAY ||
      process.env.SteamDeck === '1' ||
      process.env.SteamTenfoot === '1',
  );
}

function openExternalSafely(raw) {
  if (isSteamOsGameMode()) {
    // Never spawn an external browser inside SteamOS Gamescope (no window chrome / close button).
    console.info(`[solarpunk] suppressed external browser in SteamOS Game Mode: ${String(raw).slice(0, 120)}`);
    return;
  }
  if (isAllowedExternalUrl(raw)) {
    void shell.openExternal(raw);
  } else {
    console.warn(`[solarpunk] blocked external URL: ${String(raw).slice(0, 200)}`);
  }
}

// --- Permissions ---------------------------------------------------------------------------------
// Gamepad API and Web Audio autoplay need no permission. Fullscreen (web fallback path) and
// clipboard write (copy run/share code) are the only ones the game uses.
const ALLOWED_PERMISSIONS = new Set(['fullscreen', 'clipboard-sanitized-write']);

function installPermissionHandlers(ses) {
  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const origin = details?.requestingUrl || webContents?.getURL() || '';
    callback(ALLOWED_PERMISSIONS.has(permission) && isAppUrl(origin));
  });
  ses.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    return ALLOWED_PERMISSIONS.has(permission) && isAppUrl(requestingOrigin);
  });
  ses.setDevicePermissionHandler(() => false);
}

// Only the game's own top frame may talk to the main process.
function isTrustedSender(event) {
  const frame = event.senderFrame;
  return Boolean(frame && frame === frame.top && isAppUrl(frame.url));
}

function getProfilePath() {
  return path.join(app.getPath('userData'), 'profile.json');
}

function isSteamGamescope() {
  return Boolean(
    process.argv.includes('--fullscreen') ||
      process.env.SteamDeck === '1' ||
      process.env.STEAM_DECK === '1' ||
      process.env.GAMESCOPE_WAYLAND_DISPLAY ||
      process.env.STEAM_GAME_DISPLAY_0,
  );
}

let mainWindow = null;
/** Last verified GitHub Release check result (renderer never supplies download URLs). */
let pendingUpdateInfo = null;
let updateInProgress = false;

function getAppImagePath() {
  if (process.platform !== 'linux') return null;
  const p = process.env.APPIMAGE;
  return typeof p === 'string' && p.length > 0 ? p : null;
}

function createWindow() {
  const startFullscreen = isSteamGamescope();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 480,
    fullscreen: startFullscreen,
    fullscreenable: true,
    autoHideMenuBar: true,
    backgroundColor: '#061511',
    icon: path.join(__dirname, 'icon.png'),
    title: 'Brasil Solarpunk 2030',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // Renderer sandbox: the preload only uses contextBridge + ipcRenderer, which are
      // available to sandboxed preloads. (If the Chromium sandbox had to be disabled above,
      // this still keeps the sandboxed-preload JS environment: no Node in the renderer.)
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      spellcheck: false,
      backgroundThrottling: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  // Open real-world civic proposal links in the external browser instead of navigating the game window.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternalSafely(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      openExternalSafely(url);
    }
  });
  mainWindow.webContents.on('will-redirect', (event, url) => {
    if (!isAppUrl(url)) event.preventDefault();
  });

  // Auto-recover & log renderer crashes so SteamOS long sessions never silently die
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    try {
      const logPath = path.join(app.getPath('userData'), 'crash.log');
      fs.appendFileSync(
        logPath,
        `[${new Date().toISOString()}] render-process-gone: ${JSON.stringify(details)}\n`,
      );
    } catch {
      // ignore log errors
    }
    if (mainWindow && !mainWindow.isDestroyed() && details.reason !== 'clean-exit') {
      void mainWindow.loadURL('app://solarpunk/index.html');
    }
  });

  void mainWindow.loadURL('app://solarpunk/index.html');
}

const gotSingleInstance = app.requestSingleInstanceLock();
if (!gotSingleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    protocol.handle('app', async (request) => {
      const reqUrl = new URL(request.url);
      // Forward any relative /api/* requests to live production Worker, degrading gracefully offline.
      if (reqUrl.pathname.startsWith('/api/')) {
        try {
          const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
          return await net.fetch(`${PROD_API_ORIGIN}${reqUrl.pathname}${reqUrl.search}`, {
            method: request.method,
            headers: request.headers,
            body: hasBody ? request.body : undefined,
            duplex: hasBody ? 'half' : undefined,
          });
        } catch {
          return new Response(JSON.stringify({ offline: true }), {
            status: 503,
            headers: { 'content-type': 'application/json; charset=utf-8' },
          });
        }
      }

      let relPath;
      try {
        relPath = decodeURIComponent(reqUrl.pathname || '/');
      } catch {
        relPath = '/index.html'; // malformed %-escape
      }
      if (relPath === '/' || relPath === '') relPath = '/index.html';
      const candidate = path.resolve(DIST_ROOT, `.${path.posix.normalize(relPath)}`);
      // Prevent directory traversal outside app-dist (also blocks sibling dirs like app-dist-evil)
      const rel = path.relative(DIST_ROOT, candidate);
      const inside = rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
      const fallbackPath = path.join(DIST_ROOT, 'index.html');
      let safePath = inside ? candidate : fallbackPath;
      let buf;
      try {
        buf = await fs.promises.readFile(safePath);
      } catch {
        safePath = fallbackPath;
        buf = await fs.promises.readFile(safePath);
      }
      const ext = path.extname(safePath).toLowerCase();
      const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
      return new Response(buf, {
        status: 200,
        headers: {
          'content-type': mime,
          'cache-control': 'no-cache',
          'content-security-policy': CONTENT_SECURITY_POLICY,
          'x-content-type-options': 'nosniff',
        },
      });
    });

    installPermissionHandlers(session.defaultSession);

    ipcMain.on('profile:readSync', (event) => {
      if (!isTrustedSender(event)) {
        event.returnValue = null;
        return;
      }
      try {
        const p = getProfilePath();
        event.returnValue = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
      } catch {
        event.returnValue = null;
      }
    });

    ipcMain.handle('profile:write', async (event, json) => {
      if (!isTrustedSender(event)) return false;
      if (typeof json !== 'string' || json.length > 512 * 1024) return false;
      try {
        const target = getProfilePath();
        const tmp = `${target}.tmp`;
        await fs.promises.mkdir(path.dirname(target), { recursive: true });
        await fs.promises.writeFile(tmp, json, 'utf8');
        await fs.promises.rename(tmp, target);
        return true;
      } catch {
        return false;
      }
    });

    ipcMain.handle('window:toggleFullscreen', (event) => {
      if (!mainWindow || !isTrustedSender(event)) return false;
      const next = !mainWindow.isFullScreen();
      mainWindow.setFullScreen(next);
      return next;
    });

    ipcMain.handle('window:isFullscreen', () => {
      return mainWindow ? mainWindow.isFullScreen() : false;
    });

    ipcMain.on('app:quit', (event) => {
      if (isTrustedSender(event)) app.quit();
    });

    ipcMain.on('app:openExternal', (event, url) => {
      if (isTrustedSender(event) && typeof url === 'string') openExternalSafely(url);
    });

    ipcMain.on('app:versionSync', (event) => {
      event.returnValue = isTrustedSender(event) ? app.getVersion() : null;
    });

    ipcMain.on('updater:canAutoUpdateSync', (event) => {
      event.returnValue = isTrustedSender(event) ? Boolean(getAppImagePath()) : false;
    });

    ipcMain.handle('updater:check', async (event) => {
      if (!isTrustedSender(event)) {
        return { status: 'error', currentVersion: app.getVersion(), canAutoUpdate: false, error: 'Untrusted sender' };
      }
      const result = await checkForUpdates({
        currentVersion: app.getVersion(),
        appImagePath: getAppImagePath(),
        fetchImpl: (url, init) => net.fetch(url, init),
      });
      pendingUpdateInfo = result.status === 'available' ? result : null;
      return {
        status: result.status,
        currentVersion: result.currentVersion,
        latestVersion: result.latestVersion,
        releaseUrl: result.releaseUrl,
        assetSize: result.assetSize,
        canAutoUpdate: result.canAutoUpdate,
        error: result.error,
      };
    });

    ipcMain.handle('updater:install', async (event) => {
      if (!isTrustedSender(event)) return { ok: false, error: 'Untrusted sender' };
      if (updateInProgress) return { ok: false, error: 'Update already in progress' };
      const appImagePath = getAppImagePath();
      if (!appImagePath) {
        return { ok: false, error: 'Auto-update is only supported in the SteamOS/Linux AppImage build.' };
      }
      if (!pendingUpdateInfo || !pendingUpdateInfo.downloadUrl) {
        return { ok: false, error: 'No verified update available. Check for updates first.' };
      }
      updateInProgress = true;
      try {
        await downloadAndApplyUpdate({
          downloadUrl: pendingUpdateInfo.downloadUrl,
          assetName: pendingUpdateInfo.assetName,
          sha256Url: pendingUpdateInfo.sha256Url,
          expectedSize: pendingUpdateInfo.assetSize,
          appImagePath,
          fetchImpl: (url, init) => net.fetch(url, init),
          onProgress: (progress) => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('updater:progress', progress);
            }
          },
        });
        // Relaunch the newly replaced AppImage directly (process.execPath points to the old FUSE mount).
        setTimeout(() => {
          app.relaunch({ execPath: appImagePath, args: process.argv.slice(1) });
          app.exit(0);
        }, 350);
        return { ok: true };
      } catch (err) {
        updateInProgress = false;
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
    });

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}
