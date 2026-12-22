import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { delivery } from '../core/files.ts';

export const inventory = (root: string) => {
  const paths: string[] = [];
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
