import type { Revision } from './schemas/revision.ts';
import type { Report } from './compare.ts';
import { visualSchema, type FrameNote } from './schemas/visual.ts';

/**
 * Validates the delivery identity and the playable context before replacing any notes.
 *
 * Проверяет идентификатор поставки и контекст кадра до замены замечаний.
 */
export const readNotes = (report: Pick<Revision, 'snapshot' | 'files' | 'animations'>, input: unknown): FrameNote[] => {
  const data = visualSchema.parse(input);
  if (report.snapshot !== data.snapshot) throw new Error('Different delivery snapshot');
  for (const note of data.visual) {
    const asset = report.animations.find(item => item.file === note.file);
    const image = /\.png$/i.test(note.file) && report.files.some(file => file.path === note.file);
    const clip = asset?.clips?.find(item => item.name === note.clip);
    if ((!asset && !image) || (note.clip && asset?.clips && !clip) ||
        (clip && note.time > clip.duration) || (!note.clip && note.time !== 0) ||
        (image && (note.clip || note.skin))) {
      throw new Error('Invalid frame context: ' + note.id);
    }
  }
  return data.visual;
};

/**
 * Uses a validated finding ID rather than a user-supplied filename for every PNG.
 *
 * Именует PNG проверенным кодом замечания, исключая пользовательские пути.
 */
export const framePath = (note: FrameNote) => 'frames/' + note.id + '.png';

/**
 * Supplies binary companions for relative Markdown links in CLI and browser downloads.
 *
 * Готовит бинарные файлы для относительных ссылок Markdown в CLI и браузере.
 */
export const frameImages = (report: Report) => {
  const result = new Map<string, Uint8Array>();
  if (report.visual?.length) {
    for (const note of readNotes(report, report)) {
      const binary = atob(note.image.split(',')[1]);
      result.set(framePath(note), Uint8Array.from(binary, char => char.charCodeAt(0)));
    }
  }
  return result;
};
