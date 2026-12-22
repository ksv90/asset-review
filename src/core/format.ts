import type { FrameNote } from './schemas/visual.ts';
import type { Report } from './compare.ts';
import { framePath, readNotes } from './visual.ts';
import { digest } from './files.ts';
import type { Result } from './report.ts';

/**
 * Russian headings shared by the Markdown and HTML summaries.
 *
 * Общие русские заголовки для сводок Markdown и HTML.
 */
const titles: Record<string, string> = {
  S01: 'Состав поставки', S02: 'Регистр и пути', S03: 'Страницы атласа', S04: 'Размеры и границы регионов',
  S05: 'Нет регионов атласа', S06: 'Кадры последовательности', S07: 'Чтение скелета',
  S08: 'Публичные имена и пути', S09: 'Имена точек привязки', S10: 'Ожидаемые точки привязки',
  R01: 'Загрузка Spine', R02: 'Воспроизведение', R03: 'События', R04: 'Визуальная проверка',
  R05: 'Размеры и лимиты', D01: 'Сверка с облаком', D02: 'Изменения файлов', D03: 'Изменения API',
  D04: 'Базовая версия', D05: 'Повторный просмотр', D06: 'Покрытие сценариев', D07: 'Подтверждение замены',
};

/**
 * Escapes untrusted text for HTML text nodes.
 *
 * Экранирует внешние данные для текстовых узлов HTML.
 */
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Preserves the spelling of a path or value in inline code markup.
 *
 * Сохраняет написание пути или значения в строчном фрагменте кода.
 */
const code = (s: string) => '<code>' + escape(s) + '</code>';

/**
 * Combines the stable check ID with a localized title.
 *
 * Объединяет постоянный код проверки с локализованным заголовком.
 */
const heading = (check: string) => check + ' · ' + titles[check];

/**
 * Shortens repeated technical diagnostics while preserving the original detail in JSON.
 *
 * Сокращает повторяющиеся диагностические сообщения. Исходные подробности остаются в JSON.
 */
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
  };
  return messages[detail] ?? detail.replace('Region not found in atlas: ', 'В атласе отсутствует регион ')
    .replace(' (region attachment: ', ' (вложение ').replace('outside ', 'вне границ ').replace(': atlas ', ': атлас ');
};

type SummaryItem =
  | { kind: 'section'; text: string }
  | { kind: 'row'; id: string; name: string; details: string }
  | { kind: 'frame'; title: string; context: string; note: FrameNote };

/**
 * Keeps grouping, finding IDs and frame captions identical across the three report formats.
 *
 * Сохраняет группировку, коды замечаний и подписи кадров во всех трёх форматах отчёта.
 */
export const summarize = (report: Report) => {
  const failures = report.results.filter(r => r.status === 'mismatch');
  const open = report.results.filter(r => r.status === 'unverified');
  const title = 'Проверка поставки Spine';
  const info = report.snapshot.slice(0, 12) + ' · Spine Core ' + report.runtime +
    (report.listedAt ? ' · Список облака от ' + report.listedAt.slice(0, 10) : '');
  const counts = [report.animations.length, report.animations.filter(a => a.clips).length, failures.length, open.length];
  const labels = ['Экспортов', 'Загружено', 'Расхождений', 'Не проверено'];
  const notes = report.visual?.length ? readNotes(report, report) : [];
  const scope = notes.length
    ? 'Визуальные замечания приведены отдельно. Автоматические проверки не закрывают вопросы по кадрам.'
    : 'Техническая проверка без отрисовки. Для решения о готовности нужен просмотр анимаций.';
  const items: SummaryItem[] = [];
  const section = (text: string) => items.push({ kind: 'section', text });
  const row = (id: string, name: string, details: string) => items.push({ kind: 'row', id, name, details });
  if (notes.length) {
    section('Визуальное ревью');
    const labels = {
      question: 'Комментарии', mismatch: 'Расхождение', pass: 'Проверено',
      unverified: 'Не проверено', not_applicable: 'Неприменимо',
    };
    for (const note of notes) {
      const title = note.id + ' · ' + labels[note.decision];
      const context = [note.file, note.clip, note.skin, note.time.toFixed(3) + ' с', note.fps + ' FPS']
        .filter(Boolean).join(' · ');
      items.push({ kind: 'frame', title, context, note });
    }
  }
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
  return { title, info, counts, labels, scope, items, url };
};

