import { posix } from 'node:path';
import { TextureAtlas } from '@esotericsoftware/spine-core';
import { PNG } from 'pngjs';
import type { Delivery } from '../files.ts';
import { message, scoped, type Result } from '../report.ts';

export const inspectAtlas = (input: Delivery, file: string, results: Result[]) => {
  const note = scoped(results, file);
  const paths: string[] = [];
  const images: { path: string; width: number; height: number }[] = [];
  const atlas = new TextureAtlas(input.read(file).toString('utf8'));
  if (!atlas.pages.length) throw new Error('Empty atlas');
  for (const page of atlas.pages) {
    const path = posix.join(posix.dirname(file), page.name);
    paths.push(path);
    if (posix.isAbsolute(page.name) || path.startsWith('../') || !input.files.has(path)) {
      const matches = [...input.files.keys()].filter(key => key.toLowerCase() === path.toLowerCase());
      note('S02', 'mismatch', 'Expected ' + path + ', found ' + (matches.join(', ') || 'no matching file'));
      note('S03', matches.length ? 'unverified' : 'mismatch', 'Missing exact page ' + path);
      note('S04', 'unverified', path);
      continue;
    }
    note('S02', 'pass', path);
    try {
      const data = input.read(path);
      if (data.length >= 24 && data.readUInt32BE(0) === 0x89504e47 &&
          data.readUInt32BE(16) * data.readUInt32BE(20) > 32_000_000) {
        note('S03', 'unverified', path + ' exceeds the local decoder pixel limit');
        note('S04', 'unverified', path);
        continue;
      }
      const { width, height } = PNG.sync.read(data, { checkCRC: true });
      images.push({ path, width, height });
      note('S03', 'pass', path);
      const problems: string[] = [];
      if ((page.width && page.width !== width) || (page.height && page.height !== height)) {
        problems.push('atlas ' + page.width + 'x' + page.height + ', PNG ' + width + 'x' + height);
      }
      for (const r of page.regions) {
        const rotated = r.degrees === 90 || r.degrees === 270;
        const w = rotated ? r.height : r.width;
        const h = rotated ? r.width : r.height;
        if (![r.x, r.y, w, h].every(Number.isInteger) || r.x < 0 || r.y < 0 || w <= 0 || h <= 0 ||
            r.x + w > width || r.y + h > height) {
          problems.push(r.name + ' [' + [r.x, r.y, w, h].join(',') + '] outside ' + width + 'x' + height);
        }
      }
      if (!page.width || !page.height) problems.push('Missing atlas page dimensions for runtime UVs');
      if (problems.length) {
        for (const problem of problems) note('S04', 'mismatch', path + ': ' + problem);
      } else note('S04', 'pass', path);
    } catch (error) {
      note('S03', 'mismatch', path + ': ' + message(error));
      note('S04', 'unverified', path);
    }
  }
  return { atlas, paths, images };
};

export type Atlas = ReturnType<typeof inspectAtlas>;
