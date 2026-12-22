import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reviewBlobs } from '../src/browser.ts';
import { openDelivery, owners, target, tree } from '../src/viewer/delivery.ts';
import { checkCounts, frameStats } from '../src/viewer/measure.ts';
import { suggestions } from '../src/viewer/suggestions.ts';
import { atlasText, png, fixture } from './fixture.ts';
import { inventory } from '../src/node/files.ts';
import { runReview } from '../src/core/index.ts';

test('Folder review matches CLI paths and findings including other files, missing pages and shared assets', async t => {
  const data = JSON.stringify({ skeleton: { spine: '4.2.43' }, bones: [{ name: 'root' }], animations: { win: {} } });
  const files = {
    'a/ok.json': data, 'a/alt.json': data, 'a/ok.atlas': atlasText, 'a/icon.png': new Uint8Array(png),
    'b/bad.json': '{', 'b/bad.atlas': atlasText, 'notes.txt': 'v2', '.DS_Store': 'ignored',
  };
  const options = { config: { variants: { 'a/alt.json': { atlas: 'a/ok.atlas', key: 'alt' } } } };
  const local = openDelivery(Object.entries(files).map(([name, bytes]) => ['export/' + name, new File([bytes], name)]));
  assert.equal(local.root, 'export');
  const result = await reviewBlobs(local.files, options);
  assert.deepEqual(result, runReview(inventory(fixture(t, files)), options));
  assert.ok(result.files.some(f => f.path === 'notes.txt'));
  assert.ok(result.results.some(r => r.file === 'b/bad.json' && r.status === 'mismatch'));
  assert.ok(result.results.some(r => r.file === 'a/ok.json' && r.check === 'R01' && r.status === 'pass'));
  const index = owners(result);
  assert.deepEqual(index.get('a/icon.png'), new Set(['a/ok.json', 'a/alt.json']));
  assert.deepEqual(index.get('alt'), new Set(['a/alt.json']));
  assert.deepEqual(index.get('b'), new Set(['b/bad.json']));
  assert.equal(index.has('.'), false);
});

test('Asset tree keeps both roots and filters by complete paths', () => {
  const file = new File([], 'a.json');
  const delivery = openDelivery([['One/a.json', file], ['Two/a.json', file]]);
  assert.equal(delivery.root, '');
  const result = tree(delivery.choices, 'two/A');
  assert.equal(result.folders.size, 1);
  assert.deepEqual(result.folders.get('Two')?.files, ['Two/a.json']);
});

test('Only explicit object details navigate to named clips and skins', () => {
  const row = { check: 'S08', file: 'a.json', status: 'mismatch' as const };
  assert.deepEqual(target({ ...row, detail: '{"kind":"clip","name":"Win"}' }), { clip: 'Win' });
  assert.deepEqual(target({ ...row, detail: '{"kind":"attachment","skin":"red"} missing atlas region gem' }), { skin: 'red' });
  assert.equal(target({ ...row, detail: 'Failed to play Win' }), undefined);
});

test('Optimization suggestions compare JSON timelines without failing a mixed delivery', async () => {
  const clip = { slots: { gem: { rgba: [{ color: 'ff0000ff' }] } } };
  const blue = { slots: { gem: { rgba: [{ color: '0000ffff' }] } } };
  const lines = { bones: { root: { translate: [{ x: 5 }], rotate: [{}], scale: [{}] } } };
  const file = (animations: object) => new File([JSON.stringify({ skeleton: { spine: '4.2.43' }, animations })], 'file.json');
  const hints = await suggestions(new Map([
    ['a.json', file({ red: clip, blue, line_1: lines, line_2: { ...lines, events: [{ name: 'end' }] } })],
    ['bad.json', new File(['{'], 'bad.json')], ['b.json', file({ flash: clip })],
  ]));
  assert.ok(hints.some(h => h.reason.includes('reusable') && h.matches.length === 2));
  assert.ok(hints.some(h => h.reason.includes('colors') && h.matches.length === 2));
  assert.ok(hints.some(h => h.reason.includes('placement') && h.matches.length === 2));
});

test('Load summary includes long frames in FPS and percentile calculations', () => {
  const summary = frameStats([10, 70, 10, 10]);
  assert.deepEqual(summary, { frames: 4, duration: 100, fps: 40, median: 10, p95: 70 });
  assert.throws(() => frameStats([]), /No frames/);
});

test('large copy counts trigger a warning without blocking the benchmark', () => {
  assert.equal(checkCounts(1, 100).warn, false);
  for (const [typical, peak] of [[1, 101], [10, 300], [300, 300], [1000, 1000]]) {
    assert.deepEqual(checkCounts(typical, peak), {
      invalidTypical: false, invalidPeak: false, reversed: false, warn: true,
    });
  }
  for (const count of [0, -1, 1.5, NaN, Infinity, 1001]) {
    assert.ok(checkCounts(count, 300).invalidTypical);
    assert.ok(checkCounts(1, count).invalidPeak);
  }
  assert.ok(checkCounts(300, 100).reversed);
  assert.equal(checkCounts(300, 100).warn, false);
});