/**
 * Builds the Russian Markdown and HTML summaries in memory. Counts individual findings before
 * grouping repeated messages.
 *
 * Готовит русские сводки Markdown и HTML в памяти. Подсчитывает отдельные наблюдения до
 * группировки повторов.
 */
export const format = (report: Report) => {
  const { title, info, counts, labels, scope, items, url } = summarize(report);
  const stats = counts.map((n, i) => '<div><b>' + n + '</b>' + labels[i] + '</div>').join('');
  const md = ['# ' + title, code(info), counts.map((n, i) => labels[i] + ' — ' + n).join(' · '), scope];
  const html = ['<!doctype html><html lang="ru"><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;;img-src data:;style-src &apos;unsafe-inline&apos;">',
    '<title>' + title + '</title><style>' + styles + '</style><main><small>' + escape(info) + '</small>',
    '<h1>' + title + '</h1><header>' + stats + '</header><p>' + scope + '</p>'];
  for (const item of items) {
    if (item.kind === 'section') {
      md.push('## ' + item.text);
      html.push('<h2>' + item.text + '</h2>');
    } else if (item.kind === 'row') {
      const { id, name, details } = item;
      md.push('- **' + id + '** ' + code(name) + ' — ' + code(details));
      html.push('<article><strong>' + id + '</strong> ' + code(name) + '<p>' + escape(details) + '</p></article>');
    } else {
      const { title, context, note } = item;
      md.push('### ' + title, code(context), code(note.note),
        '![' + note.id + '](' + framePath(note) + ')');
      html.push('<article class="frame"><strong>' + title + '</strong><code>' + escape(context) +
        '</code><p>' + escape(note.note) + '</p><img alt="' + note.id + '" src="' + note.image +
        '"><small>' + note.id + ' · ' + escape(context) + '</small></article>');
    }
  }
  md.push('[Контракт передачи Spine](' + url + ')');
  html.push('<footer><a href="' + url + '">Контракт передачи Spine</a></footer></main></html>');
  return { markdown: md.join('\n\n') + '\n', html: html.join('\n') };
};

/**
 * Layout shared by the offline HTML page and its A4 print view.
 *
 * Оформление автономной страницы HTML и её печатной версии A4.
 */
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
.frame { padding-block: 14px }
.frame strong, .frame code, .frame small { display: block }
.frame p { white-space: pre-wrap; margin: 8px 0 }
.frame img { display: block; max-width: 100%; max-height: 120mm; margin: 10px auto }
.frame small { text-align: center }
`;

/**
 * Maps output filenames to UTF-8-ready strings. Includes a donor map only when supplied. PDF
 * generation is handled separately by the CLI and viewer.
 *
 * Возвращает имена файлов и их текстовое содержимое для записи в UTF-8. Добавляет карту донора
 * при её наличии. CLI и просмотрщик создают PDF отдельно.
 */
export const documents = (report: Report) => {
  const filesToSave = new Map<string, string>();
  /**
   * Keeps text verbatim and serializes structured data as indented JSON.
   *
   * Сохраняет готовый текст без изменений и форматирует структурированные данные как JSON с
   * отступами.
   */
  const write = (name: string, value: unknown) => {
    filesToSave.set(name, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
  };
  const { snapshot, source, files, listedAt, animations, runtime, donor, complete } = report;
  write('report.json', report);
  write('cloud.json', { snapshot, source, listedAt, complete, files });
  write('animations.json', { snapshot, runtime, animations });
  if (donor) write('reskin.json', donor);
  const { markdown, html } = format(report);
  write('report.md', markdown);
  write('report.html', html);
  return filesToSave;
};
