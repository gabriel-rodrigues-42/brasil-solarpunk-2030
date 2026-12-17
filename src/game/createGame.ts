import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { ArenaScene } from './scenes/ArenaScene';
import { ExpeditionScene } from './scenes/ExpeditionScene';
import type { MapId } from '../data/maps';
import type { GameMode, StartExpeditionConfig } from './expedition/types';

export function getRenderDpr(): number {
  if (typeof window === 'undefined') return 1;
  const dpr = window.devicePixelRatio || 1;
  const isMobile =
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
    Math.min(window.innerWidth, window.innerHeight) <= 500;
  const deviceMem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const lowMemMobile = isMobile && typeof deviceMem === 'number' && deviceMem < 4;
  return lowMemMobile ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
}

/**
 * Cleanly switches the active Phaser gameplay scene (stopping the inactive mode completely
 * so Arena and Expedition never run simultaneously or leak listeners).
 */
export function switchGameMode(
  game: Phaser.Game,
  mode: GameMode,
  pendingExpeditionConfig?: StartExpeditionConfig,
): void {
  const targetKey = mode === 'expedition' ? 'ExpeditionScene' : 'ArenaScene';
  const otherKey = mode === 'expedition' ? 'ArenaScene' : 'ExpeditionScene';

  if (pendingExpeditionConfig) {
    game.registry.set('pendingExpeditionConfig', pendingExpeditionConfig);
  } else {
    game.registry.remove('pendingExpeditionConfig');
  }

  if (game.scene.isActive(otherKey) || game.scene.isPaused(otherKey)) {
    game.scene.stop(otherKey);
  }
  if (!game.scene.isActive(targetKey)) {
    game.scene.start(targetKey);
  }
}

export function createSolarpunkGame(
  parent: HTMLElement,
  initialMapId: MapId = 'goiania',
  initialMode: GameMode = 'arena',
  /** Player's Game size (0.8–1.4) so the first scene frames correctly before any `cmd:set_world_zoom`. */
  initialWorldZoom = 1,
): Phaser.Game {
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
    // Joystick finger + a second finger on DASH/skill buttons (+1 spare).
    input: { activePointers: 3 },
    // All game audio runs through our Web Audio SoundEngine; prevent Phaser from allocating a competing AudioContext.
    audio: { noAudio: true },
    physics: {
      default: 'arcade',
      arcade: {
        debug: false,
      },
    },
    scene: [BootScene, ArenaScene, ExpeditionScene],
    callbacks: {
      preBoot: (g) => {
        g.registry.set('initialMapId', initialMapId);
        g.registry.set('initialMode', initialMode);
        // Scenes derive phone framing from CSS px (backbuffer px / renderDpr) × the player's Game size.
        g.registry.set('renderDpr', dpr);
        g.registry.set('worldZoom', initialWorldZoom);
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
      // Set before resize: the scenes' resize handlers read it to recompute zoom.
      game.registry.set('renderDpr', nextDpr);
      game.scale.resize(nw, nh);
      syncCanvasCss();
    }
  };

  window.addEventListener('resize', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => onResize()) : null;
  ro?.observe(parent);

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
  const onFocusIn = (e: FocusEvent) => {
    if (isField(e.target)) setGameKeys(false);
  };
  const onFocusOut = (e: FocusEvent) => {
    if (isField(e.target)) setGameKeys(true);
  };
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);

  const onContextLost = (ev: Event) => {
    ev.preventDefault();
  };
  const onContextRestored = () => {
    onResize();
  };
  game.canvas?.addEventListener('webglcontextlost', onContextLost, false);
  game.canvas?.addEventListener('webglcontextrestored', onContextRestored, false);

  const origDestroy = game.destroy.bind(game);
  game.destroy = (removeCanvas: boolean, noReturn?: boolean) => {
    window.removeEventListener('resize', onResize);
    window.visualViewport?.removeEventListener('resize', onResize);
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', onFocusOut);
    game.canvas?.removeEventListener('webglcontextlost', onContextLost, false);
    game.canvas?.removeEventListener('webglcontextrestored', onContextRestored, false);
    ro?.disconnect();
    origDestroy(removeCanvas, noReturn);
  };

  return game;
}
