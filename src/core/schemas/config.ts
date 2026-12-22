import { z } from 'zod';

/**
 * Requires at least one character and preserves whitespace for naming checks.
 *
 * Требует хотя бы один символ и сохраняет пробелы для проверки имён.
 */
const name = z.string().min(1);

/**
 * Identifies a required object by kind and name. Attachments also require the owning skin and
 * slot.
 *
 * Определяет ожидаемый объект по типу и имени. Для вложения дополнительно нужны скин и слот.
 */
const binding = z.union([
  z.strictObject({ kind: z.enum(['slot', 'bone', 'constraint']), name }),
  z.strictObject({ kind: z.literal('attachment'), name, skin: name, slot: name }),
]);

/**
 * Describes one expected callback in scenario time. Only supplied optional fields participate in
 * matching.
 *
 * Описывает ожидаемый вызов в шкале времени сценария. Из необязательных полей сверяются только
 * заданные.
 */
const expectedEvent = z.strictObject({
  name, clip: name.optional(), time: z.number().nonnegative(), track: z.int().nonnegative().default(0),
  int: z.int().optional(), float: z.number().optional(), string: z.string().nullable().optional(),
});

/**
 * Defines simultaneous tracks, sequential clips per track and a playback window of up to 120
 * seconds.
 *
 * Задаёт параллельные треки, очереди клипов на каждом треке и окно воспроизведения до 120 секунд.
 */
const scenario = z.strictObject({
  name, skin: name.optional(), seconds: z.number().positive().max(120),
  mix: z.number().nonnegative().default(0),
  tracks: z.array(z.array(z.strictObject({
    clip: name, loop: z.boolean().default(false), completions: z.int().nonnegative().optional(),
  })).min(1)).min(1),
  events: z.array(expectedEvent).optional(), tolerance: z.number().nonnegative().default(1 / 60),
});

/**
 * Groups one skeleton's atlas override, API expectations, preview exceptions, byte budget and
 * scenarios.
 *
 * Объединяет путь к атласу, ожидаемый API, исключения для предпросмотра, лимит байтов и сценарии
 * одного скелета.
 */
const variant = z.strictObject({
  key: name.optional(), atlas: name.optional(), bindings: z.array(binding).optional(),
  preview: z.array(z.strictObject({ kind: z.enum(['event', 'clip', 'skin']), name })).default([]),
  scenarios: z.array(scenario).default([]), maxBytes: z.int().positive().optional(),
});

/**
 * Validates the delivery description. Variant keys in this dictionary are relative skeleton
 * paths.
 *
 * Проверяет описание поставки. Ключи словаря вариантов — относительные пути к скелетам.
 */
export const configSchema = z.strictObject({
  complete: z.boolean().default(true), runtime: name.optional(), source: name.optional(),
  variants: z.record(name, variant).default({}),
});

/**
 * Validated settings with delivery and variant defaults applied.
 *
 * Проверенные настройки с учётом значений по умолчанию для поставки и вариантов.
 */
export type Config = z.output<typeof configSchema>;

/**
 * Resolved expectations for a single export.
 *
 * Настройки проверки одного экспорта после применения значений по умолчанию.
 */
export type Variant = z.output<typeof variant>;

/**
 * Settings used for skeletons absent from the configuration dictionary.
 *
 * Настройки скелетов, которых нет в словаре конфигурации.
 */
export const defaults = variant.parse({});
