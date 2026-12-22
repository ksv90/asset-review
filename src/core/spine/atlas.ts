import { TextureAtlas } from '@esotericsoftware/spine-core';
import { decode, hasPngSignature } from 'fast-png';
import type { Delivery } from '../files.ts';
import { message, scoped, type Result } from '../report.ts';

/**
 * Resolves page names against the atlas folder. Keeps absolute paths and leading parent
 * references detectable by the caller.
 *
 * Вычисляет путь от папки атласа. Сохраняет признаки абсолютного пути и выхода за пределы
 * поставки для проверки вызывающей функцией.
 */
const resolvePage = (file: string, name: string) => {
  if (name.startsWith('/')) return name;
  const parts = file.split('/').slice(0, -1);
  for (const part of name.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (parts.length && parts.at(-1) !== '..') parts.pop();
      else parts.push('..');
    } else parts.push(part);
  }
  return parts.join('/');
};

/**
 * Parses one atlas and appends S02–S04 observations for every page. Validates rotation-aware
 * bounds against decoded pixels. Page errors leave other pages available for inspection.
 *
 * Разбирает атлас и добавляет результаты S02–S04 для каждой страницы. Сверяет границы с
 * декодированным изображением с учётом поворота. Ошибка одной страницы не мешает проверить
 * остальные.
 *
 * @throws If the atlas cannot be read or has no pages. Если атлас не читается или в нём нет
 * страниц.
 */
export const inspectAtlas = (input: Delivery, file: string, results: Result[]) => {
  const note = scoped(results, file);
  const paths: string[] = [];
  const images: { path: string; width: number; height: number }[] = [];
  const atlas = new TextureAtlas(new TextDecoder().decode(input.read(file)));
  if (!atlas.pages.length) throw new Error('Empty atlas');
  for (const page of atlas.pages) {
    const path = resolvePage(file, page.name);
    paths.push(path);
    if (path.startsWith('/') || path.startsWith('../') || !input.files.has(path)) {
      const matches = [...input.files.keys()].filter(key => key.toLowerCase() === path.toLowerCase());
      note('S02', 'mismatch', 'Expected ' + path + ', found ' + (matches.join(', ') || 'no matching file'));
      note('S03', matches.length ? 'unverified' : 'mismatch', 'Missing exact page ' + path);
      note('S04', 'unverified', path);
      continue;
    }
    note('S02', 'pass', path);
    try {
      const data = input.read(path);
      const header = new DataView(data.buffer, data.byteOffset, data.byteLength);
      if (data.length >= 24 && hasPngSignature(data) && header.getUint32(16) * header.getUint32(20) > 32_000_000) {
        note('S03', 'unverified', path + ' exceeds the local decoder pixel limit');
        note('S04', 'unverified', path);
        continue;
      }
      const { width, height } = decode(data, { checkCrc: true });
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

/**
 * Parsed Spine atlas, all referenced page paths and dimensions of successfully decoded images.
 *
 * Разобранный атлас Spine, пути всех страниц и размеры успешно декодированных изображений.
 */
export type Atlas = ReturnType<typeof inspectAtlas>;
