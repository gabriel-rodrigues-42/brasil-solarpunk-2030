import { test, vi } from 'vitest';
import assert from 'node:assert/strict';

// Phaser needs a real browser; these tests only touch plain game logic.
vi.mock('phaser', () => ({ default: {} }));

import { apiUrl } from '../src/services/apiOrigin';
import { loadProfile, saveProfile } from '../src/services/storage';
import { haptics } from '../src/services/haptics';
import { memoryStorage } from './helpers/memoryStorage';

test('apiOrigin: normalizes leading slashes and defaults cleanly to same-origin paths on web', () => {
  assert.equal(apiUrl('/api/daily'), '/api/daily');
  assert.equal(apiUrl('api/world/state?map=goiania'), '/api/world/state?map=goiania');
});

test('storage desktop bridge: falls back to desktop file save and mirrors writes to solarpunkDesktop', () => {
  let desktopSavedJson: string | null = null;

  vi.stubGlobal('localStorage', memoryStorage());
  vi.stubGlobal('window', {
    solarpunkDesktop: {
      isDesktop: true,
      platform: 'linux',
      readProfileSync: () =>
        JSON.stringify({
          lang: 'en',
          solarShards: 777,
          clearedMaps: ['goiania', 'river'],
        }),
      writeProfile: (json: string) => {
        desktopSavedJson = json;
      },
    },
  });

  const loaded = loadProfile();
  assert.equal(loaded.lang, 'en');
  assert.equal(loaded.solarShards, 777);
  assert.deepEqual(loaded.clearedMaps, ['goiania', 'river']);

  saveProfile({ ...loaded, solarShards: 999 });
  assert.ok(desktopSavedJson, 'expected writeProfile to receive mirrored JSON');
  assert.equal(JSON.parse(desktopSavedJson).solarShards, 999);
});

test('haptics: triggers dual-rumble on connected SteamOS/Xbox gamepads', () => {
  const effects: { type: string; params: GamepadEffectParameters }[] = [];
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) SteamDeck',
    getGamepads: () => [
      {
        connected: true,
        vibrationActuator: {
          playEffect: (type: string, params: GamepadEffectParameters) => {
            effects.push({ type, params });
            return Promise.resolve('complete');
          },
        },
      },
    ],
  });

  haptics.setEnabled(true);
  haptics.trigger('boss');
  assert.equal(effects.length, 1);
  assert.equal(effects[0].type, 'dual-rumble');
  assert.ok((effects[0].params.strongMagnitude ?? 0) >= 0.8);
  assert.ok((effects[0].params.duration ?? 0) >= 200);
});
