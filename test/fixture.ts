import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';
import { PNG } from 'pngjs';

export const png = PNG.sync.write(new PNG({ width: 3, height: 2, fill: true }));
export const atlasText = 'icon.png\nsize:3,2\nfx/glow\nbounds:0,0,2,3\nrotate:90\n';
export const fixture = (t: TestContext, files: Record<string, string | Buffer>) => {
  const root = mkdtempSync(join(tmpdir(), 'review-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
};
