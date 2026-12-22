import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { inventory } from '../src/node/files.ts';
import type { Result } from '../src/core/report.ts';
import { inspectAtlas } from '../src/core/spine/atlas.ts';
import { atlasText, fixture, png } from './fixture.ts';

/**
 * Returns just the mismatches for a synthetic atlas and optional replacement PNG.
 *
 * Возвращает только расхождения для тестового атласа и заданной страницы PNG.
 */
const inspect = (t: TestContext, atlas: string, data = png) => {
  const root = fixture(t, { 'a.atlas': atlas, 'icon.png': data });
  const results: Result[] = [];
  inspectAtlas(inventory(root), 'a.atlas', results);
  return results.filter(r => r.status === 'mismatch');
};

test('S02 considers exact directory case even on macOS', t => {
  const files = { 'a.atlas': 'Fx/' + atlasText, 'fx/icon.png': png };
  const results: Result[] = [];
  inspectAtlas(inventory(fixture(t, files)), 'a.atlas', results);
  assert.match(results[0].detail, /Fx.*fx/);
});

test('S03 checks every page and decodes PNGs', t => {
  assert.ok(inspect(t, atlasText + '\nother.png\nsize:3,2').some(r => r.check === 'S03'));
  assert.equal(inspect(t, atlasText, png.subarray(0, 35))[0].check, 'S03');
});

test('S04 accounts for rotation, exact edges, overflow and page dimensions', t => {
  assert.deepEqual(inspect(t, atlasText), []);
  assert.equal(inspect(t, atlasText.replace('0,0', '1,0'))[0].check, 'S04');
  assert.equal(inspect(t, atlasText.replace('3,2', '5,2'))[0].check, 'S04');
});

test('S03 rejects a damaged PNG checksum even when its image data is intact', t => {
  const corrupt = png.slice();
  corrupt[corrupt.length - 1] ^= 1;
  const [finding] = inspect(t, atlasText, corrupt);
  assert.equal(finding.check, 'S03');
  assert.match(finding.detail, /CRC/);
});
