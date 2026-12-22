import type { FrameNote } from '../core/schemas/visual.ts';

/**
 * Wraps text without cutting long filenames or comments without spaces.
 *
 * Переносит длинные пути и комментарии без пробелов, сохраняя текст целиком.
 */
export const wrapLines = (text: string, fits: (line: string) => boolean) => {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.split(/(\s+)/)) {
      if (line && !fits(line + word)) {
        lines.push(line.trimEnd());
        line = '';
      }
      if (!line && !word.trim()) continue;
      for (const char of word) {
        if (!fits(line + char) && line) {
          lines.push(line);
          line = '';
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
};

/**
 * Embeds the comment in the PNG because share targets may discard file captions.
 *
 * Встраивает комментарий в PNG, поскольку приложение получателя может отбросить подпись файла.
 */
export const frameFile = async (note: FrameNote, heading: string, context: string) => {
  if (!note.note) {
    const bytes = Uint8Array.from(atob(note.image.split(',')[1]), char => char.charCodeAt(0));
    return new File([bytes], note.id + '.png', { type: 'image/png' });
  }
  const image = new Image();
  image.src = note.image;
  await image.decode();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const width = Math.max(1080, Math.min(image.naturalWidth, 2048));
  const height = Math.min(1800, Math.round(width * image.naturalHeight / image.naturalWidth));
  const lines: { text: string; size: number; color: string }[] = [];
  const add = (text: string, size: number, color: string) => {
    ctx.font = size + 'px sans-serif';
    for (const line of wrapLines(text, value => ctx.measureText(value).width <= width - 80)) {
      lines.push({ text: line, size, color });
    }
  };
  add(heading, 26, '#a7b9ff');
  add(context, 24, '#c0c8d9');
  add(note.note.replace(/\n{3,}/g, '\n\n'), 32, '#ffffff');
  canvas.width = width;
  canvas.height = height + 60 + lines.reduce((sum, line) => sum + line.size + 12, 0);
  ctx.fillStyle = '#171b25';
  ctx.fillRect(0, 0, width, canvas.height);
  const w = height * image.naturalWidth / image.naturalHeight;
  ctx.drawImage(image, (width - w) / 2, 0, w, height);
  let y = height + 30;
  ctx.textBaseline = 'top';
  for (const line of lines) {
    ctx.font = line.size + 'px sans-serif';
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, 40, y);
    y += line.size + 12;
  }
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    blob => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png'));
  return new File([png], note.id + '.png', { type: png.type });
};
