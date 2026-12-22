import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Report } from '../core/compare.ts';
import { documents } from '../core/format.ts';

const printPdf = (folder: string, chrome: string) => {
  if (!isAbsolute(chrome)) throw new Error('Pass an absolute Chrome executable path');
  const profile = mkdtempSync(join(tmpdir(), 'asset-review-'));
  const pdf = join(folder, 'report.pdf');
  try {
    execFileSync(chrome, ['--headless', '--disable-background-networking', '--no-first-run',
      '--user-data-dir=' + profile, '--no-pdf-header-footer', '--print-to-pdf=' + pdf,
      pathToFileURL(join(folder, 'report.html')).href], { timeout: 60000, stdio: 'pipe' });
    if (!readFileSync(pdf).subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new Error('Invalid PDF');
  } finally {
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
};

export const save = (input: string, output: string, report: Report, chrome?: string) => {
  const folder = resolve(output);
  if (existsSync(folder)) throw new Error('Use a new output folder: ' + folder);
  let parent = folder;
  while (!existsSync(parent)) parent = dirname(parent);
  const path = relative(realpathSync(input), realpathSync(parent));
  if (path !== '..' && !path.startsWith('..' + sep) && !isAbsolute(path)) {
    throw new Error('Output must be outside the delivery');
  }
  mkdirSync(dirname(folder), { recursive: true });
  mkdirSync(folder);
  for (const [file, text] of documents(report)) writeFileSync(join(folder, file), text, { flag: 'wx' });
  if (chrome) printPdf(folder, chrome);
};
