import { createSignal } from 'solid-js';

export type Language = 'ru' | 'en';
const storageKey = 'asset-review.language';

/**
 * The source labels are also the English translations. Keep runtime names outside this dictionary.
 *
 * Исходные подписи служат английским переводом. Имена из экспорта остаются за пределами словаря.
 */
const russian = {
  'Compare': 'Сравнить',
  'Compare versions': 'Сравнение версий',
  'Previous': 'Прежняя',
  'Current': 'Текущая',
  'Open the earlier report for changes and comments, or its folder for synchronized playback. You can add both.': 'Выберите прежний отчёт для сверки изменений и комментариев или папку для синхронного просмотра. Можно добавить и то и другое.',
  'Previous report.json': 'Прежний report.json',
  'Previous folder': 'Прежняя папка',
  'Checking files…': 'Проверяю файлы…',
  'Clear comparison': 'Сбросить сравнение',
  'Cannot read the previous version. Select an export folder or its report.json.': 'Не удалось прочитать прежнюю версию. Выберите папку экспорта или её report.json.',
  'The folder and report differ. Clear the comparison to choose another version.': 'Папка и отчёт относятся к разным поставкам. Чтобы выбрать другую версию, сбросьте сравнение.',
  'Add the previous folder to play both versions.': 'Добавьте прежнюю папку, чтобы воспроизвести обе версии.',
  'B': 'Б',
  'KiB': 'КиБ',
  'File size': 'Объём файлов',
  'Atlas memory · RGBA8': 'Оценка памяти атласов · RGBA8',
  'Files': 'Файлы',
  'Previous comments': 'Прежние комментарии',
  'Preview': 'Просмотр',
  'Changes only': 'Только изменения',
  'No file changes': 'Состав и содержимое файлов не изменились',
  'No API changes': 'Публичный API не изменился',
  'No previous comments': 'В прежнем отчёте нет комментариев',
  'The current delivery is partial. Missing files may still exist.': 'Текущая поставка неполная. Отсутствие файла ещё не означает, что его удалили.',
  'Present': 'Есть',
  'Missing': 'Отсутствует',
  'Added': 'Добавлено',
  'Removed': 'Удалено',
  'Moved': 'Перенесено',
  'Modified': 'Изменено',
  'Replaced': 'Заменено',
  'Variant': 'Вариант',
  'Open current': 'Открыть',
  'Open current frame': 'К кадру в текущей версии',
  'Overlay': 'Наложение',
  'Opacity': 'Непрозрачность',
  'Relative time': 'По доле клипа',
  'Different durations': 'Длительность различается',
  'No counterpart': 'Нет пары',
  'Clip or skin missing': 'Нет клипа или скина',
  'No animations to compare': 'Нет анимаций для сравнения',
  'Playback position': 'Позиция воспроизведения',
  'User guide': 'Справка',
  'Share': 'Поделиться',
  'Share PDF': 'Поделиться PDF',
  'Preparing file…': 'Подготовка файла…',
  'Download file': 'Скачать файл',
  'Copy image': 'Скопировать изображение',
  'Could not prepare the file.': 'Не удалось подготовить файл.',
  'The PDF includes the checks and all saved frame notes and screenshots.': 'В PDF войдут результаты проверки, все сохранённые замечания и снимки.',
  'Choose Telegram in the share menu. If it is missing, download the file and attach it in the chat.': 'Выберите Telegram в меню «Поделиться». Если его нет в списке, скачайте файл и прикрепите его в чате.',
  'To send via Telegram, download the file and attach it in the chat.': 'Чтобы отправить в Telegram, скачайте файл и прикрепите его в чате.',
  'Sharing failed. Download the file and attach it to your message.': 'Не удалось открыть меню отправки. Скачайте файл и прикрепите его к сообщению.',
  'Could not copy the image. Download the file instead.': 'Не удалось скопировать изображение. Скачайте файл.',
  'Previous frame': 'Предыдущий кадр',
  'Next frame': 'Следующий кадр',
  'Events': 'События',
  'Frame notes': 'Замечания',
  'Capture frame': 'Отметить кадр',
  'Review a frame': 'Проверка кадра',
  'Save note': 'Сохранить',
  'Decision': 'Решение',
  'Comments': 'Комментарии',
  'Issue': 'Расхождение',
  'Verified': 'Проверено',
  'Comment': 'Комментарий',
  'What did you see? What needs clarification?': 'Что видно на кадре? Что нужно уточнить?',
  'Open frame': 'К кадру',
  'Edit': 'Изменить',
  'Delete': 'Удалить',
  'Delete this note and screenshot?': 'Удалить замечание и снимок?',
  'Discard unsaved notes?': 'Есть несохранённые замечания. Продолжить без сохранения?',
  'Close': 'Закрыть',
  'Import report': 'Открыть отчёт',
  'Save JSON': 'Сохранить JSON',
  'Markdown + PNG': 'Markdown + PNG',
  'Print / PDF': 'Печать / PDF',
  'Select a frame using the camera above the preview.': 'Нажмите на камеру над областью просмотра, чтобы отметить кадр.',
  'Save JSON to reopen these notes with the same files.': 'Сохраните JSON, чтобы открыть замечания вместе с теми же файлами.',
  'Replace current notes with the imported notes?': 'Заменить текущие замечания импортированными?',
  'Report belongs to a different delivery.': 'Отчёт относится к другой версии поставки.',
  'Invalid visual report.': 'Не удалось прочитать замечания. Проверьте формат отчёта и данные кадров.',
  'Could not export the report.': 'Не удалось выгрузить отчёт.',
  'Could not capture the frame.': 'Не удалось сохранить снимок кадра.',
  'Frame unavailable in this export.': 'Кадр недоступен в этом экспорте.',
  'Retry': 'Повторить',
  'Snapshot': 'Версия',
  'Print and Markdown summaries use Russian.': 'Сводки для печати и Markdown формируются на русском.',
  'Discard this draft?': 'Закрыть без сохранения изменений?',
  'Language': 'Язык',
  'Open folder': 'Открыть папку',
  'Open files': 'Открыть файлы',
  'Local files': 'Локальные файлы',
  'Load config or ReviewOptions JSON': 'Загрузить JSON с настройками или параметрами проверки',
  'Options': 'Настройки',
  'Clear options': 'Сбросить настройки',
  'Cancel': 'Отменить',
  'Run checks': 'Проверить',
  'Assets': 'Ассеты',
  'Inspector': 'Инспектор',
  'Results': 'Результаты',
  'Background': 'Цвет фона',
  'Take a screenshot and add a comment': 'Сделать снимок кадра и добавить комментарий',
  'Show checkerboard': 'Показать шахматный фон',
  'Hide checkerboard': 'Скрыть шахматный фон',
  'Exit fullscreen': 'Выйти из полноэкранного режима',
  'Zoom out': 'Уменьшить',
  'Reset zoom to 100%': 'Вернуть масштаб 100%',
  'Zoom in': 'Увеличить',
  'Fit': 'Вписать в окно',
  'Fullscreen': 'Во весь экран',
  'Opening export…': 'Открываем экспорт…',
  'Drop a Spine export here': 'Перетащите сюда экспорт Spine',
  'Open a folder or drop the skeleton, atlas and PNG files.': 'Откройте папку или перетащите вместе скелет, атлас и текстуры PNG.',
  'Files stay on your device': 'Файлы остаются на вашем устройстве',
  'Preview unavailable': 'Не удалось открыть ассет',
  'Drop to open': 'Отпустите, чтобы открыть',
  'MiB': 'МиБ',
  's': 'с',
  'RGBA8 estimate': 'Память (RGBA8)',
  '4 bytes per pixel, excluding mipmaps and driver overhead': 'Оценка по 4 байта на пиксель без учёта дополнительных уровней текстур и затрат драйвера',
  'Size': 'Размер файлов',
  'Clips': 'Клипы',
  'Setup pose only': 'Только исходная поза',
  'Skin': 'Скин',
  'Public API': 'Публичный API',
  'Copy': 'Скопировать',
  'Copied': 'Скопировано',
  'Select the name to copy it manually.': 'Выделите имя и скопируйте его вручную.',
  'Go to start': 'В начало',
  'Pause': 'Пауза',
  'Play': 'Воспроизвести',
  'Restart': 'Запустить заново',
  'Enable looping': 'Включить повтор',
  'Disable looping': 'Отключить повтор',
  'Speed': 'Скорость',
  'Time': 'Время',
  'Search assets': 'Поиск ассетов',
  'No matches': 'Ничего не найдено',
  'Problems': 'Проблемы',
  'Unverified': 'Не проверено',
  'Passed': 'Пройдено',
  'N/A': 'Неприменимо',
  'Suggestions': 'Рекомендации',
  'Selected + global': 'Ассет и общие замечания',
  'Download report.json': 'Скачать report.json',
  'Report': 'Отчёт',
  'Hide results': 'Скрыть результаты',
  'Checking the delivery…': 'Проверяем поставку…',
  'Run checks to review the entire delivery.': 'Нажмите «Проверить», чтобы проверить всю поставку.',
  'JSON timeline similarities only. Confirm visually before changing an export.': 'Совпадения найдены по дорожкам в JSON. Перед изменением экспорта сравните анимации визуально.',
  'No matching groups.': 'Похожих клипов не найдено.',
  'No results in this category.': 'В этой категории нет результатов.',
  'Delivery': 'Вся поставка',
  'Use lowercase names without spaces': 'Используйте строчные буквы без пробелов',
  'Resize left': 'Изменить ширину панели ассетов',
  'Resize right': 'Изменить ширину инспектора',
  'Resize bottom': 'Изменить высоту панели результатов',
  'Playback load test': 'Проверка производительности',
  'Loop at 1× with shared textures. Baseline, typical and peak counts. Each runs for 3 s after 1 s warm-up.': 'Укажите, сколько копий анимации видно в игре обычно и на пике. Сначала проверим одну копию, затем оба варианта. Скорость 1×, текстуры общие. Каждый раз — 1 с прогрева и 3 с замера.',
  'Typical': 'Обычно',
  'Peak': 'На пике',
  'Enter a whole number of copies from 1 to {max}.': 'Введите целое число копий от 1 до {max}.',
  'Running this many copies may freeze the tab.': 'При таком количестве копий вкладка может зависнуть.',
  'Peak must be at least the typical count.': 'Значение «На пике» должно быть не меньше, чем «Обычно».',
  'Stagger starts': 'Запуск со сдвигом',
  'Measure FPS': 'Измерить FPS',
  'staggered': 'со сдвигом',
  'simultaneous': 'одновременно',
  'Copies': 'Копий',
  'p50 ms': 'p50, мс',
  'p95 ms': 'p95, мс',
  'Save measurements': 'Сохранить замеры',
  'FPS is frames per second. p50 and p95 show the frame time that 50% and 95% of frames stayed within.': 'FPS — число кадров в секунду. p50 и p95 показывают, за какое время успели отрисоваться 50% и 95% кадров соответственно.',
  'Start all copies together or at different points in the clip.': 'При запуске со сдвигом копии начинают воспроизведение с разных моментов клипа.',
  'clip': 'клип',
  'skin': 'скин',
  'slot': 'слот',
  'event': 'событие',
  'attachment': 'вложение',
  'bone': 'кость',
  'constraint': 'ограничение',
  'file': 'файл',
  'folder': 'папка',
} as const;

/**
 * Storage may be disabled for local previews. Language switching still works for the session.
 *
 * При запрете локального хранилища язык можно менять до перезагрузки страницы.
 */
const initialLanguage = (): Language => {
  if (typeof window === 'undefined') return 'ru';
  try {
    return localStorage.getItem(storageKey) === 'en' ? 'en' : 'ru';
  } catch {
    return 'ru';
  }
};

const [language, change] = createSignal(initialLanguage());
export { language };

export const setLanguage = (value: Language) => {
  change(value);
  if (typeof document !== 'undefined') document.documentElement.lang = value;
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey, value);
  } catch {
    // The in-memory setting remains active.
  }
};

export const t = (label: keyof typeof russian) => language() === 'ru' ? russian[label] : label;

export const numberText = (value: number, digits?: number) => {
  const text = digits === undefined ? String(value) : value.toFixed(digits);
  return language() === 'ru' ? text.replace('.', ',') : text;
};
