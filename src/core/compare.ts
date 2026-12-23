import type { Baseline, Donor, Listing } from './schemas/compare.ts';
import type { FrameNote } from './schemas/visual.ts';
import type { Review } from './review.ts';
import { scoped } from './report.ts';
import { compare } from './files.ts';

/**
 * Common API and clip fields of current and historical variants.
 *
 * Общие поля API и клипов текущего и предыдущего вариантов.
 */
type Observed = Pick<Review['animations'][number], 'api' | 'clips'> | Pick<Baseline['animations'][number], 'api' | 'clips'>;

/**
 * Indexes public objects for comparison. Clip values include duration and event order. Attachment
 * identity includes skin and slot.
 *
 * Индексирует публичные объекты для сравнения. Для клипов учитывает длительность и порядок
 * событий, для вложений — скин и слот.
 */
const signature = (value: Observed) => {
  const entries = new Map<string, string>();
  const publicClips = new Set<string>();
  for (const item of value.api?.names ?? []) {
    entries.set(item.kind + ' ' + item.name, 'present');
    if (item.kind === 'clip') publicClips.add(item.name);
  }
  for (const item of value.api?.bindings ?? []) {
    const key = item.kind === 'attachment' ? JSON.stringify([item.skin, item.slot, item.name]) : item.name;
    entries.set(item.kind + ' ' + key, 'present');
  }
  for (const clip of value.clips ?? []) {
    if (!publicClips.has(clip.name)) continue;
    const events = clip.events.map(event => Object.fromEntries(Object.entries(event).sort(([a], [b]) => compare(a, b))));
    entries.set('clip ' + clip.name, JSON.stringify([clip.duration, events]));
  }
  return entries;
};

/**
 * Compares clip behavior and public names using one representation for reports and the viewer.
 *
 * Сопоставляет поведение клипов и публичные имена одинаково для отчёта и интерфейса.
 */
export const apiChanges = (previous: Observed, current: Observed) => {
  const left = signature(previous);
  const right = signature(current);
  return [...new Set([...left.keys(), ...right.keys()])].sort(compare)
    .filter(name => left.get(name) !== right.get(name))
    .map(name => ({ name, left: left.get(name), right: right.get(name) }));
};

/**
 * Classifies a matched file using cloud identity, path and content.
 *
 * Определяет тип изменения файла по облачному ID, пути и содержимому.
 */
export const fileChange = (old: Baseline['files'][number] | undefined, next: Baseline['files'][number]) =>
  !old ? 'Added' : next.remote && old.remote && next.remote.id !== old.remote.id ? 'Replaced'
    : old.path !== next.path ? 'Moved' : old.sha256 !== next.sha256 ? 'Modified' : undefined;

/**
 * Builds an index and rejects duplicate identities instead of losing a record.
 *
 * Строит индекс и отклоняет повторяющиеся идентификаторы, чтобы сохранить каждую запись.
 */
const unique = <T>(items: T[], key: (item: T) => string) => {
  const map = new Map<string, T>();
  for (const item of items) {
    const id = key(item);
    if (map.has(id)) throw new Error('Duplicate identifier: ' + id);
    map.set(id, item);
  }
  return map;
};

/**
 * Validated, optional comparison inputs. An omitted source leaves its dependent checks open or
 * inapplicable.
 *
 * Проверенные дополнительные данные. При отсутствии источника зависящие от него проверки остаются
 * открытыми или неприменимыми.
 */
export interface Reference {
  /**
   * Prior report reduced to the comparison baseline.
   *
   * Данные предыдущего отчёта для сравнения.
   */
  previous?: Baseline;
  /**
   * Saved cloud metadata for the current delivery.
   *
   * Сохранённые облачные метаданные текущей поставки.
   */
  listing?: Listing;
  /**
   * Literal listing path prefix removed before matching local paths.
   *
   * Префикс пути, который отрезается от облачных путей перед сравнением с локальными.
   */
  prefix?: string;
  /**
   * Recorded decisions and use sites for original game assets.
   *
   * Решения и места использования ассетов исходной игры.
   */
  donor?: Donor;
}

/**
 * Adds D01–D07 observations to a local review. Matches files by remote ID when possible and
 * animations by stable key. Carries the prior readable API through failed reads of the same
 * variant.
 *
 * Добавляет наблюдения D01–D07 к локальной проверке. По возможности сопоставляет файлы по
 * облачному ID, а анимации по постоянному ключу. При ошибке чтения того же варианта сохраняет
 * прежний доступный API.
 *
 * @throws On ambiguous reference identifiers. При неоднозначных идентификаторах в исходных
 * данных.
 */
