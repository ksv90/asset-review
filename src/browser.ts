import { fromMemory, runReview, type FileEntry, type ReviewOptions } from './core/index.ts';

export { documents, format, type Report, type ReviewOptions } from './core/index.ts';

export const reviewBlobs = async (files: Iterable<readonly [string, Blob]>, options?: ReviewOptions) => {
  const entries: FileEntry[] = [];
  for (const [path, blob] of files) entries.push([path, new Uint8Array(await blob.arrayBuffer())]);
  return runReview(fromMemory(entries), options);
};
