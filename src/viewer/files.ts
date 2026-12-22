import { resolvePage } from '../core/spine/page-path.ts';

/**
 * Indexes local files without normalizing case or silently overwriting duplicates.
 *
 * Индексирует локальные файлы с сохранением регистра и проверкой дубликатов.
 */
export const indexFiles = (entries: Iterable<readonly [string, File]>) => {
  const files = new Map<string, File>();
  for (const [path, file] of entries) {
    if (path.split('/').includes('.git') || path.split('/').at(-1) === '.DS_Store') continue;
    if (files.has(path)) throw new Error('Duplicate path: ' + path);
    files.set(path, file);
  }
  const paths = [...files.keys()].sort();
  const skeletons = paths.filter(path => /\.(json|skel)$/i.test(path));
  const choices = skeletons.length ? skeletons : paths.filter(path => /\.png$/i.test(path));
  if (!choices.length) throw new Error('Select a Spine JSON or SKEL export, or a PNG image.');
  return { files, choices };
};

/**
 * Requires the exact local file and points out spelling differences.
 *
 * Ищет файл по точному пути и показывает расхождения в регистре.
 */
export const requiredFile = (files: Map<string, File>, path: string) => {
  const file = files.get(path);
  if (!file) {
    const similar = [...files.keys()].find(key => key.toLowerCase() === path.toLowerCase());
    throw new Error('Missing ' + path + (similar ? '. Found ' + similar + ' instead.' : ''));
  }
  return file;
};

/**
 * Resolves atlas pages only within the selected files.
 *
 * Разрешает пути страниц атласа только среди выбранных файлов.
 */
export const pageFile = (files: Map<string, File>, atlas: string, name: string) => {
  return requiredFile(files, resolvePage(atlas, name));
};

/**
 * Reads every batch returned by a dropped directory, including nested folders.
 *
 * Читает все порции записей перетянутого каталога, включая вложенные папки.
 */
const collect = async (entry: FileSystemEntry, result: [string, File][]) => {
  if (entry.isFile) {
    const file = await new Promise<File>((ok, fail) => (entry as FileSystemFileEntry).file(ok, fail));
    result.push([entry.fullPath.slice(1), file]);
    return;
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  while (true) {
    const batch = await new Promise<FileSystemEntry[]>((ok, fail) => reader.readEntries(ok, fail));
    if (!batch.length) break;
    for (const child of batch) await collect(child, result);
  }
};

/**
 * Captures drop handles before the browser clears the drag data store.
 *
 * Получает ссылки на файлы до очистки данных перетаскивания браузером.
 */
export const dropped = async (data: DataTransfer) => {
  const entries = Array.from(data.items, item => item.webkitGetAsEntry?.()).filter(entry => !!entry);
  if (!entries.length) return Array.from(data.files, file => [file.name, file] as const);
  const result: [string, File][] = [];
  for (const entry of entries) await collect(entry, result);
  return result;
};
