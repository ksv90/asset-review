import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

export interface FileInfo {
  path: string;
  bytes: number;
  sha256: string;
}

export interface Delivery {
  files: ReadonlyMap<string, FileInfo>;
  read: (path: string) => Uint8Array;
}

export type FileEntry = readonly [path: string, data: Uint8Array];

export const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export const digest = (data: Uint8Array | string) => {
  return bytesToHex(sha256(typeof data === 'string' ? new TextEncoder().encode(data) : data));
};

// Match directory traversal order, including siblings like a/icon.png and a.json.
// Сохраняем порядок обхода папок, в том числе для соседних путей a/icon.png и a.json.
const bySegment = (a: string, b: string) => {
  const left = a.split('/');
  const right = b.split('/');
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const order = compare(left[i], right[i]);
    if (order) return order;
  }
  return left.length - right.length;
};

export const delivery = (paths: Iterable<string>, load: Delivery['read']): Delivery => {
  const files = new Map<string, FileInfo>();
  for (const path of [...paths].sort(bySegment)) {
    const parts = path.split('/');
    if (parts.includes('.git') || parts.at(-1) === '.DS_Store') continue;
    if (parts.some(p => !p || p === '.' || p === '..') || /[\\\0]|^[A-Za-z]:/.test(path)) {
      throw new Error('Expected a relative delivery path: ' + path);
    }
    if (files.has(path)) throw new Error('Duplicate delivery path: ' + path);
    const data = load(path);
    files.set(path, { path, bytes: data.byteLength, sha256: digest(data) });
  }
  const read = (path: string) => {
    const info = files.get(path);
    if (!info) throw new Error('Not in delivery: ' + path);
    const bytes = load(path);
    if (digest(bytes) !== info.sha256) throw new Error('File changed during review: ' + path);
    return bytes;
  };
  return { files, read };
};

export const fromMemory = (entries: Iterable<FileEntry>): Delivery => {
  const data = new Map<string, Uint8Array>();
  for (const [path, bytes] of entries) {
    if (data.has(path)) throw new Error('Duplicate delivery path: ' + path);
    data.set(path, bytes);
  }
  return delivery(data.keys(), path => data.get(path)!);
};
