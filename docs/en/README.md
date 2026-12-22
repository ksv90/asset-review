# Asset Review

[Русский](../ru/README.md)

Asset Review checks game assets before integration. The initial Spine checks
use synthetic data in memory. Visual playback is outside
this version.

Use Node.js 24 or newer and pnpm 10.26.2. From the repository root run

```sh
pnpm install --frozen-lockfile
pnpm check
```

Run `pnpm test` for tests alone. [Examples](../../test/public-api.test.ts)
show the input to [reviewPublicApi](../../src/spine/public-api.ts). Supply
folder and file names as individual path components, mark preview-only examples
and list expected public bindings separately from actual bindings.

The function returns findings for naming (S08), marked or declared bindings
(S09) and missing bindings (S10). An empty list covers only those checks.

See the [Spine handoff contract](https://game-docs.globo-games-4716.chatgpt.site/en/development/spine-handoff)
and [acceptance workflow](https://game-docs.globo-games-4716.chatgpt.site/en/workflows/asset-review).

[Atlas tests](../../test/atlas.test.ts) exercise exact page paths, PNG decoding
and rotated region bounds (S02–S04) with Spine Core 4.2.120.

[Delivery review](../../src/review.ts) scans a local folder of Spine 4.2 JSON,
atlas and PNG exports. [Runtime tests](../../test/review.test.ts) use synthetic
exports to check attachment paths, sequences, playback and events without
rendering. The runtime dependency is subject to its [Spine Runtimes license](https://esotericsoftware.com/spine-runtimes-license).

[Comparison](../../src/compare.ts) accepts an earlier snapshot, optional cloud listing
and donor map. [Tests](../../test/compare.test.ts) cover D01–D07, including
partial deliveries and a previous readable API after a loading failure.
