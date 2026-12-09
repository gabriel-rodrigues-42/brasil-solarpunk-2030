import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { ArenaScene } from './scenes/ArenaScene';
import type { MapId } from '../data/maps';

export function getRenderDpr(): number {
  if (typeof window === 'undefined') return 1;
  return Math.min(window.devicePixelRatio || 1, 2);
}

export function createSolarpunkGame(parent: HTMLElement, initialMapId: MapId = 'goiania'): Phaser.Game {
  const dpr = getRenderDpr();
  const w = Math.max(320, Math.round(parent.clientWidth * dpr));
  const h = Math.max(320, Math.round(parent.clientHeight * dpr));

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    width: w,
    height: h,
    backgroundColor: '#161e26',
    pixelArt: false,
    antialias: true,
    scale: {
      mode: Phaser.Scale.NONE,
    },
    // Joystick finger + a second finger on DASH/shop buttons (+1 spare).
    input: { activePointers: 3 },
    physics: {
      default: 'arcade',
      arcade: {
        debug: false,
      },
    },
    scene: [BootScene, ArenaScene],
    callbacks: {
      preBoot: (g) => {
        g.registry.set('initialMapId', initialMapId);
      },
    },
  };

  const game = new Phaser.Game(config);
  // Dev-only handle for console debugging and the headless playtest bot (stripped from prod builds).
  if (import.meta.env.DEV) Object.assign(window, { __game: game });

  const syncCanvasCss = () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
    }
  };
  syncCanvasCss();

  const onResize = () => {
    const nextDpr = getRenderDpr();
    const nw = Math.max(320, Math.round(parent.clientWidth * nextDpr));
    const nh = Math.max(320, Math.round(parent.clientHeight * nextDpr));
    if (nw !== game.scale.width || nh !== game.scale.height) {
      game.scale.resize(nw, nh);
      syncCanvasCss();
    }
  };

  // The canvas is CSS-sized to its parent; its backbuffer must follow the parent's real size, or the
  // picture stretches. On iOS the browser bars change the page height without a window 'resize', so
  // also watch the parent itself and the visual viewport.
  window.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
  ro?.observe(parent);
  const origDestroy = game.destroy.bind(game);
  game.destroy = (removeCanvas: boolean, noReturn?: boolean) => {
    window.removeEventListener('resize', onResize);
    window.visualViewport?.removeEventListener('resize', onResize);
    ro?.disconnect();
    origDestroy(removeCanvas, noReturn);
  };

  // Phaser captures W/A/S/D, Space and 1-4 page-wide (preventDefault), so text fields (the feedback
  // box, the player name) couldn't receive them. Release the keyboard while a text field has focus.
  const isField = (t: EventTarget | null) =>
    t instanceof HTMLElement && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable);
  const setGameKeys = (on: boolean) => {
    for (const scene of game.scene.getScenes(false)) {
      const kb = scene.input?.keyboard;
      if (!kb) continue;
      kb.enabled = on;
      if (on) kb.enableGlobalCapture();
      else {
        kb.disableGlobalCapture();
        kb.resetKeys();
      }
    }
  };
  document.addEventListener('focusin', (e) => {
    if (isField(e.target)) setGameKeys(false);
  });
  document.addEventListener('focusout', (e) => {
    if (isField(e.target)) setGameKeys(true);
  });

  return game;
}
