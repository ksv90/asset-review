import { apiChanges, fileChange, type Report } from '../core/compare.ts';
import { digest } from '../core/files.ts';
import { dimensionsSchema, revisionSchema, type Revision } from '../core/schemas/revision.ts';
import { readNotes } from '../core/visual.ts';

/**
 * Rejects ambiguous identities and stale evidence before attaching a report.
 *
 * До подключения отчёта проверяет однозначность ключей и привязку кадров к поставке.
 */
export const readRevision = (input: unknown) => {
  const data = revisionSchema.parse(input);
  const inventory = data.files.map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 }));
  const paths = new Set(inventory.map(f => f.path));
  if (digest(JSON.stringify(inventory)) !== data.snapshot || paths.size !== inventory.length ||
      new Set(data.animations.map(a => a.key)).size !== data.animations.length ||
      new Set(data.animations.map(a => a.file)).size !== data.animations.length ||
      data.animations.some(a => !paths.has(a.file))) throw new Error('Invalid inventory');
  if (data.visual) readNotes(data, data);
  return data;
};

/**
 * Counts each decoded atlas page once. Incomplete data cannot establish a memory delta.
 *
 * Считает каждую страницу атласа один раз. При неполных данных разницу памяти не вычисляем.
 */
export const costs = (data: Revision) => {
  const sizes = new Map<string, { width: number; height: number }>();
  for (const row of data.results) {
    if (row.check !== 'R05') continue;
    try {
      for (const image of dimensionsSchema.parse(JSON.parse(row.detail)).images) sizes.set(image.path, image);
    } catch {
      // Missing atlas or unknown measurement format.
    }
  }
  const pages = new Set(data.animations.flatMap(a => a.pages));
  const known = data.animations.length && data.animations.every(a => a.pages.length) &&
    [...pages].every(path => sizes.has(path));
  const memory = known ? [...pages].reduce((sum, path) => {
    const image = sizes.get(path)!;
    return sum + image.width * image.height * 4;
  }, 0) : undefined;
  return { sizes, memory, bytes: data.files.reduce((n, file) => n + file.bytes, 0) };
};

type Variant = Revision['animations'][number];

/**
 * Uses the same cloud IDs, variant keys and API signatures as the technical review.
 *
 * Сопоставляет облачные ID, ключи вариантов и сигнатуры API так же, как техническая проверка.
 */
export const differences = (before: Revision, after: Report) => {
  const previous = costs(before);
  const current = costs(after);
  const paths = new Map(before.files.map(f => [f.path, f]));
  const remote = new Map(before.files.filter(f => f.remote).map(f => [f.remote!.id, f]));
  const files: { kind: 'Added' | 'Missing' | 'Removed' | 'Moved' | 'Modified' | 'Replaced';
    old?: Revision['files'][number]; next?: Revision['files'][number] }[] = [];
  const changed = new Set<string>();
  const matched = new Set<string>();
  for (const next of after.files) {
    const old = (next.remote && remote.get(next.remote.id)) || paths.get(next.path);
    if (old) matched.add(old.path);
    const kind = fileChange(old, next);
    if (!kind) continue;
    files.push({ kind, old, next });
    changed.add(next.path);
  }
  for (const old of before.files) {
    if (matched.has(old.path)) continue;
    files.push({ kind: after.complete ? 'Removed' : 'Missing', old });
    changed.add(old.path);
  }
  const originals = new Map(before.animations.map(a => [a.key, a]));
  const api: { key: string; name: string; left?: string; right?: string; snapshot?: string }[] = [];
  const pairs: { old?: Variant; next?: Variant }[] = [];
  for (const next of after.animations) {
    const old = originals.get(next.key);
    originals.delete(next.key);
    pairs.push({ old, next });
    if (!old || old.atlas !== next.atlas || old.file !== next.file ||
        [next.atlas, ...next.pages, ...old.pages].some(path => changed.has(path))) changed.add(next.file);
    const key = next.key;
    const prior = old?.api && old.clips ? old : old?.lastReadable;
    if (!old) api.push({ key, name: 'Variant', right: 'present' });
    else if (!prior || !next.api || !next.clips) api.push({ key, name: 'Unverified' });
    else {
      for (const change of apiChanges(prior, next)) {
        api.push({ key, ...change, snapshot: 'snapshot' in prior ? prior.snapshot : undefined });
        changed.add(next.file);
      }
    }
  }
  for (const old of originals.values()) {
    pairs.push({ old });
    api.push({ key: old.key, name: 'Variant', left: 'present' });
  }
  return { previous, current, files, changed, api, pairs };
};
