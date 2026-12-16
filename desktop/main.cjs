const { app, BrowserWindow, ipcMain, protocol, shell, net } = require('electron');
const fs = require('fs');
const path = require('path');

// SteamOS / Gamescope & handheld controller optimizations:
// 1. AppImages mounted via FUSE inside SteamOS Gamescope lack SUID root on chrome-sandbox,
//    and SteamOS /dev/shm can be small enough to trigger renderer OOM crashes after ~10 minutes.
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('no-sandbox');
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
      sandbox: false,
      backgroundThrottling: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  // Open real-world civic proposal links in the external browser instead of navigating the game window.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('app://solarpunk')) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) {
        void shell.openExternal(url);
      }
    }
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
          return await net.fetch(`${PROD_API_ORIGIN}${reqUrl.pathname}${reqUrl.search}`, {
            method: request.method,
            headers: request.headers,
            body: request.method !== 'GET' && request.method !== 'HEAD' ? request.body : undefined,
          });
        } catch {
          return new Response(JSON.stringify({ offline: true }), {
            status: 503,
            headers: { 'content-type': 'application/json; charset=utf-8' },
          });
        }
      }

      let relPath = decodeURIComponent(reqUrl.pathname || '/');
      if (relPath === '/' || relPath === '') relPath = '/index.html';
      const candidate = path.normalize(path.join(DIST_ROOT, relPath));
      // Prevent directory traversal outside app-dist
      const safePath =
        candidate.startsWith(DIST_ROOT) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
          ? candidate
          : path.join(DIST_ROOT, 'index.html');

      const ext = path.extname(safePath).toLowerCase();
      const mime = MIME_BY_EXT[ext] || 'application/octet-stream';
      const buf = await fs.promises.readFile(safePath);
      return new Response(buf, {
        status: 200,
        headers: {
          'content-type': mime,
          'cache-control': 'no-cache',
        },
      });
    });

    ipcMain.on('profile:readSync', (event) => {
      try {
        const p = getProfilePath();
        event.returnValue = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
      } catch {
        event.returnValue = null;
      }
    });

    ipcMain.handle('profile:write', async (_event, json) => {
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

    ipcMain.handle('window:toggleFullscreen', () => {
      if (!mainWindow) return false;
      const next = !mainWindow.isFullScreen();
      mainWindow.setFullScreen(next);
      return next;
    });

    ipcMain.handle('window:isFullscreen', () => {
      return mainWindow ? mainWindow.isFullScreen() : false;
    });

    ipcMain.on('app:quit', () => {
      app.quit();
    });

    ipcMain.on('app:openExternal', (_event, url) => {
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        void shell.openExternal(url);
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
