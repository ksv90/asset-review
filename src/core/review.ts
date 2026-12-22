import { configSchema, defaults, type Config } from './schemas/config.ts';
import { type Delivery, digest } from './files.ts';
import { message, scoped, type Result } from './report.ts';
import { inspectAtlas, type Atlas } from './spine/atlas.ts';
import { playback, runtime, type Clips } from './spine/playback.ts';
import { binaryVersion, inspectable, readBinary } from './spine/binary.ts';
import { inspectSkeleton } from './spine/skeleton.ts';
import { reviewPublicApi } from './spine/public-api.ts';

/**
 * Measurements and inspection data for one skeleton. A failed load can still leave useful static
 * API information.
 *
 * Измерения и результаты проверки скелета. При ошибке загрузки могут сохраниться сведения о
 * статическом API.
 */
export interface Animation {
  /**
   * Stable comparison key or skeleton path when no key was provided.
   *
   * Постоянный ключ сравнения или путь к скелету, если ключ не задан.
   */
  key: string;
  /**
   * Relative JSON or binary skeleton path.
   *
   * Относительный путь к JSON или бинарному скелету.
   */
  file: string;
  /**
   * Expected atlas path, even if the file is missing.
   *
   * Ожидаемый путь к атласу, в том числе при отсутствии файла.
   */
  atlas: string;
  /**
   * Texture paths resolved relative to the atlas location.
   *
   * Пути текстур, вычисленные относительно папки атласа.
   */
  pages: string[];
  /**
   * Total bytes of distinct available files in this export.
   *
   * Суммарный размер доступных файлов экспорта без повторного учёта одного пути.
   */
  bytes: number;
  /**
   * Static data from a readable skeleton.
   *
   * Статические данные прочитанного скелета.
   */
  api?: ReturnType<typeof inspectSkeleton>;
  /**
   * Clip metadata after runtime loading. An empty array denotes a loaded skeleton without clips.
   *
   * Данные клипов после загрузки в среде воспроизведения. Пустой массив означает, что скелет
   * загружен и клипов нет.
   */
  clips?: Clips;
}

/**
 * Inspects atlas pages before skeletons, then samples playable exports. Records asset failures
 * locally so independent exports can continue. Duplicate variant keys abort the review.
 *
 * Проверяет страницы атласов до скелетов, затем воспроизводит доступные экспорты. Ошибки ассета
 * записывает отдельно, сохраняя возможность проверки других экспортов. Повтор ключа варианта
 * прерывает проверку.
 */
