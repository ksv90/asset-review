import { z } from 'zod';

/**
 * One captured frame. Coordinates are in logical pixels, independent of display density.
 *
 * Один отмеченный кадр. Координаты в логических пикселях не зависят от плотности экрана.
 */
export const frameSchema = z.strictObject({
  id: z.string().regex(/^V-[a-z0-9-]{1,64}$/),
  file: z.string().min(1),
  clip: z.string().optional(),
  skin: z.string().optional(),
  time: z.number().nonnegative(),
  fps: z.number().positive(),
  camera: z.strictObject({
    width: z.number().positive(), height: z.number().positive(),
    x: z.number(), y: z.number(), scale: z.number().positive(),
    color: z.string().regex(/^#[\da-f]{6}$/i), checker: z.boolean(),
  }),
  image: z.string().regex(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/),
  decision: z.enum(['question', 'mismatch', 'pass', 'unverified', 'not_applicable']),
  note: z.string().trim().min(1).max(2000),
});

/**
 * Imports only visual evidence from a report. Technical results are always recomputed locally.
 *
 * Из отчёта берём только визуальные замечания. Технические результаты считаем заново локально.
 */
export const visualSchema = z.object({
  snapshot: z.string().min(1),
  visual: z.array(frameSchema).refine(notes => new Set(notes.map(n => n.id)).size === notes.length),
});

export type FrameNote = z.output<typeof frameSchema>;
