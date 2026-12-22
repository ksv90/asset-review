import type { Report } from '../core/index.ts';

/**
 * Starts a local download and releases its temporary URL after the browser takes ownership.
 *
 * Запускает локальную загрузку и освобождает временный адрес после передачи файла браузеру.
 */
export const download = (name: string, blob: Blob) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

/**
 * Downloads the complete report with embedded frame evidence for later import.
 *
 * Скачивает полный отчёт со снимками кадров для последующего импорта.
 */
export const saveReport = (report: Report) => {
  download('report.json', new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }));
};

/**
 * Preserves relative links between the editable Markdown and its PNG files.
 *
 * Сохраняет относительные ссылки между редактируемым Markdown и файлами PNG.
 */
export const saveArchive = async (report: Report) => {
  const [{ strToU8, zipSync }, { format }, { frameImages }] = await Promise.all([
    import('fflate'), import('../core/format.ts'), import('../core/visual.ts'),
  ]);
  const files = { 'report.md': strToU8(format(report).markdown), ...Object.fromEntries(frameImages(report)) };
  const bytes = zipSync(files, { level: 0 });
  download('review.zip', new Blob([new Uint8Array(bytes)], { type: 'application/zip' }));
};

/**
 * Prints the same offline HTML as the CLI after all embedded screenshots have decoded.
 *
 * Печатает тот же автономный HTML, что и CLI, после декодирования всех снимков.
 */
export const printReport = async (report: Report) => {
  const { format } = await import('../core/format.ts');
  const frame = document.createElement('iframe');
  frame.title = 'report.pdf';
  frame.style.cssText = 'position:fixed;left:-200vw;top:0;width:210mm;height:297mm;border:0';
  try {
    const loaded = new Promise<void>(resolve => { frame.onload = () => resolve(); });
    frame.srcdoc = format(report).html;
    document.body.append(frame);
    await loaded;
    const page = frame.contentWindow!;
    await Promise.all(Array.from(page.document.images, image => image.decode()));
    await page.document.fonts.ready;
    page.print();
  } finally {
    frame.remove();
  }
};