export const review = (input: Delivery, config: Config = configSchema.parse({})) => {
  const files = [...input.files.values()];
  const snapshot = digest(JSON.stringify(files));
  const paths = [...input.files.keys()];
  const results: Result[] = [];
  const animations: Animation[] = [];
  const folders = new Set<string>();
  const atlases = new Map<string, Atlas>();
  for (const file of paths) {
    const parts = file.split('/');
    const names = [{ kind: 'file' as const, name: parts.pop()! }];
    for (let i = 0; i < parts.length; i++) folders.add(parts.slice(0, i + 1).join('/'));
    if (reviewPublicApi({ names, bindings: [], declared: [] }).length) scoped(results, file)('S08', 'mismatch', file);
    if (!/\.atlas$/i.test(file)) continue;
    try {
      atlases.set(file, inspectAtlas(input, file, results));
    } catch (error) {
      scoped(results, file)('S03', 'mismatch', message(error));
    }
  }
  for (const file of folders) {
    const names = [{ kind: 'folder' as const, name: file.slice(file.lastIndexOf('/') + 1) }];
    if (reviewPublicApi({ names, bindings: [], declared: [] }).length) scoped(results, file)('S08', 'mismatch', file);
  }

  const skeletons = paths.filter(p => /\.(json|skel)$/i.test(p));
  const summary = scoped(results, '.');
  if (!skeletons.length) summary('S01', 'mismatch', 'No skeleton exports found');
  const expected = Object.keys(config.variants);
  if (!expected.length) summary('S01', 'unverified', 'No expected inventory provided');
  for (const file of expected) {
    const found = skeletons.includes(file);
    scoped(results, file)('S01', found ? 'pass' : config.complete ? 'mismatch' : 'unverified',
      found ? 'Export present' : 'Expected export missing');
  }
  const referenced = new Set<string>();
  const keys = new Set<string>();
  for (const file of skeletons) {
    const note = scoped(results, file);
    const variant = config.variants[file] ?? defaults;
    const key = variant.key ?? file;
    if (keys.has(key)) throw new Error('Duplicate variant key: ' + key);
    keys.add(key);
    const path = variant.atlas ?? file.replace(/\.[^.]+$/, '.atlas');
    referenced.add(path);
    const atlas = atlases.get(path);
    if (!input.files.has(path)) note('S01', config.complete ? 'mismatch' : 'unverified', 'Expected atlas ' + path);
    const pages = atlas?.paths ?? [];
    const bytes = [...new Set([file, path, ...pages])].reduce((n, p) => n + (input.files.get(p)?.bytes ?? 0), 0);
    const entry: Animation = { key, file, atlas: path, pages, bytes };
    animations.push(entry);
    const ready = atlas && atlas.images.length === pages.length;
    const limit = variant.maxBytes;
    const budget = limit && bytes > limit ? 'mismatch' : ready && limit ? 'pass' : 'unverified';
    note('R05', budget, JSON.stringify({ bytes, limit, images: atlas?.images }));
    note('R04', 'unverified', 'Visual review required for layout and dynamic values');
    let raw: object | undefined;
    if (/\.skel$/i.test(file)) {
      const bytes = Uint8Array.from(input.read(file));
      const version = binaryVersion(bytes);
      if (!version || !/^4\.2\./.test(version)) note('S07', 'unverified', 'Unsupported binary header: ' + (version ?? 'unknown'));
      else if (!atlas) note('S07', 'unverified', 'Binary decoding requires the atlas');
      else {
        try {
          const data = readBinary(bytes, atlas.atlas);
          entry.api = inspectSkeleton(inspectable(data), file, variant, atlas, results);
          raw = data;
          note('S07', 'pass', version);
        } catch (error) {
          const detail = message(error);
          if (detail.includes('Region not found in atlas')) {
            note(detail.includes('sequence:') ? 'S06' : 'S05', 'mismatch', detail);
            note('S07', 'unverified', 'Binary decoding stopped at missing region');
          } else note('S07', 'mismatch', detail);
        }
      }
    } else {
      try {
        raw = JSON.parse(new TextDecoder().decode(input.read(file)).replace(/^\uFEFF/, ''));
        const version = (raw as { skeleton?: { spine?: string } })?.skeleton?.spine;
        if (version && !/^4\.2\./.test(version)) note('S07', 'unverified', 'Unsupported Spine ' + version);
        else {
          entry.api = inspectSkeleton(raw, file, variant, atlas, results);
          note('S07', 'pass', entry.api.version);
        }
      } catch (error) {
        note('S07', 'mismatch', message(error));
      }
    }
    if (!entry.api) {
      for (const id of ['S05', 'S06', 'S08', 'S09', 'S10']) note(id, 'unverified', 'Skeleton unavailable');
    }
    if (!raw || !entry.api || !atlas || !ready || (config.runtime && config.runtime !== runtime)) {
      note('R01', 'unverified', config.runtime && config.runtime !== runtime ?
        'Expected runtime ' + config.runtime + ', installed ' + runtime : 'Missing usable skeleton, atlas or PNG');
    } else {
      try {
        entry.clips = playback(raw, atlas.atlas, variant, file, results);
      } catch (error) {
        note('R01', 'mismatch', message(error));
      }
    }
    if (!entry.clips) {
      note('R02', 'unverified', 'Load unavailable');
      note('R03', 'unverified', 'Load unavailable');
    }
  }
  for (const path of atlases.keys()) {
    if (!referenced.has(path)) scoped(results, path)('S01', 'unverified', 'Unpaired atlas');
  }
  return { snapshot, runtime, source: config.source, complete: config.complete, files, animations, results };
};

/**
 * Local inspection data before cloud, donor and previous delivery comparisons.
 *
 * Результаты локальной проверки до сверки с облаком, донором и предыдущей поставкой.
 */
export type Review = ReturnType<typeof review>;
