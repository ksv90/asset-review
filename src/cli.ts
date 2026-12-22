import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { readNotes } from './core/visual.ts';
import { runReview } from './core/index.ts';
import { save } from './node/output.ts';
import { message } from './core/report.ts';
import { inventory } from './node/files.ts';

/**
 * Command syntax shared by help and invalid argument diagnostics.
 *
 * Синтаксис команды для справки и сообщений об ошибках аргументов.
 */
const usage = 'pnpm review <folder> [--out <new-folder>] [--config <json>] [--previous <report.json>] ' +
  '[--listing <json> [--prefix <path/>]] [--reskin <json>] [--visual <report.json>] [--pdf <chrome-executable>] [--strict]';

/**
 * Reads a UTF-8 document with an optional leading byte order mark.
 *
 * Читает документ UTF-8 с необязательной меткой порядка байтов в начале.
 */
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));

/**
 * Runs one CLI review. Sends the summary to stderr and JSON to stdout unless an output folder is
 * supplied. Command errors propagate to the exit-code handler.
 *
 * Запускает проверку из терминала. Выводит сводку в stderr, а JSON в stdout, если не задана папка
 * отчёта. Ошибки команды передаёт обработчику кода завершения.
 */
const run = () => {
  const string = { type: 'string' } as const;
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      out: string, config: string, previous: string, listing: string, prefix: string, reskin: string, visual: string, pdf: string,
      strict: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }
  if (positionals.length !== 1 || values.pdf && !values.out || values.prefix && !values.listing) throw new Error(usage);
  const folder = positionals[0];
  const report = runReview(inventory(folder), {
    config: values.config ? json(values.config) : undefined,
    previous: values.previous ? json(values.previous) : undefined,
    listing: values.listing ? json(values.listing) : undefined,
    prefix: values.prefix, donor: values.reskin ? json(values.reskin) : undefined,
  });
  if (values.visual) report.visual = readNotes(report, json(values.visual));
  const failed = report.results.filter(r => r.status === 'mismatch');
  const pending = report.results.filter(r => r.status === 'unverified');
  if (values.out) {
    save(folder, values.out, report, values.pdf);
    console.log('Report:', values.out);
  } else console.log(JSON.stringify(report, null, 2));
  console.error(report.animations.length, 'exports,', failed.length, 'mismatches,', pending.length, 'unverified');
  return failed.length || (values.strict && pending.length) ? 1 : 0;
};

try {
  process.exitCode = run();
} catch (error) {
  console.error(message(error));
  process.exitCode = 2;
}
