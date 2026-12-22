import { wrapLines } from '../src/viewer/share.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitPose, zoomAt } from '../src/viewer/camera.ts';
import { indexFiles, pageFile, requiredFile } from '../src/viewer/files.ts';
import { advance, stepTime } from '../src/viewer/time.ts';

test('Viewer keeps nested exports distinct and resolves atlas pages relative to their folder', () => {
  const image = new File([], 'page.png');
  const { files, choices } = indexFiles([
    ['a/hero.json', new File([], 'hero.json')],
    ['b/hero.skel', new File([], 'hero.skel')],
    ['a/page.png', image],
    ['b/page.png', new File([], 'page.png')],
  ]);
  assert.deepEqual(choices, ['a/hero.json', 'b/hero.skel']);
  assert.equal(pageFile(files, 'a/atlas/hero.atlas', '../page.png'), image);
  assert.throws(() => pageFile(files, 'a/hero.atlas', 'PAGE.png'), /Missing a\/PAGE.png.*a\/page.png/);
  assert.throws(() => requiredFile(files, 'a/hero.atlas'), /Missing a\/hero.atlas/);
});

test('Viewer offers standalone PNGs and rejects empty selections and duplicate paths', () => {
  const image = new File([], 'frame.png');
  assert.deepEqual(indexFiles([[image.name, image]]).choices, ['frame.png']);
  assert.throws(() => indexFiles([]), /Select a Spine/);
  assert.throws(() => indexFiles([['a.png', image], ['a.png', image]]), /Duplicate path/);
});

test('Fit centers an offset pose with margins and keeps an empty skeleton visible at the origin', () => {
  const { x, y, scale } = fitPose(800, 500, { x: -140, y: 50, width: 200, height: 400 });
  assert.equal(x - 40 * scale, 400);
  assert.equal(y + 250 * scale, 250);
  assert.ok(y + 50 * scale > 0 && y + 450 * scale < 500);
  assert.deepEqual(fitPose(800, 500, { x: Infinity, y: Infinity, width: 0, height: 0 }),
    { x: 400, y: 250, scale: 1 });
});

test('Zoom preserves the asset point under the pointer', () => {
  const camera = zoomAt({ x: 120, y: -80, scale: 2 }, 0.5, 60, 40);
  assert.equal((60 - camera.x) / camera.scale, -30);
  assert.equal((40 - camera.y) / camera.scale, 60);
});

test('Playback wraps long frames, stops exactly at the end and holds a static pose', () => {
  assert.deepEqual(advance(1, 6, 2, true), { time: 1, delta: 6, ended: false });
  assert.deepEqual(advance(1, 6, 2, false), { time: 2, delta: 1, ended: true });
  assert.deepEqual(advance(0, 1, 0, true), { time: 0, delta: 0, ended: true });
});

test('frame stepping snaps both ways and respects fractional or zero-length clips', () => {
  assert.equal(stepTime(0.25, 1, 24, 1), 7 / 24);
  assert.equal(stepTime(0.26, 1, 24, -1), 0.25);
  assert.equal(stepTime(0.26, 1, 24, 1), 7 / 24);
  assert.equal(stepTime(1, 1.01, 24, 1), 1.01);
  assert.equal(stepTime(1.01, 1.01, 24, -1), 1);
  assert.equal(stepTime(0, 1, 24, -1), 0);
  assert.equal(stepTime(0, 0, 24, 1), 0);
});

test('shared frames wrap words, multiline notes and unbroken paths without losing characters', () => {
  const fits = (line: string) => line.length <= 8;
  assert.deepEqual(wrapLines('Первый кадр\n\nNext', fits), ['Первый', 'кадр', '', 'Next']);
  const path = 'symbols/long-name/idle_123456789.json';
  const lines = wrapLines(path, fits);
  assert.ok(lines.every(fits));
  assert.equal(lines.join(''), path);
});

test('Actual size centers small and oversized poses without scaling them', () => {
  for (const size of [40, 4000]) {
    const bounds = { x: -120, y: 20, width: size, height: size };
    assert.deepEqual(fitPose(800, 500, bounds, 'actual'),
      { x: 520 - size / 2, y: 230 - size / 2, scale: 1 });
  }
});
