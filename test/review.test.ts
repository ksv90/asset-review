import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configSchema } from '../src/config.ts';
import { review } from '../src/review.ts';
import { atlasText, fixture, png } from './fixture.ts';

const project = (image: object = { path: 'fx/glow' }) => JSON.stringify({
  skeleton: { spine: '4.2.43' }, bones: [{ name: 'root' }],
  slots: [{ name: '$number', bone: 'root', attachment: '$weapon' }],
  skins: [{ name: 'default', attachments: { $number: { $weapon: image, anchor: { type: 'point' } } } }],
  events: { show: {} }, animations: { idle: {}, start: { events: [{ time: 0.1, name: 'show', int: 3 }] } },
});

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
