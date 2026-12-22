# Developer guide

[Overview](README.md) · [Русский](../ru/api.md)

## Entry points

| Module | Responsibility |
| --- | --- |
| [Core](../../src/core/index.ts) | Validates inputs, runs synchronous checks and compares deliveries |
| [Browser](../../src/browser.ts) | Converts relative path and Blob pairs to bytes and exposes the report formatters |
| [CLI](../../src/cli.ts) | Parses arguments, reads JSON, selects the destination and returns an exit code |
| [Disk inventory](../../src/node/files.ts) | Enumerates local files and supplies synchronous reads |
| [Disk output](../../src/node/output.ts) | Creates the output folder, writes text and optionally prints through Chrome |

## Review in memory

Run this example from the repository root using Node.js 24 in module mode.
It builds a synthetic export and compares it with itself. Expect an empty
mismatch list, followed by the summary with open checks.

```ts
import { documents, fromMemory, runReview } from './src/core/index.ts';
import { encode } from 'fast-png';

const text = new TextEncoder();
const skeleton = {
  skeleton: { spine: '4.2.43' },
  bones: [{ name: 'root' }],
  animations: { idle: {} },
};
const input = fromMemory([
  ['a.json', text.encode(JSON.stringify(skeleton))],
  ['a.atlas', text.encode('a.png\nsize:1,1\npixel\nbounds:0,0,1,1\n')],
  ['a.png', encode({ width: 1, height: 1, data: new Uint8Array(4) })],
]);
const first = runReview(input);
const next = runReview(input, { previous: first });
console.log(next.results.filter(row => row.status === 'mismatch'));
console.log(documents(next).get('report.md'));
```

[File entries](../../src/core/files.ts) are pairs of relative paths and
`Uint8Array` values. Use forward slashes and preserve case. Absolute paths,
empty segments, backslashes, `.`, `..` and duplicates are rejected.
Keep byte arrays unchanged. The reader checks their digest again on access.
The snapshot hashes the ordered file inventory, including paths, lengths
and SHA-256 values. Options and review outcomes are outside this digest.

`runReview(input, options)` takes a `Delivery` and optional `ReviewOptions`.
Pass parsed JSON values for `config`, `previous`, `listing` and `donor`.
The optional `prefix` string requires a listing. See [input examples](usage.md).
Invalid options or duplicate keys can throw. Asset findings normally arrive
in `Report.results`. Read all matching rows, including multiple rows for a
single file and check. See [result fields and codes](checks.md).

## Browser and workers

Run `pnpm build:browser` to bundle the ES2024 module `dist/asset-review.js`.
Serve it next to a module worker. The worker below expects `entries` as
an array of relative path and `File` or `Blob` pairs and optional `options`.

```js
import { reviewBlobs } from './asset-review.js';

self.onmessage = async ({ data }) => {
  try {
    const report = await reviewBlobs(data.entries, data.options);
    self.postMessage({ report });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
```

Keep subdirectories when preparing paths. A bare filename loses that context.
The adapter holds the delivery in memory, reads blobs asynchronously and
runs CPU work synchronously. A failed blob read rejects the promise.
Use a worker to keep the interface responsive and release input references
once the review is complete.

Both entry points export [formatters](../../src/core/format.ts).
`format(report)` returns `{ markdown, html }`.
`documents(report)` returns a `Map<string, string>` of output names and text.
The CLI prints HTML through the Node adapter. The viewer loads its
[PDF generator](../../src/viewer/pdf.ts) on demand for sharing. Both use
the same summary, finding IDs and frame captions.

## Internal flow

1. [Review](../../src/core/review.ts) indexes [atlases](../../src/core/spine/atlas.ts)
   before visiting skeletons. JSON is inspected directly. The
   [binary reader](../../src/core/spine/binary.ts) projects decoded data onto
   the same [static checks](../../src/core/spine/skeleton.ts).
2. [Public API checks](../../src/core/spine/public-api.ts) match names and
   bindings. [Playback](../../src/core/spine/playback.ts) records runtime
   observations and clip metadata when prerequisites are available.
3. [Comparison](../../src/core/compare.ts) matches files and variant keys,
   adds delivery observations and returns the full report.
   [Result helpers](../../src/core/report.ts) scope observations to a file or key.

## Verify a change

Run `pnpm check` for project and core type checks plus the full test suite.
The [core configuration](../../tsconfig.core.json) excludes ambient Node types.
Use `pnpm test` for tests alone. The [portability suite](../../test/portable.test.ts)
compares disk, memory and Blob inputs and runs the browser bundle in an
isolated JavaScript context. A real browser run is separate.

For a new rule, cover valid input, a single targeted failure and missing
prerequisites with [synthetic fixtures](../../test/fixture.ts). Check
[CLI behavior](../../test/cli.test.ts) when exit codes or outputs change.
Update the check reference and both language versions of affected examples.
