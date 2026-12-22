import { createSignal } from 'solid-js';

export type Language = 'ru' | 'en';
const storageKey = 'asset-review.language';

/**
 * The source labels are also the English translations. Keep runtime names outside this dictionary.
 *
 * Исходные подписи служат английским переводом. Имена из экспорта остаются за пределами словаря.
 */
const russian = {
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
  'Checkerboard': 'Шахматный фон',
  'Zoom out': 'Уменьшить',
  'Actual size': 'Исходный размер',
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
  'Loop': 'Зациклить',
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
