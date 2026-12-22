import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diagnostic, findingText } from '../src/viewer/diagnostics.ts';
import { language, numberText, setLanguage, t } from '../src/viewer/i18n.ts';

test('Language changes affect labels, units and numbers without mutating the report', () => {
  const detail = JSON.stringify({ kind: 'clip', name: 'Win Big' });
  const row = Object.freeze({ check: 'S08', status: 'mismatch' as const, detail, file: 'hero.json' });
  assert.equal(language(), 'ru');
  assert.match(findingText(row), /клип.*Win Big/);
  assert.equal(numberText(0.5, 2), '0,50');
  assert.equal(t('Measure FPS'), 'Измерить FPS');
  try {
    setLanguage('en');
    assert.equal(t('Measure FPS'), 'Measure FPS');
    assert.equal(numberText(0.5, 2), '0.50');
    assert.equal(findingText(row), detail);
  } finally {
    setLanguage('ru');
  }
  assert.equal(row.detail, detail);
});

test('Runtime diagnostics preserve file spelling, region paths and unknown details', () => {
  assert.equal(diagnostic('Missing UI/coin.png. Found UI/Coin.png instead.'),
    'Не найден файл UI/coin.png. Найден UI/Coin.png.');
  assert.match(diagnostic('Region not found in atlas: fx/Dust (region attachment: dust)'), /нет региона fx\/Dust/);
  const row = { check: 'R05', status: 'unverified' as const, file: 'hero.json' };
  assert.match(findingText({ ...row, detail: '{"bytes":1048576}' }), /1,00 МиБ.*лимит не задан/);
  assert.equal(findingText({ ...row, detail: 'unknown format' }), 'unknown format');
  assert.equal(diagnostic('constructor'), 'constructor');
});

test('Load test progress and cancellation remain readable in Russian', () => {
  assert.match(diagnostic('6 instances · warming up'), /Прогрев.*6/);
  assert.match(diagnostic('30 instances · measuring'), /Замер.*30/);
  assert.equal(diagnostic('Measurement cancelled'), 'Замер отменён');
});
