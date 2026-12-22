import { fromMemory, runReview, type FileEntry, type ReviewOptions } from './core/index.ts';

export { documents, format, type Report, type ReviewOptions } from './core/index.ts';

/**
 * Reads relative path and Blob pairs into memory, then runs the shared review synchronously. Use
 * a worker to keep decoding off the UI thread. A rejected read aborts the batch.
 *
 * Читает пары из относительного пути и Blob в память и синхронно запускает общую проверку. Для
 * декодирования вне потока интерфейса используйте Web Worker. Ошибка чтения прерывает обработку
 * поставки.
 *
 * @param files - Include the folder hierarchy. Сохраняйте структуру папок.
 * @param options - Parsed inputs. Уже разобранные входные данные.
 * @returns The complete report. Полный отчёт.
 */
export const reviewBlobs = async (files: Iterable<readonly [string, Blob]>, options?: ReviewOptions) => {
  const entries: FileEntry[] = [];
  for (const [path, blob] of files) entries.push([path, new Uint8Array(await blob.arrayBuffer())]);
  return runReview(fromMemory(entries), options);
};
