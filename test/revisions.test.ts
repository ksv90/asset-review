import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encode } from 'fast-png';
import { runReview, fromMemory } from '../src/core/index.ts';
import { frameTarget } from '../src/viewer/delivery.ts';
import { pairedTime } from '../src/viewer/time.ts';
import { readRevision, costs, differences } from '../src/viewer/revisions.ts';
import { atlasText, png } from './fixture.ts';

/**
 * Two independent skeletons sharing a page, with timed events in the first clip.
 *
 * Два независимых скелета с общей страницей и событиями в первом клипе.
 */
const delivery = (clip = 'idle', page = png, duration = 1) => {
  const animation = (name: string, time: number) => Buffer.from(JSON.stringify({
    skeleton: { spine: '4.2.43' }, bones: [{ name: 'root' }], events: { flash: {} },
    animations: { [name]: { events: [{ name: 'flash', time: 0 }, { name: 'flash', time }] } },
  }));
  return fromMemory([
    ['a.json', animation(clip, duration)], ['b.json', animation('idle', 1)],
    ['a.atlas', Buffer.from(atlasText)], ['b.atlas', Buffer.from(atlasText)], ['icon.png', page],
  ]);
};

test('Reloading a report preserves event identity but changing event order affects D03', () => {
  const old = readRevision(JSON.parse(JSON.stringify(runReview(delivery()))));
  const next = runReview(delivery(), { previous: old });
  assert.deepEqual(differences(old, next).api, []);
  assert.ok(next.results.filter(r => r.check === 'D03').every(r => r.detail === 'Unchanged API'));
  old.animations[0].clips![0].events.reverse();
  assert.equal(differences(old, next).api.length, 1);
  assert.ok(runReview(delivery(), { previous: old }).results.some(r => r.check === 'D03' && r.status === 'mismatch'));
});

test('A changed shared PNG affects both owners and is counted once', () => {
  const old = readRevision(runReview(delivery()));
  const page = encode({ width: 4, height: 2, data: new Uint8Array(32) });
  const diff = differences(old, runReview(delivery('idle', page)));
  assert.equal(diff.files.length, 1);
  assert.equal(diff.previous.memory, 24);
  assert.equal(diff.current.memory, 32);
  assert.deepEqual(diff.changed, new Set(['icon.png', 'a.json', 'b.json']));
  assert.equal(costs(runReview(delivery('idle', new Uint8Array()))).memory, undefined);
});

test('A partial delivery cannot establish removal and failed reads do not erase the previous API', () => {
  const old = readRevision(runReview(delivery()));
  const partial = runReview(fromMemory([['a.json', Buffer.from('{')]]), { config: { complete: false }, previous: old });
  const diff = differences(old, partial);
  assert.equal(diff.files.filter(f => f.kind === 'Missing').length, 4);
  assert.equal(diff.pairs.filter(p => !p.next).length, 1);
  assert.ok(diff.api.some(row => row.name === 'Unverified'));
  const fixed = differences(readRevision(partial), runReview(delivery('win')));
  assert.ok(fixed.api.some(row => row.name === 'clip idle' && !row.right && row.snapshot === old.snapshot));
});

test('Earlier comments remain scoped to their snapshot and require an available frame', () => {
  const previous = runReview(delivery());
  const note = {
    id: 'V-test', file: 'a.json', clip: 'idle', time: 0.75, fps: 30,
    camera: { width: 20, height: 20, scale: 1, x: 0, y: 0, color: '#000000', checker: false },
    image: 'data:image/png;base64,' + Buffer.from(png).toString('base64'), decision: 'pass', note: 'Checked',
  };
  const old = readRevision({ ...previous, visual: [note] });
  const next = runReview(delivery(), { previous: old });
  assert.equal(next.visual, undefined);
  assert.deepEqual(frameTarget(old, next, old.visual![0]), note);
  assert.equal(frameTarget(old, runReview(delivery('stop')), old.visual![0]), undefined);
  assert.equal(frameTarget(old, runReview(delivery('idle', png, 0.5)), old.visual![0]), undefined);
  assert.throws(() => readRevision({ ...old, snapshot: 'stale' }));
  assert.throws(() => readRevision({ ...old, visual: [{ ...note, time: 3 }] }));
  assert.throws(() => readRevision({ ...old, animations: [...old.animations, old.animations[0]] }));
});

test('Comparison clock holds shorter clips or synchronizes by progress', () => {
  assert.equal(pairedTime(3, 4, 2, false), 2);
  assert.equal(pairedTime(3, 4, 2, true), 1.5);
  assert.equal(pairedTime(0, 0, 0, true), 0);
});
