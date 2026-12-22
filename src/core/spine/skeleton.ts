import { z } from 'zod';
import type { Variant } from '../config.ts';
import { scoped, type Result } from '../report.ts';
import { reviewPublicApi, type Binding, type SpineApi } from './public-api.ts';
import type { Atlas } from './atlas.ts';

const named = z.object({ name: z.string() });
const attachment = z.object({
  type: z.string().default('region'), name: z.string().optional(), path: z.string().optional(),
  sequence: z.object({
    count: z.int().positive().max(100000), start: z.int().default(1), digits: z.int().min(0).max(32).default(0),
  }).nullish(),
});
const objects = z.array(named).default([]);
const schema = z.object({
  skeleton: z.object({ spine: z.string() }), bones: z.array(named).min(1), slots: objects,
  ik: objects, transform: objects, path: objects, physics: objects,
  skins: z.array(named.extend({
    attachments: z.record(z.string(), z.record(z.string(), attachment)).default({}),
  })).default([]),
  events: z.record(z.string(), z.unknown()).default({}),
  animations: z.record(z.string(), z.unknown()).default({}),
});

export const inspectSkeleton = (raw: unknown, file: string, variant: Variant, atlas: Atlas | undefined, results: Result[]) => {
  const data = schema.parse(raw);
  const note = scoped(results, file);
  const regions = new Set(atlas?.atlas.regions.map(region => region.name));
  const names: SpineApi['names'][number][] = [];
  const bindings: Binding[] = [];
  const counters = { S05: 0, S06: 0 };
  const collect = (kind: 'clip' | 'event' | 'skin', name: string) => {
    const previewOnly = variant.preview.some(item => item.kind === kind && item.name === name);
    names.push({ kind, name, previewOnly });
  };
  for (const clip of Object.keys(data.animations)) collect('clip', clip);
  for (const event of Object.keys(data.events)) collect('event', event);
  for (const { name } of data.bones) bindings.push({ kind: 'bone', name });
  for (const { name } of data.slots) bindings.push({ kind: 'slot', name });
  for (const { name } of [...data.ik, ...data.transform, ...data.path, ...data.physics]) {
    bindings.push({ kind: 'constraint', name });
  }
  for (const skin of data.skins) {
    collect('skin', skin.name);
    for (const [slot, entries] of Object.entries(skin.attachments)) {
      for (const [name, item] of Object.entries(entries)) {
        const object = { kind: 'attachment', skin: skin.name, slot, name } as const;
        bindings.push(object);
        if (!['region', 'mesh', 'linkedmesh'].includes(item.type)) continue;
        const base = item.path ?? item.name ?? name;
        const seq = item.sequence;
        const check = seq ? 'S06' : 'S05';
        for (let i = 0; i < (seq?.count ?? 1); i++) {
          const path = seq ? base + String(seq.start + i).padStart(seq.digits, '0') : base;
          counters[check]++;
          if (atlas && !regions.has(path)) {
            note(check, 'mismatch', JSON.stringify(object) + ' missing atlas region ' + path);
          }
        }
      }
    }
  }
  for (const check of ['S05', 'S06'] as const) {
    if (!counters[check]) note(check, 'not_applicable', 'No matching image attachments');
    else if (!atlas) note(check, 'unverified', 'Atlas unavailable');
    else if (!results.some(r => r.file === file && r.check === check)) note(check, 'pass', String(counters[check]));
  }
  const findings = reviewPublicApi({ bindings, names, declared: variant.bindings ?? [] });
  for (const { check, object } of findings) note(check, 'mismatch', JSON.stringify(object));
  for (const check of ['S08', 'S09', 'S10']) {
    if (findings.some(f => f.check === check)) continue;
    if (check === 'S10' && !variant.bindings) note(check, 'unverified', 'Expected bindings not supplied');
    else note(check, 'pass', 'Public API');
  }
  return {
    version: data.skeleton.spine,
    names: names.filter(n => !('previewOnly' in n && n.previewOnly)),
    bindings: bindings.filter(b => b.name.startsWith('$')),
  };
};
