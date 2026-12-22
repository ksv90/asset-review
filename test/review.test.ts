import assert from 'node:assert/strict';
import { test } from 'node:test';
import example from '../examples/config.json' with { type: 'json' };
import manifest from '../package.json' with { type: 'json' };
import { configSchema } from '../src/core/schemas/config.ts';
import { atlasText, fixture, png, review } from './fixture.ts';

/**
 * Builds a JSON skeleton with a configurable image, a point and a timed event.
 *
 * Создаёт JSON скелета с настраиваемым изображением, точкой и событием с заданным временем.
 */
const project = (image: object = { path: 'fx/glow' }) => JSON.stringify({
  skeleton: { spine: '4.2.43' }, bones: [{ name: 'root' }],
  slots: [{ name: '$number', bone: 'root', attachment: '$weapon' }],
  skins: [{ name: 'default', attachments: { $number: { $weapon: image, anchor: { type: 'point' } } } }],
  events: { show: {} }, animations: { idle: {}, start: { events: [{ time: 0.1, name: 'show', int: 3 }] } },
});

/**
 * A complete export for tests that vary one input at a time.
 *
 * Полный экспорт для тестов с изменением одного входного параметра.
 */
const valid = { 'a.json': project(), 'a.atlas': atlasText, 'icon.png': png };

test('S01 missing variants depend on declared coverage', t => {
  const root = fixture(t, valid);
  for (const complete of [true, false]) {
    const config = configSchema.parse({ complete, variants: { 'b.json': {} } });
    const item = review(root, config).results.find(r => r.check === 'S01' && r.file === 'b.json');
    assert.equal(item?.status, complete ? 'mismatch' : 'unverified');
  }
});

test('S05 checks explicit paths and ignores point attachments', t => {
  const root = fixture(t, { ...valid, 'a.json': project({ path: 'glow' }) });
  const result = review(root);
  const errors = result.results.filter(r => r.check === 'S05' && r.status === 'mismatch');
  assert.equal(errors.length, 1);
  assert.match(errors[0].detail, /weapon.*glow/);
  assert.equal(result.animations[0].clips, undefined);
});

test('S06 names the missing middle frame', t => {
  const regions = ['01', '03'].map(n => 'spark' + n + '\nbounds:0,0,1,1\n').join('');
  const root = fixture(t, {
    ...valid, 'a.json': project({ path: 'spark', sequence: { count: 3, digits: 2 } }),
    'a.atlas': atlasText + regions,
  });
  assert.match(review(root).results.find(r => r.check === 'S06')!.detail, /default.*number.*weapon.*spark02/);
});

test('S07 separates syntax errors from unsupported formats and continues', t => {
  const root = fixture(t, { ...valid, 'b.json': '{', 'c.skel': 'binary' });
  const result = review(root);
  assert.deepEqual(result.results.filter(r => r.check === 'S07').map(r => r.status), ['pass', 'mismatch', 'unverified']);
  assert.deepEqual(result, review(root));
});

test('R01 runs with the documented Spine pin and stays unverified for a different patch', t => {
  const root = fixture(t, valid);
  const current = review(root, configSchema.parse({ runtime: example.runtime }));
  assert.equal(current.runtime, manifest.dependencies['@esotericsoftware/spine-core']);
  assert.equal(current.results.find(r => r.check === 'R01')?.status, 'pass');

  const other = review(root, configSchema.parse({ runtime: '4.2.0' }));
  assert.equal(other.results.find(r => r.check === 'R01')?.status, 'unverified');
});

test('R01–R03 play tracks and compare event data, count and timing', t => {
  const root = fixture(t, valid);
  for (const int of [3, 4]) {
    const scenario = {
      name: 'open', seconds: 0.3, tracks: [[{ clip: 'start' }, { clip: 'idle' }], [{ clip: 'idle' }]],
      events: [{ name: 'show', time: 0.1, int }],
    };
    const config = configSchema.parse({ variants: { 'a.json': { scenarios: [scenario], maxBytes: 1 } } });
    const result = review(root, config);
    assert.equal(result.results.find(r => r.check === 'R01')?.status, 'pass');
    assert.equal(result.results.find(r => r.check === 'R03')?.status, int === 3 ? 'pass' : 'mismatch');
    assert.equal(result.results.find(r => r.check === 'R05')?.status, 'mismatch');
  }
});

test('S07 reads a Spine 4.2 binary with one root bone and isolates a truncated copy', t => {
  const version = Buffer.from('4.2.43');
  const bytes = Buffer.concat([
    Buffer.alloc(8), Buffer.from([version.length + 1]), version, Buffer.alloc(21),
    Buffer.from([0, 1, 5]), Buffer.from('root'), Buffer.alloc(34), Buffer.alloc(9),
  ]);
  const root = fixture(t, {
    'icon.png': png, 'a.atlas': atlasText, 'a.skel': bytes,
    'b.atlas': atlasText, 'b.skel': bytes.subarray(0, 20),
  });
  const { results } = review(root);
  assert.deepEqual(results.filter(r => r.check === 'S07').map(r => r.status), ['pass', 'mismatch']);
  assert.equal(results.find(r => r.file === 'a.skel' && r.check === 'R01')?.status, 'pass');
});

test('Queued clips outside the observation window cannot silently pass', t => {
  const root = fixture(t, valid);
  const scenario = { name: 'short', seconds: 0.01, tracks: [[{ clip: 'start' }, { clip: 'idle' }]], events: [] };
  const config = configSchema.parse({ variants: { 'a.json': { scenarios: [scenario] } } });
  const { results } = review(root, config);
  assert.ok(results.some(r => r.check === 'R02' && r.status === 'unverified'));
  assert.ok(results.some(r => r.check === 'R03' && r.status === 'unverified'));
});

test('Loop count and source clip are verified independently', t => {
  const root = fixture(t, valid);
  for (const completions of [2, 3]) {
    const scenario = {
      name: 'loop', seconds: 0.25, tracks: [[{ clip: 'start', loop: true, completions }]],
      events: [0.1, 0.2].map(time => ({ name: 'show', time, clip: completions === 2 ? 'idle' : 'start' })),
    };
    const config = configSchema.parse({ variants: { 'a.json': { scenarios: [scenario] } } });
    const { results } = review(root, config);
    /**
     * Selects the last observation so a scenario can be checked separately from initial sampling.
     *
     * Выбирает последнее наблюдение для проверки сценария отдельно от начальной выборки.
     */
    const status = (id: string) => results.findLast(r => r.check === id)?.status;
    assert.equal(status('R02'), completions === 2 ? 'pass' : 'mismatch');
    assert.equal(status('R03'), completions === 2 ? 'mismatch' : 'pass');
  }
});
