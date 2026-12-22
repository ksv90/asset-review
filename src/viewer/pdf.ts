import pdfMake from 'pdfmake/build/pdfmake';
import fonts from 'pdfmake/build/vfs_fonts';
import type { Content } from 'pdfmake/interfaces';
import type { Report } from '../core/index.ts';
import { summarize } from '../core/format.ts';

pdfMake.addVirtualFileSystem(fonts);

const wrap = (text: string) => text.replace(/(\S{40})(?=\S)/gu, '$1\u200b');

/**
 * Creates the complete report locally, with embedded fonts and screenshots.
 *
 * Собирает полный отчёт на устройстве, встраивая шрифты и снимки.
 */
export const reportFile = async (report: Report) => {
  const { title, info, counts, labels, scope, items, url } = summarize(report);
  const accent = '#006e68';
  const content: Content[] = [
    { text: info, color: accent },
    { text: title, fontSize: 21, bold: true, margin: [0, 8, 0, 14] },
    { columns: counts.map((value, i) => ({
      stack: [{ text: String(value), fontSize: 17, bold: true }, labels[i]],
      color: i === 2 && value ? '#a33131' : '#22446a',
    })) },
    { text: scope, margin: [0, 12, 0, 0] },
  ];
  for (const item of items) {
    if (item.kind === 'section') {
      content.push({ text: item.text, fontSize: 15, bold: true, margin: [0, 18, 0, 4] });
    } else if (item.kind === 'row') {
      content.push({ text: [{ text: item.id, bold: true, color: accent }, '    ' + wrap(item.name)], margin: [0, 9, 0, 3] },
        { text: wrap(item.details), color: '#374864' });
    } else {
      content.push({ text: item.title, bold: true, color: accent, margin: [0, 10, 0, 4] },
        { text: wrap(item.context), fontSize: 9 }, { text: wrap(item.note.note), margin: [0, 6, 0, 6] },
        { stack: [
          { image: item.note.image, fit: [495, 330] },
          { text: item.note.id + ' · ' + wrap(item.context), fontSize: 9, color: accent, margin: [0, 5, 0, 0] },
        ], alignment: 'center', unbreakable: true });
    }
  }
  content.push({ text: 'Контракт передачи Spine', link: url, color: accent, margin: [0, 20, 0, 0] });
  const blob = await pdfMake.createPdf({
    info: { title }, content, pageSize: 'A4', pageMargins: [48, 44, 48, 44],
    defaultStyle: { fontSize: 10, lineHeight: 1.2, color: '#1b304b' },
    footer: (page, total) => ({ text: page + ' / ' + total, alignment: 'center', color: '#62728a', fontSize: 9 }),
  }).getBlob();
  return new File([blob], 'asset-review-' + report.snapshot.slice(0, 12) + '.pdf', { type: 'application/pdf' });
};
