import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { build } from 'esbuild';
import { documents, fromMemory, runReview } from '../src/core/index.ts';
import { reviewBlobs } from '../src/browser.ts';
import { inventory } from '../src/node/files.ts';
import { atlasText, fixture, png } from './fixture.ts';

/**
 * Nested files exercise shared textures and ordering across directory and memory inputs.
 *
 * Вложенные файлы проверяют общие текстуры и порядок обхода на диске и в памяти.
 */
const files = {
  'a.json': JSON.stringify({ skeleton: { spine: '4.2.43' }, bones: [{ name: 'root' }], animations: { idle: {} } }),
  'a.atlas': atlasText.replace('icon.png', 'a/icon.png'),
  'a/icon.png': png,
  'a/other.atlas': atlasText.replace('icon.png', '../a/icon.png'),
};

/**
 * Reverses insertion order to expose accidental dependence on caller ordering.
 *
 * Меняет порядок добавления на обратный, чтобы выявить зависимость от порядка входных данных.
 */
const entries = Object.entries(files).reverse().map(([key, value]) => {
  return [key, typeof value === 'string' ? new TextEncoder().encode(value) : Uint8Array.from(value)] as const;
});

/**
 * Browser equivalents of the byte entries for document parity checks.
 *
 * Браузерные представления тех же байтов для проверки совпадения документов.
 */
const blobs = entries.map(([key, data]) => [key, new Blob([data])] as const);

test('Disk, shuffled byte arrays and browser Blobs produce the same snapshot, results and files', async t => {
  const directory = inventory(fixture(t, files));
  const expected = runReview(directory);
  assert.deepEqual(expected.files.map(f => f.path), ['a/icon.png', 'a/other.atlas', 'a.atlas', 'a.json']);
  assert.equal(expected.results.filter(r => r.check === 'S03' && r.status === 'pass').length, 2);
  const memory = fromMemory(entries);
  assert.deepEqual(runReview(memory), expected);
  assert.deepEqual(await reviewBlobs(blobs), expected);
  assert.deepEqual(documents(await reviewBlobs(blobs, { previous: expected })),
    documents(runReview(directory, { previous: expected })));
});

test('The common input boundary rejects ambiguous and unsafe paths, even in memory', () => {
  for (const path of ['/secret', '../escape', 'a/../x', 'a//x', 'a\\x', 'C:/x', './x', '']) {
    assert.throws(() => fromMemory([[path, png]]), /relative delivery path/);
  }
  assert.throws(() => fromMemory([entries[0], entries[0]]), /Duplicate/);
  assert.throws(() => runReview(fromMemory([]), { prefix: 'bad/' }), /listing/);
});

test('Changes between inventory and read are detected', () => {
  const data = new Uint8Array([1]);
  const delivery = fromMemory([['a.json', data]]);
  data[0]++;
  assert.throws(() => delivery.read('a.json'), /changed/);
});

test('Browser bundle runs with Web APIs only and produces the same documents', async () => {
  const result = await build({
    entryPoints: ['src/browser.ts'], platform: 'browser', target: 'es2024',
    bundle: true, write: false, format: 'iife', globalName: 'AssetReview',
  });
  const script = result.outputFiles[0].text + '\nAssetReview.reviewBlobs(files).then(r => JSON.stringify([...AssetReview.documents(r)]))';
  const actual = await runInNewContext(script, { files: blobs, TextDecoder, TextEncoder });
  assert.equal(actual, JSON.stringify([...documents(runReview(fromMemory(entries)))]));
});