export const compareDelivery = (review: Review, reference: Reference = {}) => {
  const { previous, listing, prefix = '', donor } = reference;
  const results = [...review.results];
  const summary = scoped(results, '.');
  const cloud = unique(listing?.files.filter(f => f.path.startsWith(prefix)) ?? [], f => f.path.slice(prefix.length));
  const before = unique(previous?.files ?? [], f => f.path);
  const withId = unique([...before.values()].filter(f => f.remote), f => f.remote!.id);
  const changed = new Set<string>();
  const matched = new Set<string>();
  const files = review.files.map(file => {
    const meta = cloud.get(file.path);
    const note = scoped(results, file.path);
    const old = meta ? withId.get(meta.id) ?? before.get(file.path) : before.get(file.path);
    if (old) matched.add(old.path);
    if (meta?.sha256) {
      const same = meta.sha256.toLowerCase() === file.sha256;
      note('D01', same ? 'pass' : 'mismatch', same ? 'Matches listing checksum' : 'Refresh local copy: checksum differs');
    } else if (meta?.revision && old?.remote?.id === meta.id && old.remote.revision === meta.revision &&
      old.remote.sha256 === old.sha256 && old.sha256 === file.sha256) {
      note('D01', 'pass', 'Verified cached revision');
    } else if (listing) note('D01', 'unverified', 'Refresh or verify local copy: no matching checksum or trusted revision');
    if (previous) {
      const change = fileChange(old, { ...file, remote: meta });
      if (change) {
        changed.add(file.path);
        const kind = change === 'Moved' ? 'Moved from ' + old!.path : change;
        note('D02', 'pass', kind + (old && old.sha256 !== file.sha256 ? ' (content changed)' : ''));
      }
    }
    return { ...file, remote: meta };
  });
  unique(files.filter(f => f.remote), f => f.remote!.id);
  if (!listing) summary('D01', 'unverified', 'No cloud listing');
  for (const path of cloud.keys()) {
    if (!files.some(f => f.path === path)) scoped(results, path)('D01', 'unverified', 'Listed file absent locally');
  }
  for (const path of before.keys()) {
    if (!matched.has(path)) scoped(results, path)('D02', review.complete ? 'mismatch' : 'unverified', 'Absent from this delivery');
  }
  if (!previous) summary('D02', 'not_applicable', 'First delivery');
  else if (!results.some(r => r.check === 'D02')) summary('D02', 'pass', 'Same files');

  const originals = unique(previous?.animations ?? [], a => a.key);
  const animations = review.animations.map(animation => {
    const old = originals.get(animation.key);
    originals.delete(animation.key);
    const note = scoped(results, animation.file);
    const prior = old?.api && old.clips ? { api: old.api, clips: old.clips, snapshot: previous!.snapshot } : old?.lastReadable;
    const ready = animation.api && animation.clips;
    if (!old) {
      note('D04', 'not_applicable', previous ? 'New variant' : 'First delivery');
      note('D03', 'not_applicable', 'No previous variant');
    } else if (!ready || !prior) {
      note('D04', 'unverified', 'Missing readable variant');
      note('D03', 'unverified', 'API comparison skipped');
    } else {
      note('D04', 'pass', 'Compared with ' + prior.snapshot);
      const differences = apiChanges(prior, animation);
      for (const { name, left, right } of differences) {
        note('D03', left === undefined ? 'pass' : 'mismatch', name + ': ' + (left ?? 'absent') + ' → ' + (right ?? 'absent'));
      }
      if (!differences.length) note('D03', 'pass', 'Unchanged API');
    }
    const modified = [animation.file, animation.atlas, ...animation.pages].filter(path => changed.has(path));
    if (!previous) note('D05', 'not_applicable', 'First delivery');
    else if (modified.length) note('D05', 'unverified', 'Repeat visual review: ' + modified.join(', '));
    else note('D05', 'pass', 'No changed dependencies');
    return { ...animation, lastReadable: ready ? undefined : prior };
  });
  for (const key of originals.keys()) {
    scoped(results, key)('D04', review.complete ? 'mismatch' : 'unverified', 'Missing variant');
  }

  if (!donor) {
    for (const id of ['D06', 'D07']) summary(id, 'unverified', 'No donor map supplied');
  } else {
    unique(donor.assets, asset => asset.key);
    for (const item of donor.assets) {
      const note = scoped(results, item.key);
      const decision = item.status === 'reused' || item.status === 'removed';
      if (decision) note('D06', item.evidence ? 'pass' : 'unverified', item.evidence ?? 'Missing decision evidence');
      else {
        const missing = item.targets.filter(key => !animations.some(a => a.key === key));
        if (!item.targets.length) note('D06', 'unverified', 'No replacement mapped');
        else if (missing.length) note('D06', review.complete ? 'mismatch' : 'unverified', 'Missing ' + missing.join(', '));
        else note('D06', 'pass', 'Replacement mapped');
      }
      const open = item.uses.filter(u => !u.verified);
      if (!item.uses.length || (!decision && item.status !== 'replaced')) note('D07', 'unverified', 'Usage verification pending');
      else if (open.length) note('D07', 'mismatch', 'Open uses: ' + open.map(u => u.path).join(', '));
      else note('D07', 'pass', 'All listed uses confirmed in map');
    }
  }
  return { ...review, files, animations, results, listedAt: listing?.listed_at, previous: previous?.snapshot, donor };
};

/**
 * Complete review data for rendering, serialization and the next comparison.
 *
 * Полный результат для вывода, сериализации и следующего сравнения.
 */
export type Report = ReturnType<typeof compareDelivery> & { visual?: FrameNote[] };
