import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * vite.config.ts aliases `phaser` to the custom build in src/game/phaser-custom. Anything game code reaches through
 * the namespace (`Phaser.Math.Clamp`), a factory (`scene.add.text`), a creator (`scene.make.graphics`) or the loader
 * (`scene.load.spritesheet`) must be included there, or it is undefined at runtime while TypeScript stays green.
 */

const GAME_DIR = path.resolve(import.meta.dirname, '../src/game');

function gameSources(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(ent.name) && !ent.name.endsWith('.d.ts')) out.push(fs.readFileSync(full, 'utf8'));
    }
  };
  walk(GAME_DIR);
  return out;
}

/** Phaser's src touches window/document/navigator while being imported; a do-anything proxy is enough for that. */
async function loadCustomPhaser(): Promise<Record<string, unknown>> {
  const any: unknown = new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any),
    apply: () => any,
    construct: () => any as object,
    set: () => true,
  });
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('navigator', { userAgent: '', maxTouchPoints: 0 });
  vi.stubGlobal('document', any);
  for (const k of ['Image', 'HTMLCanvasElement', 'HTMLImageElement', 'HTMLVideoElement', 'WebGLRenderingContext']) {
    vi.stubGlobal(k, class {});
  }
  return (await import('../src/game/phaser-custom/index.js')).default;
}

function protoHas(ctor: unknown, name: string): boolean {
  return typeof ctor === 'function' && typeof (ctor.prototype as Record<string, unknown>)[name] === 'function';
}

test('custom Phaser build provides every namespace path, factory, creator and loader method the game uses', async () => {
  const Phaser = await loadCustomPhaser();
  const sources = gameSources();
  const missing: string[] = [];

  const paths = new Set<string>();
  for (const src of sources) {
    for (const m of src.matchAll(/\bPhaser\.([A-Z]\w*(?:\.\w+)*)/g)) {
      if (!m[1].startsWith('Types.')) paths.add(m[1]);
    }
  }
  assert.ok(paths.size > 20, 'expected to find Phaser.* references in src/game');
  for (const p of paths) {
    let cur: unknown = Phaser;
    for (const seg of p.split('.')) cur = cur == null ? undefined : (cur as Record<string, unknown>)[seg];
    if (cur === undefined) missing.push(`Phaser.${p}`);
  }

  const GameObjects = Phaser.GameObjects as Record<string, unknown>;
  const Loader = Phaser.Loader as Record<string, unknown>;
  // File types (load.image, load.spritesheet...) are copied onto each LoaderPlugin instance, not its prototype.
  const fileTypes: Record<string, unknown> = {};
  (Loader.FileTypesManager as { install(target: object): void }).install(fileTypes);
  const provides: Record<string, (name: string) => boolean> = {
    add: (name) => protoHas(GameObjects.GameObjectFactory, name),
    make: (name) => protoHas(GameObjects.GameObjectCreator, name),
    load: (name) => typeof fileTypes[name] === 'function' || protoHas(Loader.LoaderPlugin, name),
  };
  for (const src of sources) {
    // `scene.add.x(`, `this.make.x(`, `scene.load.x(` and helpers taking `loader: Phaser.Loader.LoaderPlugin`.
    for (const m of src.matchAll(/\b(add|make|load|loader)\s*\.\s*(\w+)\s*\(/g)) {
      const owner = m[1] === 'loader' ? 'load' : m[1];
      if (!provides[owner](m[2])) missing.push(`${m[1]}.${m[2]}()`);
    }
  }

  assert.deepEqual([...new Set(missing)], [], 'add these to src/game/phaser-custom/index.js');
});
