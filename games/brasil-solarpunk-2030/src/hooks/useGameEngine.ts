import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type Phaser from 'phaser';
import type { MapId } from '../data/maps';
import { gameBus } from '../game/eventBus';
import type { StartRunConfig } from '../game/types';
import type { GameMode, StartExpeditionConfig } from '../game/expedition/types';
import { isDesktopApp } from '../services/desktopBridge';
import type { PlayerProfile } from '../services/storage';

const SCENE_KEY_BY_MODE: Record<GameMode, string> = {
  arena: 'ArenaScene',
  expedition: 'ExpeditionScene',
};

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback?: (id: number) => void;
};

export interface GameEngine {
  /** Host element for the Phaser canvas. */
  containerRef: RefObject<HTMLDivElement | null>;
  /** True once a scene reported `mode:ready` (stays true afterwards). */
  engineReady: boolean;
  /** After the Title Screen hero paints, quietly warm up Phaser + the map art during idle time. */
  scheduleWarmup: (mapId: MapId, mode: GameMode) => void;
  /** Starts an Act II run now if the Arena scene is ready, otherwise boots/switches the engine and queues it. */
  launchArena: (config: StartRunConfig) => void;
  /** Starts an Act I run now if the Expedition scene is ready, otherwise boots/switches the engine and queues it. */
  launchExpedition: (config: StartExpeditionConfig) => void;
  /** Whether `mode`'s scene is the active Phaser mode and still running (a suspended run can be resumed). */
  isSceneAlive: (mode: GameMode) => boolean;
  /** The mode of the scene that last reported `mode:ready`. */
  getActivePhaserMode: () => GameMode | null;
}

/** Owns the lazily-loaded Phaser game: boot, warmup, mode switches and the start configs waiting for a scene. */
export function useGameEngine(profileRef: RefObject<PlayerProfile>, worldZoom: number): GameEngine {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const gameBootingRef = useRef(false);
  const warmupCancelRef = useRef<(() => void) | null>(null);
  const sceneReadyRef = useRef(false);
  const activePhaserModeRef = useRef<GameMode | null>(null);
  const pendingStartConfigRef = useRef<StartRunConfig | null>(null);
  const pendingExpeditionConfigRef = useRef<StartExpeditionConfig | null>(null);
  const [engineReady, setEngineReady] = useState(false);

  /** Hands a queued start config to the scene that just became ready for `mode`. */
  const flushPendingStart = useCallback((mode: GameMode) => {
    if (mode === 'expedition' && pendingExpeditionConfigRef.current) {
      const cfg = pendingExpeditionConfigRef.current;
      pendingExpeditionConfigRef.current = null;
      gameBus.emit('exp:cmd_start', cfg);
    } else if (mode === 'arena' && pendingStartConfigRef.current) {
      const cfg = pendingStartConfigRef.current;
      pendingStartConfigRef.current = null;
      gameBus.emit('cmd:start', cfg);
    }
  }, []);

  /** Lazy-loads the Phaser chunk and boots BootScene (or switches/re-arms mode cleanly if already booted). */
  const ensureGame = useCallback(
    (mapId: MapId, targetMode: GameMode) => {
      const game = gameRef.current;
      if (game) {
        const isSceneActive = game.scene.isActive(SCENE_KEY_BY_MODE[targetMode]);
        if (activePhaserModeRef.current !== targetMode || !isSceneActive) {
          sceneReadyRef.current = false;
          void import('../game/createGame').then(({ switchGameMode }) => {
            if (!gameRef.current) return;
            switchGameMode(gameRef.current, targetMode, pendingExpeditionConfigRef.current ?? undefined);
            pendingExpeditionConfigRef.current = null;
          });
        } else {
          // Same scene is already active: guarantee pending start configs are never silently dropped!
          sceneReadyRef.current = true;
          setEngineReady(true);
          flushPendingStart(targetMode);
        }
        return;
      }
      if (gameBootingRef.current || !containerRef.current) return;
      gameBootingRef.current = true;
      if (warmupCancelRef.current) {
        warmupCancelRef.current();
        warmupCancelRef.current = null;
      }
      void import('../game/createGame')
        .then(({ createSolarpunkGame }) => {
          if (!containerRef.current || gameRef.current) return;
          gameRef.current = createSolarpunkGame(containerRef.current, mapId, targetMode, profileRef.current.worldZoom);
        })
        .catch(() => {
          gameBootingRef.current = false;
        });
    },
    [flushPendingStart, profileRef],
  );

  const scheduleWarmup = useCallback(
    (mapId: MapId, mode: GameMode) => {
      if (gameRef.current || gameBootingRef.current || warmupCancelRef.current !== null) return;
      const run = () => {
        warmupCancelRef.current = null;
        ensureGame(mapId, mode);
      };
      if (isDesktopApp()) {
        // Desktop / SteamOS loads everything locally from app.asar (zero network cost):
        // warm up Phaser + WebGL right after the first title paint so pressing Play doesn't stutter.
        const rafId = window.requestAnimationFrame(run);
        warmupCancelRef.current = () => window.cancelAnimationFrame(rafId);
        return;
      }
      const w = window as IdleWindow;
      if (typeof w.requestIdleCallback === 'function') {
        const id = w.requestIdleCallback(run, { timeout: 2500 });
        warmupCancelRef.current = () => w.cancelIdleCallback?.(id);
      } else {
        const id = window.setTimeout(run, 2200);
        warmupCancelRef.current = () => window.clearTimeout(id);
      }
    },
    [ensureGame],
  );

  const launchArena = useCallback(
    (config: StartRunConfig) => {
      if (sceneReadyRef.current && activePhaserModeRef.current === 'arena') {
        gameBus.emit('cmd:start', config);
      } else {
        pendingStartConfigRef.current = config;
        ensureGame(config.mapId, 'arena');
      }
    },
    [ensureGame],
  );

  const launchExpedition = useCallback(
    (config: StartExpeditionConfig) => {
      if (sceneReadyRef.current && activePhaserModeRef.current === 'expedition') {
        gameBus.emit('exp:cmd_start', config);
      } else {
        pendingExpeditionConfigRef.current = config;
        ensureGame(config.mapId, 'expedition');
      }
    },
    [ensureGame],
  );

  const isSceneAlive = useCallback(
    (mode: GameMode) =>
      Boolean(gameRef.current) &&
      activePhaserModeRef.current === mode &&
      Boolean(gameRef.current?.scene.isActive(SCENE_KEY_BY_MODE[mode])),
    [],
  );

  const getActivePhaserMode = useCallback(() => activePhaserModeRef.current, []);

  useEffect(() => {
    return () => {
      warmupCancelRef.current?.();
      warmupCancelRef.current = null;
      gameRef.current?.destroy(true);
      gameRef.current = null;
      gameBootingRef.current = false;
    };
  }, []);

  useEffect(
    () =>
      gameBus.on('mode:ready', (mode) => {
        activePhaserModeRef.current = mode;
        sceneReadyRef.current = true;
        setEngineReady(true);
        flushPendingStart(mode);
      }),
    [flushPendingStart],
  );

  useEffect(() => {
    // Registry keeps the value for scenes that start later (switchGameMode); the event updates live ones.
    gameRef.current?.registry.set('worldZoom', worldZoom);
    gameBus.emit('cmd:set_world_zoom', worldZoom);
  }, [worldZoom]);

  return {
    containerRef,
    engineReady,
    scheduleWarmup,
    launchArena,
    launchExpedition,
    isSceneAlive,
    getActivePhaserMode,
  };
}
