import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

/**
 * Stable file metadata used when hashing the delivery inventory.
 *
 * Метаданные файла, по которым рассчитывается хеш состава поставки.
 */
export interface FileInfo {
  /**
   * Case-sensitive path relative to the delivery root.
   *
   * Путь от корня поставки с учётом регистра.
   */
  path: string;
  /**
   * Original file length in bytes.
   *
   * Длина исходного файла в байтах.
   */
  bytes: number;
  /**
   * Lowercase hexadecimal digest of the complete file.
   *
   * SHA-256 всего файла в шестнадцатеричной записи нижнего регистра.
   */
  sha256: string;
}

/**
 * The core reads files by their exact inventory keys. Keep iteration order stable for
 * reproducible snapshots.
 *
 * Ядро запрашивает файлы по точным ключам индекса. Для воспроизводимости снимков сохраняйте
 * порядок обхода.
 */
export interface Delivery {
  /**
   * Indexed metadata in snapshot order.
   *
   * Индекс метаданных в порядке формирования снимка.
   */
  files: ReadonlyMap<string, FileInfo>;
  /**
   * Loads the original bytes for a known path.
   *
   * Возвращает исходные байты по известному пути.
   */
  read: (path: string) => Uint8Array;
}

/**
 * One in-memory file paired with its relative path.
 *
 * Относительный путь и содержимое одного файла в памяти.
 */
export type FileEntry = readonly [path: string, data: Uint8Array];

/**
 * Orders strings by JavaScript code units independently of the host locale.
 *
 * Сравнивает строки по кодовым единицам JavaScript независимо от локали.
 */
export const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

/**
 * Computes SHA-256 over raw bytes or the UTF-8 encoding of text.
 *
 * Вычисляет SHA-256 по исходным байтам или тексту в кодировке UTF-8.
 */
export const digest = (data: Uint8Array | string) => {
  return bytesToHex(sha256(typeof data === 'string' ? new TextEncoder().encode(data) : data));
};

/**
 * Matches directory traversal order for siblings such as a/icon.png and a.json.
 *
 * Воспроизводит порядок обхода папок для соседних путей наподобие a/icon.png и a.json.
 */
const bySegment = (a: string, b: string) => {
  const left = a.split('/');
  const right = b.split('/');
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const order = compare(left[i], right[i]);
    if (order) return order;
  }
  return left.length - right.length;
};

/**
 * Sorts and validates relative paths, skips Git metadata and .DS_Store, and hashes each indexed
 * file. The loader can be called again during inspection.
 *
 * Сортирует и проверяет относительные пути, пропускает метаданные Git и .DS_Store, вычисляет хеш
 * каждого файла. При анализе загрузчик может вызываться повторно.
 */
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
  /**
   * Checks membership and compares fresh bytes with the inventory digest before returning them.
   *
   * Проверяет наличие пути в индексе и сверяет повторно прочитанные байты с исходным хешем.
   */
  const read = (path: string) => {
    const info = files.get(path);
    if (!info) throw new Error('Not in delivery: ' + path);
    const bytes = load(path);
    if (digest(bytes) !== info.sha256) throw new Error('File changed during review: ' + path);
    return bytes;
  };
  return { files, read };
};

/**
 * Indexes path and byte pairs without copying their buffers. Keep the supplied bytes unchanged
 * until the review finishes.
 *
 * Индексирует пары из пути и байтов без копирования буферов. Сохраняйте байты неизменными до
 * завершения проверки.
 *
 * @throws On duplicate or unsafe paths. При повторе пути или недопустимом пути.
 */
export const fromMemory = (entries: Iterable<FileEntry>): Delivery => {
  const data = new Map<string, Uint8Array>();
  for (const [path, bytes] of entries) {
    if (data.has(path)) throw new Error('Duplicate delivery path: ' + path);
    data.set(path, bytes);
  }
  return delivery(data.keys(), path => data.get(path)!);
};
