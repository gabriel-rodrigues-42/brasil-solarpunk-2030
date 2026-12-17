import { gameBus } from '../game/eventBus';
import type { GameMode } from '../game/expedition/types';

/** Pauses or resumes the running scene: the Expedition scene in Act I, the Arena scene otherwise. */
export function emitPause(mode: GameMode | null, paused: boolean) {
  if (mode === 'expedition') gameBus.emit('exp:cmd_pause', paused);
  else gameBus.emit('cmd:pause', paused);
}
