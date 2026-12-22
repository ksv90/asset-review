import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Report } from './compare.ts';
import { digest } from './files.ts';
import type { Result } from './report.ts';

const titles: Record<string, string> = {
  S01: 'Состав поставки', S02: 'Регистр и пути', S03: 'Страницы атласа', S04: 'Размеры и границы регионов',
  S05: 'Нет регионов атласа', S06: 'Кадры последовательности', S07: 'Чтение скелета',
  S08: 'Публичные имена и пути', S09: 'Имена точек привязки', S10: 'Ожидаемые точки привязки',
  R01: 'Загрузка Spine', R02: 'Воспроизведение', R03: 'События', R04: 'Визуальная проверка',
  R05: 'Размеры и лимиты', D01: 'Сверка с облаком', D02: 'Изменения файлов', D03: 'Изменения API',
  D04: 'Базовая версия', D05: 'Повторный просмотр', D06: 'Покрытие сценариев', D07: 'Подтверждение замены',
};
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const code = (s: string) => '<code>' + escape(s) + '</code>';
const heading = (check: string) => check + ' · ' + titles[check];
const concise = (finding: Result) => {
  if (['S05', 'S06'].includes(finding.check) && finding.detail.includes(' missing atlas region ')) {
    return finding.detail.split(' missing atlas region ').at(-1)!;
  }
  const detail = finding.detail;
  if (['S08', 'S09', 'S10'].includes(finding.check) && detail.startsWith('{"kind":')) {
    const item = JSON.parse(detail);
    return [item.kind, item.skin, item.slot, '«' + item.name + '»'].filter(Boolean).join(' / ');
  }
  const messages: Record<string, string> = {
    'No expected inventory provided': 'Нужен перечень ожидаемых вариантов от Арта.',
    'No event scenario supplied': 'Для сравнения событий нужен сценарий с ожидаемой последовательностью.',
    'Visual review required for layout and dynamic values': 'Проверить размещение текста, обрезку и дубли на экране.',
    'Expected bindings not supplied': 'Нужен список точек привязки, к которым обращается игра.',
    'No donor map supplied': 'Нужна карта исходной игры, если проверяется рескин.',
    'No cloud listing': 'Список файлов из облака не передан.',
    'Load unavailable': 'Не удалось загрузить скелет.',
    'Binary reader not enabled': 'Бинарный формат не проверен.',
  };
  return messages[detail] ?? detail.replace('Region not found in atlas: ', 'В атласе отсутствует регион ')
    .replace(' (region attachment: ', ' (вложение ').replace('outside ', 'вне границ ').replace(': atlas ', ': атлас ');
};

export const format = (report: Report) => {
  const failures = report.results.filter(r => r.status === 'mismatch');
  const open = report.results.filter(r => r.status === 'unverified');
  const title = 'Проверка поставки Spine';
  const info = report.snapshot.slice(0, 12) + ' · Spine Core ' + report.runtime +
    (report.listedAt ? ' · Список облака от ' + report.listedAt.slice(0, 10) : '');
  const counts = [report.animations.length, report.animations.filter(a => a.clips).length, failures.length, open.length];
  const labels = ['Экспортов', 'Загружено', 'Расхождений', 'Не проверено'];
  const stats = counts.map((n, i) => '<div><b>' + n + '</b>' + labels[i] + '</div>').join('');
  const scope = 'Техническая проверка без отрисовки. Для решения о готовности нужен просмотр анимаций.';
  const md = ['# ' + title, code(info), counts.map((n, i) => labels[i] + ' — ' + n).join(' · '), scope];
  const html = ['<!doctype html><html lang="ru"><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;style-src &apos;unsafe-inline&apos;">',
    '<title>' + title + '</title><style>' + styles + '</style><main><small>' + escape(info) + '</small>',
    '<h1>' + title + '</h1><header>' + stats + '</header><p>' + scope + '</p>'];
  const section = (text: string) => {
    md.push('## ' + text);
    html.push('<h2>' + text + '</h2>');
  };
  const row = (id: string, name: string, details: string) => {
    md.push('- **' + id + '** ' + code(name) + ' — ' + code(details));
    html.push('<article><strong>' + id + '</strong> ' + code(name) + '<p>' + escape(details) + '</p></article>');
  };
  const technical = failures.filter(r => r.check !== 'S08');
  const names = failures.filter(r => r.check === 'S08');
  if (technical.length) section('Технические расхождения');
  const groups = Map.groupBy(technical.sort((a, b) => Number(b.check === 'R01') - Number(a.check === 'R01')),
    r => JSON.stringify([r.file, r.check]));
  for (const group of groups.values()) {
    const { check, file } = group[0];
    const id = check + '-' + digest(JSON.stringify([file, check])).slice(0, 8);
    const detail = [...new Set(group.map(concise))].join(' · ');
    row(id, file, titles[check] + ' (' + group.length + ') — ' + detail);
  }
  if (names.length) {
    section('Публичные имена · S08');
    const paths = names.filter(r => r.file === r.detail);
    if (paths.length) row('S08-path', 'Файлы и папки', paths.map(r => '«' + r.file + '»').join(' · '));
    for (const [file, items] of Map.groupBy(names.filter(r => r.file !== r.detail), r => r.file)) {
      row('S08-' + digest(file).slice(0, 8), file, items.map(concise).join(' · '));
    }
  }
  const changes = report.results.filter(r => r.status === 'pass' &&
    (r.check === 'D02' && r.detail !== 'Same files' || r.check === 'D03' && r.detail !== 'Unchanged API'));
  if (changes.length) section('Изменения');
  for (const r of changes) row(r.check, r.file, r.detail);
  if (open.length) section('Осталось проверить');
  for (const [id, group] of Map.groupBy(open, r => r.check)) {
    const reasons = id === 'R05' ? 'Нет лимита или комплект неполный. Измерения в report.json.' :
      [...new Set(group.map(concise))].join(' · ');
    row(heading(id), String(group.length), reasons);
  }
  const url = 'https://game-docs.globo-games-4716.chatgpt.site/ru/development/spine-handoff';
  md.push('[Контракт передачи Spine](' + url + ')');
  html.push('<footer><a href="' + url + '">Контракт передачи Spine</a></footer></main></html>');
  return { markdown: md.join('\n\n') + '\n', html: html.join('\n') };
};

