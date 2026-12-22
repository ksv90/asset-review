import { skeletonSchema } from '../schemas/skeleton.ts';
import type { Variant } from '../schemas/config.ts';
import { scoped, type Result } from '../report.ts';
import { reviewPublicApi, type Binding, type SpineApi } from './public-api.ts';
import type { Atlas } from './atlas.ts';

/**
 * Checks image paths and sequences across all skins, then validates the public API. Returns the
 * export version, public names and marked bindings for later comparison.
 *
 * Проверяет пути изображений и последовательности во всех скинах, затем публичный API. Возвращает
 * версию экспорта, публичные имена и помеченные привязки для сравнения.
 *
 * @param atlas - Omit when unavailable to retain name checks. При отсутствии атласа проверка имён
 * остаётся доступной.
 * @param results - Receives S05, S06 and S08–S10. Сюда добавляются результаты S05, S06 и S08–S10.
 */
export const inspectSkeleton = (raw: unknown, file: string, variant: Variant, atlas: Atlas | undefined, results: Result[]) => {
  const data = skeletonSchema.parse(raw);
  const note = scoped(results, file);
  const regions = new Set(atlas?.atlas.regions.map(region => region.name));
  const names: SpineApi['names'][number][] = [];
  const bindings: Binding[] = [];
  const counters = { S05: 0, S06: 0 };
  /**
   * Matches preview exceptions by both object kind and exact name.
   *
   * Сопоставляет исключения предпросмотра по типу объекта и точному имени.
   */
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
