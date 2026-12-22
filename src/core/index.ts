import { z } from 'zod';
import { compareDelivery, listingSchema, reskinSchema, snapshotSchema, type Report } from './compare.ts';
import { configSchema } from './config.ts';
import type { Delivery } from './files.ts';
import { review } from './review.ts';

export { fromMemory, type FileEntry, type Delivery } from './files.ts';
export { documents, format } from './format.ts';
export type { Report } from './compare.ts';
export type { Result, Status } from './report.ts';

const optionsSchema = z.strictObject({
  config: configSchema.optional(),
  previous: snapshotSchema.optional(),
  listing: listingSchema.optional(),
  prefix: z.string().optional(),
  donor: reskinSchema.optional(),
});

export type ReviewOptions = z.input<typeof optionsSchema>;

export const runReview = (input: Delivery, options: ReviewOptions = {}): Report => {
  const { config, ...reference } = optionsSchema.parse(options);
  if (reference.prefix && !reference.listing) throw new Error('A prefix requires a cloud listing');
  return compareDelivery(review(input, config), reference);
};
