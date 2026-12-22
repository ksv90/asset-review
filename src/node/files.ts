import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { delivery } from '../core/files.ts';

/**
 * Recursively indexes regular files under a local root. Skips symbolic links encountered during
 * traversal and delegates ordering and integrity checks to the core.
 *
 * Рекурсивно собирает обычные файлы в локальной папке. Пропускает встреченные символьные ссылки.
 * Порядок и контроль целостности определяет ядро.
 */
export const inventory = (root: string) => {
  const paths: string[] = [];
  /**
   * Collects paths relative to the root using forward slashes on every platform.
   *
   * Собирает пути от корня с прямыми слешами на всех платформах.
   */
  const visit = (folder: string) => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const path = folder ? folder + '/' + entry.name : entry.name;
      if (entry.isDirectory()) visit(path);
      if (entry.isFile()) paths.push(path);
    }
  };
  visit('');
  return delivery(paths, path => readFileSync(join(root, path)));
};
