import { z } from 'zod';
import { listingSchema, reskinSchema, snapshotSchema } from './compare.ts';
import { configSchema } from './config.ts';

/**
 * Rejects unknown top-level options and validates each supplied reference before analysis.
 *
 * Отклоняет неизвестные параметры верхнего уровня и проверяет переданные данные до анализа.
 */
export const optionsSchema = z.strictObject({
  config: configSchema.optional(),
  previous: snapshotSchema.optional(),
  listing: listingSchema.optional(),
  prefix: z.string().optional(),
  donor: reskinSchema.optional(),
});

/**
 * Parsed JSON inputs accepted before schema defaults are applied. Omit sources that are
 * unavailable.
 *
 * Входные данные после разбора JSON до применения значений по умолчанию. Недоступные источники
 * можно пропустить.
 */
export type ReviewOptions = z.input<typeof optionsSchema>;
