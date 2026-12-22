import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';
import { encode } from 'fast-png';
import { inventory } from '../src/node/files.ts';
import { review as inspect } from '../src/core/review.ts';
import type { Config } from '../src/core/config.ts';

export const png = encode({ width: 3, height: 2, data: new Uint8Array(24) });
export const atlasText = 'icon.png\nsize:3,2\nfx/glow\nbounds:0,0,2,3\nrotate:90\n';
export const fixture = (t: TestContext, files: Record<string, string | Uint8Array>) => {
  const root = mkdtempSync(join(tmpdir(), 'review-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
};

export const review = (root: string, config?: Config) => inspect(inventory(root), config);
