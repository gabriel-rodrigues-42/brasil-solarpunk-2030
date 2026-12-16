import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'phaser') {
      return {
        shortCircuit: true,
        url: 'data:text/javascript,export default {};',
      };
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith('file:')
    ) {
      const parentDir = path.dirname(new URL(context.parentURL).pathname);
      const tsPath = path.resolve(parentDir, `${specifier}.ts`);
      if (fs.existsSync(tsPath)) {
        return nextResolve(`${specifier}.ts`, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const { apiUrl } = await import('../../src/services/apiOrigin.ts');
const { loadProfile, saveProfile } = await import('../../src/services/storage.ts');
const { haptics } = await import('../../src/services/haptics.ts');

test('apiOrigin: normalizes leading slashes and defaults cleanly to same-origin paths on web', () => {
  assert.equal(apiUrl('/api/daily'), '/api/daily');
  assert.equal(apiUrl('api/world/state?map=goiania'), '/api/world/state?map=goiania');
});

test('storage desktop bridge: falls back to desktop file save and mirrors writes to solarpunkDesktop', () => {
  const mem = new Map();
  let desktopSavedJson = null;

  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
  globalThis.window = {
    solarpunkDesktop: {
      isDesktop: true,
      platform: 'linux',
      readProfileSync: () =>
        JSON.stringify({
          lang: 'en',
          solarShards: 777,
          clearedMaps: ['goiania', 'river'],
        }),
      writeProfile: (json) => {
        desktopSavedJson = json;
      },
    },
  };

  const loaded = loadProfile();
  assert.equal(loaded.lang, 'en');
  assert.equal(loaded.solarShards, 777);
  assert.deepEqual(loaded.clearedMaps, ['goiania', 'river']);

  saveProfile({ ...loaded, solarShards: 999 });
  assert.ok(desktopSavedJson, 'expected writeProfile to receive mirrored JSON');
  assert.equal(JSON.parse(desktopSavedJson).solarShards, 999);
});

test('haptics: triggers dual-rumble on connected SteamOS/Xbox gamepads', () => {
  const effects = [];
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) SteamDeck',
      getGamepads: () => [
        {
          connected: true,
          vibrationActuator: {
            playEffect: (type, params) => {
              effects.push({ type, params });
              return Promise.resolve('complete');
            },
          },
        },
      ],
    },
  });

  haptics.setEnabled(true);
  haptics.trigger('boss');
  assert.equal(effects.length, 1);
  assert.equal(effects[0].type, 'dual-rumble');
  assert.ok(effects[0].params.strongMagnitude >= 0.8);
  assert.ok(effects[0].params.duration >= 200);
});
