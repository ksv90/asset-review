import { z } from 'zod';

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
export type Baseline = z.output<typeof snapshotSchema>;

/**
 * Cloud listing after schema validation.
 *
 * Список файлов облака после проверки схемы.
 */
export type Listing = z.output<typeof listingSchema>;

/**
 * Validated reskin inventory with usage evidence.
 *
 * Проверенная карта рескина с данными о местах использования.
 */
export type Donor = z.output<typeof reskinSchema>;
