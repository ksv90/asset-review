import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';
import { encode } from 'fast-png';
import { inventory } from '../src/node/files.ts';
import { review as inspect } from '../src/core/review.ts';
import type { Config } from '../src/core/schemas/config.ts';

/**
 * Transparent 3 × 2 image for atlas dimension and corruption tests.
 *
 * Прозрачное изображение 3 × 2 для проверки размеров и повреждений страниц атласа.
 */
export const png = encode({ width: 3, height: 2, data: new Uint8Array(24) });

/**
 * A rotated 2 × 3 region exactly fills the 3 × 2 fixture page.
 *
 * Повёрнутый регион 2 × 3 точно заполняет тестовую страницу 3 × 2.
 */
export const atlasText = 'icon.png\nsize:3,2\nfx/glow\nbounds:0,0,2,3\nrotate:90\n';

/**
 * Writes a temporary delivery from trusted test data and registers cleanup with the test context.
 *
 * Создаёт временную поставку из доверенных тестовых данных и регистрирует очистку в контексте
 * теста.
 */
export const fixture = (t: TestContext, files: Record<string, string | Uint8Array>) => {
  const root = mkdtempSync(join(tmpdir(), 'review-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
};

/**
 * Runs local inspection against a fixture without adding delivery comparisons.
 *
 * Проверяет локальные тестовые файлы без сравнения поставок.
 */
export const review = (root: string, config?: Config) => inspect(inventory(root), config);
