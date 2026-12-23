import { z } from 'zod';
import { snapshotSchema } from './compare.ts';
import { visualSchema } from './visual.ts';

/**
 * Retains the inventory and evidence needed by the viewer alongside the comparison API.
 *
 * Сохраняет состав поставки и замечания вместе с API для сравнения версий.
 */
export const revisionSchema = snapshotSchema.extend({
  files: z.array(snapshotSchema.shape.files.element.extend({
    bytes: z.int().nonnegative(), sha256: z.string().regex(/^[a-f0-9]{64}$/),
  })),
  animations: z.array(snapshotSchema.shape.animations.element.extend({
    file: z.string(), atlas: z.string(), pages: z.array(z.string()),
  })),
  results: z.array(z.object({ check: z.string(), detail: z.string() })),
  visual: visualSchema.shape.visual.optional(),
});

export type Revision = z.output<typeof revisionSchema>;

/**
 * Older reports keep decoded atlas dimensions in the R05 observation.
 *
 * В прежних отчётах размеры декодированных страниц атласа записаны в результате R05.
 */
export const dimensionsSchema = z.object({
  images: z.array(z.object({ path: z.string(), width: z.int().positive(), height: z.int().positive() })),
});
