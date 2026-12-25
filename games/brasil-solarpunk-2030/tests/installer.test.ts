import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

it.skipIf(process.platform !== 'linux')(
  'installs only a matching game release and validates its published digest',
  () => {
    const name = 'Brasil-Solarpunk-2030-x86_64.AppImage';
    const base = 'https://github.com/gabriel-rodrigues-42/galera-games/releases/download/';
    function release(tag: string) {
      return {
        tag_name: tag,
        assets: [name, 'SHA256SUMS.txt'].map((file) => ({ name: file, browser_download_url: base + tag + '/' + file })),
      };
    }
    for (const [tags, valid] of [
      [['alex-v7.0.0', 'solarpunk-v1.2.3'], true],
      [['alex-v7.0.0'], true],
      [['solarpunk-v1.2.3'], false],
    ] as const) {
      const dir = mkdtempSync(join(tmpdir(), 'solar-installer-'));
      try {
        writeFileSync(
          join(dir, 'curl'),
          [
            '#!/bin/bash',
            'case "$*" in',
            '*api.github.com*) echo "$FEED" ;;',
            '*solarpunk-v1.2.3/SHA256*) printf "$PAYLOAD" | sha256sum | sed "s/  -/  $ASSET/" ;;',
            '*solarpunk-v1.2.3/*.AppImage*) printf "\\177ELFdemo" > "${!#}" ;;',
            '*) exit 1 ;;',
            'esac',
          ].join('\n'),
          { mode: 0o755 },
        );
        const result = execFileSync('bash', [resolve('public/install-steamos.sh')], {
          cwd: dir,
          encoding: 'utf8',
          env: {
            HOME: dir,
            PATH: dir + ':/usr/bin:/bin',
            FEED: JSON.stringify(tags.map(release)),
            ASSET: name,
            PAYLOAD: valid ? '\\177ELFdemo' : 'invalid',
          },
        });
        const installed = valid && tags.some((tag) => tag === 'solarpunk-v1.2.3');
        expect(existsSync(join(dir, 'Applications', name)), result).toBe(installed);
        if (installed) expect(result).toContain('Verified SHA-256');
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  },
);
