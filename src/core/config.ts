import { z } from 'zod';

const name = z.string().min(1);
const binding = z.union([
  z.strictObject({ kind: z.enum(['slot', 'bone', 'constraint']), name }),
  z.strictObject({ kind: z.literal('attachment'), name, skin: name, slot: name }),
]);
const expectedEvent = z.strictObject({
  name, clip: name.optional(), time: z.number().nonnegative(), track: z.int().nonnegative().default(0),
  int: z.int().optional(), float: z.number().optional(), string: z.string().nullable().optional(),
});
const scenario = z.strictObject({
  name, skin: name.optional(), seconds: z.number().positive().max(120),
  mix: z.number().nonnegative().default(0),
  tracks: z.array(z.array(z.strictObject({
    clip: name, loop: z.boolean().default(false), completions: z.int().nonnegative().optional(),
  })).min(1)).min(1),
  events: z.array(expectedEvent).optional(), tolerance: z.number().nonnegative().default(1 / 60),
});
const variant = z.strictObject({
  key: name.optional(), atlas: name.optional(), bindings: z.array(binding).optional(),
  preview: z.array(z.strictObject({ kind: z.enum(['event', 'clip', 'skin']), name })).default([]),
  scenarios: z.array(scenario).default([]), maxBytes: z.int().positive().optional(),
});
export const configSchema = z.strictObject({
  complete: z.boolean().default(true), runtime: name.optional(), source: name.optional(),
  variants: z.record(name, variant).default({}),
});
export type Config = z.output<typeof configSchema>;
export type Variant = z.output<typeof variant>;
export const defaults = variant.parse({});
