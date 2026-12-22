import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { atlasText, fixture, png } from './fixture.ts';

/**
 * Executes the actual command in a child process to inspect its streams and exit code.
 *
 * Запускает команду в дочернем процессе для проверки вывода и кода завершения.
 */
const run = (...args: string[]) => spawnSync(process.execPath, ['src/cli.ts', ...args], { encoding: 'utf8' });

/**
 * Minimal loadable delivery for CLI and output directory tests.
 *
 * Минимальная загружаемая поставка для проверки команды и папки отчёта.
 */
const pack = {
  'a.atlas': atlasText, 'icon.png': png,
  'a.json': JSON.stringify({ skeleton: { spine: '4.2.43' }, bones: [{ name: 'root' }], animations: { idle: {} } }),
};

test('CLI writes a reusable offline report and does not change input or replace prior reports', t => {
  const folder = fixture(t, pack);
  const output = join(fixture(t, {}), 'review');
  const first = run(folder, '--out', output);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(readdirSync(output).sort(), ['animations.json', 'cloud.json', 'report.html', 'report.json', 'report.md']);
  const path = join(output, 'report.json');
  const next = run(folder, '--previous', path);
  assert.equal(next.status, 0);
  assert.equal(JSON.parse(next.stdout).previous, JSON.parse(readFileSync(path, 'utf8')).snapshot);
  assert.equal(run(folder, '--out', output).status, 2);
  assert.equal(run(folder, '--out', join(folder, 'child')).status, 2);
  assert.equal(run(folder, '--strict').status, 1);
  assert.deepEqual(readdirSync(folder).sort(), Object.keys(pack).sort());
});

test('CLI distinguishes broken exports from malformed input configuration and escapes generated HTML', t => {
  const folder = fixture(t, { ...pack, '<script>.json': '{' });
  const output = join(fixture(t, {}), 'review');
  assert.equal(run(folder, '--out', output).status, 1);
  const html = readFileSync(join(output, 'report.html'), 'utf8');
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>'));
  assert.equal(run(folder, '--config', join(folder, 'a.json')).status, 2);
});
