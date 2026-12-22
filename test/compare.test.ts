import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { compareDelivery } from '../src/core/compare.ts';
import { snapshotSchema, reskinSchema } from '../src/core/schemas/compare.ts';
import { configSchema } from '../src/core/schemas/config.ts';
import { atlasText, fixture, png, review } from './fixture.ts';

/**
 * A single named clip isolates changes in the public surface between snapshots.
 *
 * Один именованный клип позволяет изолировать изменения публичного API между снимками.
 */
const skeleton = (clip: string) => JSON.stringify({
  skeleton: { spine: '4.2.43' }, bones: [{ name: 'root' }], animations: { [clip]: {} },
});

/**
 * Builds a complete or partial delivery around a supplied skeleton for comparison tests.
 *
 * Формирует полную или частичную тестовую поставку с заданным скелетом для сравнения.
 */
const project = (t: TestContext, json: string, complete = true) => {
  return review(fixture(t, { 'a.atlas': atlasText, 'a.json': json, 'icon.png': png }), configSchema.parse({ complete }));
};

test('D01–D02 distinguish moves, checksum mismatch and partial listings', t => {
  const first = project(t, skeleton('stop'));
  const sha256 = first.files.find(f => f.path === 'icon.png')!.sha256;
  const file = { path: 'icon.png', id: '1', revision: '1', sha256 };
  const baseline = compareDelivery(first, { listing: { files: [file] } });
  const previous = snapshotSchema.parse(baseline);
  const current = review(fixture(t, { 'other.png': png }), configSchema.parse({ complete: false }));
  const listing = { files: [{ ...file, path: 'other.png', revision: '2', sha256: '0'.repeat(64) }] };
  const { results } = compareDelivery(current, { previous, listing });
  assert.ok(results.some(r => r.check === 'D01' && r.status === 'mismatch'));
  assert.ok(results.some(r => r.check === 'D02' && r.detail.startsWith('Moved')));
  assert.ok(results.some(r => r.check === 'D02' && r.file === 'a.json' && r.status === 'unverified'));
  assert.ok(compareDelivery(first, { previous, listing: { files: [file] } }).results
    .some(r => r.check === 'D01' && r.file === 'icon.png' && r.status === 'pass'));
});

test('D03–D04 retain the previous API across an unreadable delivery', t => {
  const first = compareDelivery(project(t, skeleton('idle')));
  const second = compareDelivery(project(t, '{'), { previous: snapshotSchema.parse(first) });
  assert.equal(second.animations[0].lastReadable?.snapshot, first.snapshot);
  assert.equal(second.results.find(r => r.check === 'D03')?.status, 'unverified');
  const final = compareDelivery(project(t, skeleton('stop')), { previous: snapshotSchema.parse(second) });
  assert.ok(final.results.some(r => r.check === 'D03' && r.detail.includes('idle') && r.status === 'mismatch'));
  assert.ok(final.results.some(r => r.check === 'D03' && r.detail.includes('stop')));
});

test('D05 marks all consumers of a changed shared page', t => {
  const pack = { 'a.json': skeleton('start'), 'b.json': skeleton('end'), 'a.atlas': atlasText, 'b.atlas': atlasText };
  const first = review(fixture(t, { ...pack, 'icon.png': png }));
  const second = review(fixture(t, { ...pack, 'icon.png': 'corrupt' }));
  const { results } = compareDelivery(second, { previous: snapshotSchema.parse(first) });
  assert.deepEqual(results.filter(r => r.check === 'D05' && r.status === 'unverified').map(r => r.file), ['a.json', 'b.json']);
});

test('D06–D07 flag missing approval, uncovered scenarios and outstanding uses', t => {
  const donor = reskinSchema.parse({ game: 'original', revision: '1', assets: [
    { key: 'panel', targets: ['a.json'], status: 'replaced', uses: [{ path: 'overlay', verified: false }] },
    { key: 'spark', targets: ['a.json'], status: 'ready' },
    { key: 'frame', status: 'reused' },
    { key: 'logo', targets: ['missing.json'], status: 'pending' },
  ] });
  const { results } = compareDelivery(project(t, skeleton('idle')), { donor });
  assert.deepEqual(results.filter(r => r.check === 'D06').map(r => r.status), ['pass', 'pass', 'unverified', 'mismatch']);
  assert.ok(results.some(r => r.check === 'D07' && r.file === 'panel' && r.status === 'mismatch'));
});
