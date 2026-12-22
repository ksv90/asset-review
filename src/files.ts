import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface FileInfo {
  path: string;
  bytes: number;
  sha256: string;
}

export const inventory = (root: string) => {
  const files = new Map<string, FileInfo>();
  const read = (path: string) => {
    if (!files.has(path)) throw new Error('Not in delivery: ' + path);
    const bytes = readFileSync(join(root, path));
    if (digest(bytes) !== files.get(path)?.sha256) throw new Error('File changed during review: ' + path);
    return bytes;
  };
  const visit = (folder: string) => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true }).sort((a, b) => compare(a.name, b.name))) {
      if (entry.name === '.git' || entry.name === '.DS_Store') continue;
      const path = folder ? folder + '/' + entry.name : entry.name;
      if (entry.isDirectory()) visit(path);
      if (!entry.isFile()) continue;
      const data = readFileSync(join(root, path));
      files.set(path, { path, bytes: data.length, sha256: digest(data) });
    }
  };
  visit('');
  return { files, read };
};

export const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export const digest = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex');
export type Delivery = ReturnType<typeof inventory>;
