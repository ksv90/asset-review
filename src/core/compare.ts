import { z } from 'zod';
import type { Review } from './review.ts';
import { scoped } from './report.ts';
import { compare } from './files.ts';

/**
 * Requires a nonempty identifier without changing its spelling.
 *
 * Требует непустой идентификатор и сохраняет исходное написание.
 */
const name = z.string().min(1);

/**
 * Selects the remote file identity and available evidence of freshness.
 *
 * Извлекает идентификатор облачного файла и доступные признаки актуальности.
 */
const remote = z.object({
  path: name, id: name, modified_time: name.optional(), revision: name.optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
});

/**
 * Reads a saved listing, retaining metadata needed for offline comparison.
 *
 * Читает сохранённый список и оставляет метаданные для локального сравнения.
 */
export const listingSchema = z.object({
  listed_at: name.optional(), files: z.array(remote),
});

/**
 * Validates donor decisions, target variant keys and verification of recorded uses.
 *
 * Проверяет решения по ассетам донора, ключи целевых вариантов и результаты проверки мест
 * использования.
 */
export const reskinSchema = z.object({
  game: name, revision: name,
  assets: z.array(z.object({
    key: name, targets: z.array(name).default([]), evidence: name.optional(),
    status: z.enum(['pending', 'blocked', 'ready', 'replaced', 'reused', 'removed']),
    uses: z.array(z.object({ path: name, verified: z.boolean() })).default([]),
  })),
});

/**
 * Keeps object-specific fields such as skin and slot when reading an earlier API.
 *
 * При чтении прежнего API сохраняет дополнительные поля объекта, включая скин и слот.
 */
const member = z.object({ name: z.string(), kind: z.string() }).passthrough();

/**
 * Selects the export version and public members of an earlier variant.
 *
 * Извлекает версию экспорта и публичные объекты предыдущего варианта.
 */
const api = z.object({
  version: name, bindings: z.array(member), names: z.array(member),
});

/**
 * Preserves clip durations and ordered event data for behavioral comparison.
 *
 * Сохраняет длительности клипов и порядок событий для сравнения поведения.
 */
const clips = z.array(z.object({
  name, duration: z.number(), events: z.array(z.object({ name, time: z.number() }).passthrough()),
}));

/**
 * Pairs the last readable API and clip set with the snapshot that supplied them.
 *
 * Связывает последние доступные API и клипы с идентификатором их снимка.
 */
const previousApi = z.object({ snapshot: name, api, clips });

/**
 * Extracts comparison inputs from a previous report, ignoring unrelated diagnostics.
 *
 * Извлекает из предыдущего отчёта данные для сравнения, пропуская прочую диагностику.
 */
export const snapshotSchema = z.object({
  snapshot: name, complete: z.boolean(),
  files: z.array(z.object({ path: name, sha256: name, remote: remote.optional() })),
  animations: z.array(z.object({
    key: name, api: api.optional(), clips: clips.optional(), lastReadable: previousApi.optional(),
  })),
});

/**
 * Validated subset of the previous report.
 *
 * Проверенная часть предыдущего отчёта для сравнения.
 */
type Baseline = z.output<typeof snapshotSchema>;

/**
 * Cloud listing after schema validation.
 *
 * Список файлов облака после проверки схемы.
 */
type Listing = z.output<typeof listingSchema>;

/**
 * Validated reskin inventory with usage evidence.
 *
 * Проверенная карта рескина с данными о местах использования.
 */
type Donor = z.output<typeof reskinSchema>;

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
    if (publicClips.has(clip.name)) entries.set('clip ' + clip.name, JSON.stringify([clip.duration, clip.events]));
  }
  return entries;
};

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
      const replaced = meta && old?.remote && old.remote.id !== meta.id;
      if (!old || replaced || old.sha256 !== file.sha256 || old.path !== file.path) {
        changed.add(file.path);
        const kind = !old ? 'Added' : replaced ? 'Replaced' : old.path !== file.path ? 'Moved from ' + old.path : 'Modified';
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
      const left = signature(prior);
      const right = signature(animation);
      let differences = 0;
      for (const key of [...new Set([...left.keys(), ...right.keys()])].sort(compare)) {
        if (left.get(key) === right.get(key)) continue;
        differences++;
        const status = !left.has(key) ? 'pass' : 'mismatch';
        note('D03', status, key + ': ' + (left.get(key) ?? 'absent') + ' → ' + (right.get(key) ?? 'absent'));
      }
      if (!differences) note('D03', 'pass', 'Unchanged API');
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
export type Report = ReturnType<typeof compareDelivery>;
