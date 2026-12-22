import { reviewBlobs, type ReviewOptions } from '../browser.ts';
import { suggestions } from './suggestions.ts';

export type Request = { files: Map<string, File>; options: ReviewOptions };

/**
 * Keep decoding and comparison off the rendering thread. Suggestions never change the report.
 *
 * Декодирует и сравнивает вне потока отрисовки. Рекомендации не меняют отчёт.
 */
self.onmessage = async ({ data }: MessageEvent<Request>) => {
  try {
    const report = await reviewBlobs(data.files, data.options);
    const hints = await suggestions(data.files);
    self.postMessage({ report, hints });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  }
};
