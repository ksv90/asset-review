import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { compareDelivery, listingSchema, reskinSchema, snapshotSchema } from './compare.ts';
import { configSchema } from './config.ts';
import { save } from './output.ts';
import { message } from './report.ts';
import { review } from './review.ts';

const usage = 'pnpm review <folder> [--out <new-folder>] [--config <json>] [--previous <report.json>] ' +
  '[--listing <json> [--prefix <path/>]] [--reskin <json>] [--pdf <chrome-executable>] [--strict]';
const json = (path: string) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const run = () => {
  const string = { type: 'string' } as const;
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      out: string, config: string, previous: string, listing: string, prefix: string, reskin: string, pdf: string,
      strict: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }
  if (positionals.length !== 1 || values.pdf && !values.out || values.prefix && !values.listing) throw new Error(usage);
  const folder = positionals[0];
  const config = configSchema.parse(values.config ? json(values.config) : {});
  const reference = {
    previous: values.previous ? snapshotSchema.parse(json(values.previous)) : undefined,
    listing: values.listing ? listingSchema.parse(json(values.listing)) : undefined,
    prefix: values.prefix, donor: values.reskin ? reskinSchema.parse(json(values.reskin)) : undefined,
  };
  const report = compareDelivery(review(folder, config), reference);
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
