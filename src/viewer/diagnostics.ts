import type { Result } from '../core/index.ts';
import { language, numberText, t } from './i18n.ts';

const messages: Record<string, string> = {
  'Measurement cancelled': 'Замер отменён',
  'Pause on a visible pose first.': 'Сначала остановите клип на кадре, где видна анимация.',
  'Viewport resized. Run again.': 'Размер окна изменился. Повторите замер.',
  'No frames recorded': 'Не удалось записать кадры.',
  'Could not start checks.': 'Не удалось запустить проверку.',
  'Select a Spine JSON or SKEL export, or a PNG image.': 'Выберите экспорт Spine в формате JSON или SKEL либо изображение PNG.',
  'Matching clip data · check for a reusable effect': 'Данные клипов совпадают. Проверьте, можно ли вынести общий эффект.',
  'Matching motion · compare colors and skins': 'Движения совпадают. Сравните цвета и скины.',
  'Numbered clips with similar tracks · compare placement and timing': 'У пронумерованных клипов похожи дорожки. Сравните позиции и время запуска.',
  'Similar timing · check for position variants': 'Похожее время ключей. Проверьте, отличаются ли клипы только позицией.',
  'No skeleton exports found': 'В поставке нет скелетов Spine.',
  'No expected inventory provided': 'Не задан перечень ожидаемых экспортов.',
  'Expected export missing': 'В поставке нет ожидаемого экспорта.',
  'Export present': 'Экспорт найден.',
  'Unpaired atlas': 'Для атласа не найден скелет.',
  'Empty atlas': 'Атлас пуст.',
  'Atlas unavailable': 'Атлас недоступен.',
  'Skeleton unavailable': 'Скелет недоступен.',
  'No matching image attachments': 'Нет подходящих вложений с изображениями.',
  'Public API': 'Публичный API',
  'Expected bindings not supplied': 'Не заданы ожидаемые точки привязки.',
  'Missing usable skeleton, atlas or PNG': 'Не удалось прочитать скелет, атлас или PNG.',
  'Binary decoding stopped at missing region': 'Разбор SKEL прерван из-за отсутствующего региона.',
  'Binary decoding requires the atlas': 'Для чтения SKEL нужен атлас.',
  'Load unavailable': 'Не удалось загрузить скелет.',
  'No event scenario supplied': 'Не задан сценарий проверки событий.',
  'Visual review required for layout and dynamic values': 'Проверьте визуально расположение элементов и подставляемые значения.',
  'No cloud listing': 'Список файлов из облака не передан.',
  'No donor map supplied': 'Для проверки рескина нужна карта исходной игры.',
  'Matches listing checksum': 'Контрольная сумма совпадает с облачной.',
  'Refresh local copy: checksum differs': 'Контрольная сумма отличается. Обновите локальную копию.',
  'Verified cached revision': 'Локальная версия подтверждена.',
  'Refresh or verify local copy: no matching checksum or trusted revision': 'Проверьте локальную копию. Нет совпадения по контрольной сумме или подтверждённой версии.',
  'Listed file absent locally': 'Файл из облака отсутствует на устройстве.',
  'Absent from this delivery': 'Файл отсутствует в этой поставке.',
  'First delivery': 'Первая поставка.',
  'Same files': 'Файлы совпадают.',
  'New variant': 'Новый вариант.',
  'No previous variant': 'Нет предыдущей версии варианта.',
  'Missing readable variant': 'Нет доступного для сравнения варианта.',
  'API comparison skipped': 'Сравнение API пропущено.',
  'Unchanged API': 'API не изменился.',
  'No changed dependencies': 'Зависимости не изменились.',
  'Missing variant': 'Вариант отсутствует.',
  'Missing decision evidence': 'Нет подтверждения решения.',
  'No replacement mapped': 'В карте не указана замена.',
  'Replacement mapped': 'Замена указана в карте.',
  'Usage verification pending': 'Использование пока не проверено.',
  'All listed uses confirmed in map': 'Все места использования подтверждены в карте.',
  Added: 'Добавлен', Replaced: 'Заменён', Modified: 'Изменён',
};

const prefixes: Record<string, string> = {
  'Expected atlas ': 'Ожидался атлас ',
  'Missing exact page ': 'Не найдена страница с точным именем ',
  'Missing ': 'Не найдено — ',
  'Duplicate identifier: ': 'Повторяется идентификатор — ',
  'Duplicate path: ': 'Повторяется путь — ',
  'Cannot decode ': 'Не удалось прочитать ',
  'Empty atlas: ': 'Пустой атлас — ',
  'Unsupported Spine ': 'Неподдерживаемая версия Spine ',
  'Unsupported binary header: ': 'Неподдерживаемый заголовок SKEL — ',
  'Compared with ': 'Сравнение с ',
  'Moved from ': 'Перемещён из ',
  'Repeat visual review: ': 'Повторите визуальную проверку — ',
  'Open uses: ': 'Осталось проверить — ',
};

/**
 * Localizes viewer messages without changing machine-readable reports or exported names.
 *
 * Переводит сообщения интерфейса, сохраняя исходные имена и данные отчётов.
 */
