import type { Revision } from '../core/schemas/revision.ts';
import type { FrameNote } from '../core/schemas/visual.ts';
import type { Report, Result } from '../core/index.ts';
import { indexFiles } from './files.ts';

/**
 * A folder picker adds the selected root to each path. The CLI starts inside it.
 *
 * Браузер добавляет выбранную папку к путям. CLI считает пути от этой папки.
 */
export const openDelivery = (entries: readonly (readonly [string, File])[]) => {
  const first = entries[0]?.[0].split('/')[0];
  const root = first && entries.every(([path]) => path.startsWith(first + '/')) ? first : '';
  const paths = entries.map(([path, file]) => [root ? path.slice(root.length + 1) : path, file] as const);
  return { root, ...indexFiles(paths) };
};

export type LocalDelivery = ReturnType<typeof openDelivery>;

/**
 * Indexes shared dependencies once. Unmapped findings remain accessible in the selected view.
 *
 * Индексирует общие зависимости. Замечания без привязки видны и при фильтрации по выбору.
 */
export const owners = (report: Pick<Report, 'animations'>) => {
  const index = new Map<string, Set<string>>();
  for (const item of report.animations) {
    const paths = new Set([item.file, item.atlas, ...item.pages]);
    for (const path of [...paths]) {
      const parts = path.split('/');
      for (let i = 1; i < parts.length; i++) paths.add(parts.slice(0, i).join('/'));
    }
    paths.add(item.key);
    for (const path of paths) {
      const matches = index.get(path) ?? new Set();
      matches.add(item.file);
      index.set(path, matches);
    }
  }
  return index;
};

/**
 * Accepts structured object details only. Free text cannot reliably identify a clip.
 *
 * Использует только структурированные данные. Произвольный текст не определяет клип однозначно.
 */
export const target = (row: Result) => {
  if (!row.detail.startsWith('{')) return;
  try {
    const { kind, name, skin } = JSON.parse(row.detail.split(' missing atlas region ')[0]);
    if (kind === 'clip' && typeof name === 'string') return { clip: name };
    const value = kind === 'skin' ? name : skin;
    if (typeof value === 'string') return { skin: value };
  } catch {
    return;
  }
};

/**
 * Builds a directory hierarchy from exact paths, retaining only matching leaves.
 *
 * Строит иерархию папок по точным путям, оставляя совпадения поиска.
 */
export const tree = (choices: string[], query: string) => {
  const root: Branch = { folders: new Map(), files: [] };
  const filter = query.trim().toLowerCase();
  for (const path of choices) {
    if (!path.toLowerCase().includes(filter)) continue;
    let parent = root;
    for (const name of path.split('/').slice(0, -1)) {
      const child: Branch = parent.folders.get(name) ?? { folders: new Map(), files: [] };
      parent.folders.set(name, child);
      parent = child;
    }
    parent.files.push(path);
  }
  return root;
};

export type Branch = { folders: Map<string, Branch>; files: string[] };

/**
 * Resolves an old marker only when the new export can reproduce its context.
 *
 * Разрешает переход к прежнему кадру только при наличии его контекста в новой версии.
 */
export const frameTarget = (before: Revision, after: Report, note: FrameNote) => {
  const old = before.animations.find(a => a.file === note.file);
  if (!old) return after.files.some(f => f.path === note.file) ? note : undefined;
  const next = after.animations.find(a => a.key === old.key);
  if (!next?.clips || !next.api) return;
  if (note.clip && !next.clips.some(c => c.name === note.clip && c.duration >= note.time)) return;
  if (note.skin && !next.api.names.some(n => n.kind === 'skin' && n.name === note.skin)) return;
  return { ...note, file: next.file };
};
