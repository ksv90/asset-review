import { z } from 'zod';

/**
 * Minimal named object used in static inspection.
 *
 * Минимальное описание именованного объекта для статической проверки.
 */
const named = z.object({ name: z.string() });

/**
 * Selects image lookup fields and limits sequence expansion before region checks.
 *
 * Извлекает параметры поиска изображения и ограничивает разворачивание последовательностей до
 * проверки регионов.
 */
const attachment = z.object({
  type: z.string().default('region'), name: z.string().optional(), path: z.string().optional(),
  sequence: z.object({
    count: z.int().positive().max(100000), start: z.int().default(1), digits: z.int().min(0).max(32).default(0),
  }).nullish(),
});

/**
 * Treats an omitted optional object list as empty.
 *
 * Подставляет пустой список вместо отсутствующего необязательного поля.
 */
const objects = z.array(named).default([]);

/**
 * Validates the subset shared by JSON exports and projected binary data. The runtime reads the
 * complete skeleton separately.
 *
 * Проверяет общую часть JSON и проекции бинарных данных. Полный скелет отдельно обрабатывает
 * среда воспроизведения.
 */
export const skeletonSchema = z.object({
  skeleton: z.object({ spine: z.string() }), bones: z.array(named).min(1), slots: objects,
  ik: objects, transform: objects, path: objects, physics: objects,
  skins: z.array(named.extend({
    attachments: z.record(z.string(), z.record(z.string(), attachment)).default({}),
  })).default([]),
  events: z.record(z.string(), z.unknown()).default({}),
  animations: z.record(z.string(), z.unknown()).default({}),
});