const styles = `
@page { size: A4; margin: 16mm 15mm }
* { box-sizing: border-box }
body { margin: 0; color: #17273e; font: 14px/1.45 Arial, sans-serif }
main { max-width: 900px; margin: auto }
@media screen { main { padding: 36px 24px } }
small, strong, a { color: #00695f }
h1 { font-size: 30px; margin: 6px 0 20px }
h2 { font-size: 20px; margin: 28px 0 4px; break-after: avoid }
header { display: flex; border: 1px solid #bdcbd4; border-radius: 8px; padding: 14px 0 }
header div { flex: 1; padding: 0 14px; font-size: 13px }
header b { display: block; font-size: 24px }
header div:nth-child(3) { color: #aa3131 }
article { break-inside: avoid; padding: 11px 0; border-bottom: 1px solid #d6dfe8; overflow-wrap: anywhere }
article p { margin: 4px 0 0; color: #374864 }
code { font: 13px monospace; white-space: pre-wrap }
strong { margin-right: 6px }
footer { margin-top: 20px }
`;

const printPdf = (folder: string, chrome: string) => {
  if (!isAbsolute(chrome)) throw new Error('Pass an absolute Chrome executable path');
  const profile = mkdtempSync(join(tmpdir(), 'asset-review-'));
  const pdf = join(folder, 'report.pdf');
  try {
    execFileSync(chrome, ['--headless', '--disable-background-networking', '--no-first-run',
      '--user-data-dir=' + profile, '--no-pdf-header-footer', '--print-to-pdf=' + pdf,
      pathToFileURL(join(folder, 'report.html')).href], { timeout: 60000, stdio: 'pipe' });
    if (!readFileSync(pdf).subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('Invalid PDF');
  } finally {
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
};

export const save = (input: string, output: string, report: Report, chrome?: string) => {
  const folder = resolve(output);
  if (existsSync(folder)) throw new Error('Use a new output folder: ' + folder);
  let parent = folder;
  while (!existsSync(parent)) parent = dirname(parent);
  const path = relative(realpathSync(input), realpathSync(parent));
  if (path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path)) {
    throw new Error('Output must be outside the delivery');
  }
  mkdirSync(dirname(folder), { recursive: true });
  mkdirSync(folder);
  const write = (file: string, data: unknown) => {
    const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n';
    writeFileSync(join(folder, file), text, { flag: 'wx' });
  };
  const { snapshot, source, files, listedAt, animations, runtime, donor, complete } = report;
  write('report.json', report);
  write('cloud.json', { snapshot, source, listedAt, complete, files });
  write('animations.json', { snapshot, runtime, animations });
  if (donor) write('reskin.json', donor);
  const { markdown, html } = format(report);
  write('report.md', markdown);
  write('report.html', html);
  if (chrome) printPdf(folder, chrome);
};