export const diagnostic = (text: string): string => {
  if (language() === 'en' || !text) return text;
  if (Object.hasOwn(messages, text)) return messages[text];
  const progress = text.match(/^(\d+) instances · (warming up|measuring)$/);
  if (progress) return (progress[2] === 'measuring' ? 'Замер' : 'Прогрев') + ' · копий — ' + progress[1];
  const pairs = text.match(/^(\d+) sampled clip\/skin pairs$/);
  if (pairs) return 'Проверено сочетаний клипа и скина — ' + pairs[1];
  if (text.startsWith('Error: ')) return diagnostic(text.slice(7));
  if (text.startsWith('SyntaxError: ')) return 'Не удалось прочитать JSON. ' + text.slice(13);
  if (text.startsWith('Expected Spine 4.2, found ')) {
    return 'Нужен Spine 4.2. Версия экспорта — ' + text.slice('Expected Spine 4.2, found '.length).replace('unknown version', 'неизвестна');
  }
  if (text.startsWith('Region not found in atlas: ')) {
    return text.replace('Region not found in atlas: ', 'В атласе нет региона ').replace(' (region attachment: ', ' (вложение ');
  }
  if (text.startsWith('Expected runtime ')) {
    return text.replace('Expected runtime ', 'Нужна версия рантайма ').replace(', installed ', ', установлена ');
  }
  if (text.startsWith('Expected ') && text.includes(', found ')) {
    return text.replace('Expected ', 'Ожидался файл ').replace(', found ', ', найдено — ').replace('no matching file', 'нет совпадений');
  }
  if (text.startsWith('Missing ') && text.endsWith(' instead.')) {
    return text.replace('Missing ', 'Не найден файл ').replace('. Found ', '. Найден ').replace(/ instead\.$/, '.');
  }
  const changed = ' (content changed)';
  if (text.endsWith(changed)) return diagnostic(text.slice(0, -changed.length)) + ' (содержимое изменено)';
  for (const [start, translated] of Object.entries(prefixes)) {
    if (text.startsWith(start)) return translated + text.slice(start.length);
  }
  return text;
};

/**
 * Formats common structured findings for display. The original detail is available on hover.
 *
 * Показывает структурированные результаты в читаемом виде. Исходное сообщение доступно при наведении.
 */
const translateFinding = (row: Result) => {
  const { check, detail } = row;
  if (check === 'S08' && detail === row.file) return t('Use lowercase names without spaces');
  if (language() === 'en') return detail;
  if (check === 'R02' && detail.includes(' [{"track":')) {
    const split = detail.indexOf(' [{"track":');
    const tracks: { track: number; clip: string; started: number | null; completions: number; expected?: number }[]
      = JSON.parse(detail.slice(split + 1));
    return detail.slice(0, split) + ' · ' + tracks.map(item => {
      const track = 'трек ' + item.track + ' · ' + item.clip;
      if (item.started === null) return track + ' не запущен';
      return track + ' · завершений ' + item.completions +
        (item.expected === undefined ? '' : ' из ' + item.expected);
    }).join(' / ');
  }
  if (check === 'R03') {
    if (detail.includes(' {"expected":')) {
      return detail.replace(' {"expected":', ' · ожидалось ').replace(',"observed":', ' · получено ').slice(0, -1);
    }
    if (detail.endsWith(' no expected events')) {
      return detail.replace(/ no expected events$/, ' · не указаны ожидаемые события');
    }
    if (detail.endsWith(': some clips never started in the observation window')) {
      return detail.replace(/: some clips never started in the observation window$/, ' · часть клипов не успела запуститься');
    }
  }
  if (check === 'R05') {
    const { bytes, limit } = JSON.parse(detail);
    const size = numberText(bytes / 1048576, 2) + ' МиБ';
    return size + (limit === undefined ? ' · лимит не задан' : ' · лимит ' + numberText(limit / 1048576, 2) + ' МиБ');
  }
  if (check === 'S04' && row.status === 'mismatch') {
    return detail.replace(' outside ', ' выходит за границы ').replace(': atlas ', ' · атлас ')
      .replace('Missing atlas page dimensions for runtime UVs', 'Не указаны размеры страницы атласа.');
  }
  if (check === 'S03' && detail.endsWith(' exceeds the local decoder pixel limit')) {
    return detail.replace(' exceeds the local decoder pixel limit', ' превышает лимит пикселей декодера');
  }
  if (['S02', 'S03', 'S04'].includes(check) && row.status === 'pass') return detail;
  if (['S05', 'S06'].includes(check)) {
    const marker = ' missing atlas region ';
    if (detail.startsWith('{') && detail.includes(marker)) {
      const [object, region] = detail.split(marker);
      const { skin, slot, name } = JSON.parse(object);
      return 'В атласе нет региона ' + region + ' · ' + [skin, slot, name].join(' / ');
    }
    if (row.status === 'pass') return 'Проверено вложений — ' + detail;
  }
  if (['S08', 'S09', 'S10'].includes(check) && detail.startsWith('{"kind":')) {
    const item = JSON.parse(detail);
    const object = [t(item.kind), item.skin, item.slot, item.name].filter(Boolean).join(' / ');
    if (check === 'S10') return 'Не найдена точка привязки — ' + object;
    if (check === 'S09') return object + ' · начните имя с $ и используйте строчные буквы без пробелов';
    return object + ' · используйте строчные буквы без пробелов';
  }
  return diagnostic(detail);
};

/**
 * Preserve raw details if a runtime or a newer report uses a different payload.
 *
 * Сохраняет исходную диагностику, если формат данных рантайма или отчёта изменился.
 */
export const findingText = (row: Result) => {
  try {
    return translateFinding(row);
  } catch {
    return row.detail;
  }
};
