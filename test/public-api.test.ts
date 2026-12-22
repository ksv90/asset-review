import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reviewPublicApi, type Binding, type SpineApi } from '../src/core/spine/public-api.ts';

/**
 * Slot identity used to test mismatched binding kinds.
 *
 * Слот для проверки несовпадения типов привязки.
 */
const numberSlot = { kind: 'slot', name: '$number' } as const;

/**
 * Attachment identity scoped to a specific skin and slot.
 *
 * Вложение с конкретным скином и слотом.
 */
const icon = { kind: 'attachment', name: '$icon', skin: 'default', slot: 'frame' } as const;

/**
 * Valid public names and a deliberately mixed-case internal bone.
 *
 * Допустимые публичные имена и внутренняя кость со смешанным регистром.
 */
const baseline: SpineApi = {
  names: [
    { kind: 'folder', name: 'big_win' },
    { kind: 'file', name: 'big_win.png' },
    { kind: 'clip', name: 'idle' },
    { kind: 'event', name: 'show_amount' },
    { kind: 'skin', name: 'default' },
  ],
  bindings: [numberSlot, icon, { kind: 'bone', name: 'Hand L' }],
  declared: [numberSlot, icon],
};

test('Valid public API permits internal names and explicit preview examples', () => {
  const names: SpineApi['names'] = [
    ...baseline.names,
    { kind: 'skin', name: 'Art Example', previewOnly: true },
  ];
  assert.deepEqual(reviewPublicApi({ ...baseline, names }), []);
});

for (const object of [
  { kind: 'file', name: 'Logo.png' },
  { kind: 'folder', name: 'big win' },
  { kind: 'clip', name: 'idle ' },
  { kind: 'skin', name: '$green' },
  { kind: 'event', name: 'show\tamount' },
] as const) {
  test('S08 preserves the original invalid ' + object.kind + ' name', () => {
    const names = [...baseline.names, object];
    assert.deepEqual(reviewPublicApi({ ...baseline, names }), [{ check: 'S08', object }]);
  });
}

for (const object of [
  { kind: 'slot', name: 'number' },
  { kind: 'bone', name: '$Spark' },
  { kind: 'constraint', name: '$aim target' },
  { ...icon, name: '$' },
] as const) {
  test('S09 checks declared ' + object.kind + ' names', () => {
    const api = { ...baseline, bindings: [object], declared: [object] };
    assert.deepEqual(reviewPublicApi(api), [{ check: 'S09', object }]);
  });
}

test('S09 checks marked bindings even without a declaration', () => {
  const object: Binding = { kind: 'bone', name: '$Hand' };
  const api = { ...baseline, bindings: [...baseline.bindings, object] };
  assert.deepEqual(reviewPublicApi(api), [{ check: 'S09', object }]);
});

test('S10 a bone cannot satisfy a slot declaration', () => {
  const bindings: Binding[] = [icon, { kind: 'bone', name: '$number' }];
  assert.deepEqual(reviewPublicApi({ ...baseline, bindings }), [{ check: 'S10', object: numberSlot }]);
});

test('S10 attachment lookup includes both skin and slot', () => {
  const bindings = [numberSlot, { ...icon, skin: 'other' }, { ...icon, slot: 'other' }];
  assert.deepEqual(reviewPublicApi({ ...baseline, bindings }), [{ check: 'S10', object: icon }]);
});
