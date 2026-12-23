import type { Revision } from '../core/schemas/revision.ts';
import { differences, readRevision } from './revisions.ts';
import { reviewBlobs, type ReviewOptions } from '../browser.ts';
import { suggestions } from './suggestions.ts';

/**
 * Previous report or local folder used to establish a baseline.
 *
 * Прежний отчёт или локальная папка для сравнения версий.
 */
export type Input = { report: File } | { files: Map<string, File>; config: ReviewOptions['config'] };
/**
 * Current delivery with optional metadata from the previous revision.
 *
 * Текущая поставка и необязательные данные предыдущей версии.
 */
export type Request = { files: Map<string, File>; options: ReviewOptions; previous?: Revision };

/**
 * Keep decoding and comparison off the rendering thread. Suggestions never change the report.
 *
 * Декодирует и сравнивает вне потока отрисовки. Рекомендации не меняют отчёт.
 */
self.onmessage = async ({ data }: MessageEvent<Request | Input>) => {
  if (!('options' in data)) {
    try {
      const input = 'report' in data ? JSON.parse(await data.report.text())
        : await reviewBlobs(data.files, { config: data.config });
      self.postMessage(readRevision(input));
    } catch {
      self.postMessage(null);
    }
    return;
  }
  try {
    const report = await reviewBlobs(data.files, data.previous ? { ...data.options, previous: data.previous } : data.options);
    const hints = await suggestions(data.files);
    self.postMessage({ report, hints, diff: data.previous && differences(data.previous, report) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
