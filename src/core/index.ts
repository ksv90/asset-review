import { z } from 'zod';
import { compareDelivery, listingSchema, reskinSchema, snapshotSchema, type Report } from './compare.ts';
import { configSchema } from './config.ts';
import type { Delivery } from './files.ts';
import { review } from './review.ts';

export { fromMemory, type FileEntry, type Delivery } from './files.ts';
export { documents, format } from './format.ts';
export type { Report } from './compare.ts';
export type { Result, Status } from './report.ts';

/**
 * Rejects unknown top-level options and validates each supplied reference before analysis.
 *
 * Отклоняет неизвестные параметры верхнего уровня и проверяет переданные данные до анализа.
 */
const optionsSchema = z.strictObject({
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

/**
 * Validates settings, checks a delivery and compares it with the available references. Inspect
 * report.results for failures and checks still awaiting evidence.
 *
 * Проверяет параметры и поставку, затем сопоставляет её с доступными эталонами. В report.results
 * перечислены расхождения и проверки, для которых не хватает данных.
 *
 * @param input - Indexed files and a synchronous reader. Индекс файлов и синхронное чтение.
 * @param options - Config and comparison inputs. Настройки и данные для сравнения.
 * @returns A report ready for documents(). Отчёт для передачи в documents().
 * @throws On invalid options or duplicate keys. При неверных параметрах или повторяющихся ключах.
 */
export const runReview = (input: Delivery, options: ReviewOptions = {}): Report => {
  const { config, ...reference } = optionsSchema.parse(options);
  if (reference.prefix && !reference.listing) throw new Error('A prefix requires a cloud listing');
  return compareDelivery(review(input, config), reference);
};
