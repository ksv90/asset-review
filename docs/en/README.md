# Asset Review

[Русский](../ru/README.md)

Inspect trusted local Spine 4.2 exports before game integration. Asset Review
checks the delivery, samples playback in Spine Core 4.2.121 and compares
snapshots. It runs offline and leaves source files unchanged. Visual review
is still required to assess rendering and artistic intent.

## First run

Use Node.js 24+ and pnpm 10.26.2. From the repository root, run the following
commands with your export directory in place of `./exports`.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm review ./exports --out ./reports/first
```

Open `reports/first/report.html` for the Russian summary. Keep
`report.json` for the next comparison. Exit code 1 can mean a completed
review with findings. Use a new output directory for each run.

## Preview one animation

After installing dependencies, run `pnpm dev` and open the local Vite URL.
Select the export folder or drop a JSON or SKEL file with its same-stem atlas
and PNG pages. Use a folder for nested paths. You can also open a single PNG.
Files stay on your device.

Select a clip and skin in the inspector. Seeking pauses playback. Drag to pan
and use the wheel to zoom. **Fit** frames the current pose. Switching clips
or skins preserves the camera. Run `pnpm build` to build into `dist/viewer/`.

## Review a folder

Use **RU / EN** to switch languages. The browser remembers your choice. Open
the delivery root and select an asset in the tree. **Options** accepts a
separate configuration or ReviewOptions JSON file. Paths are relative to
the selected folder. Load options again when switching deliveries.

**Run checks** runs the engine in a Web Worker for the whole folder. Filtering
by selection keeps global findings visible. Click a result to open its linked
export. **Report** saves report.json for the next comparison. The interface
language does not change report data.

Suggestions based on similar JSON timelines require visual inspection.
The inspector lets you copy public names and measure FPS and frame times
for one copy, typical and peak loads. Compare runs on the same device with
identical settings and confirm the result in the game.

## Guides

- [CLI and input files](usage.md) covers scenarios, cloud listings, reskins and PDF export.
- [Checks and results](checks.md) explains status codes, S01–S10, R01–R05, D01–D07 and diagnostic limits.
- [Developer guide](api.md) covers the shared engine, Node.js, browser workers and tests.
- [Roadmap](roadmap.md) outlines the planned viewer, visual review and scene tools.

## Shared requirements

Use the [handoff contract](https://game-docs.globo-games-4716.chatgpt.site/en/development/spine-handoff),
[asset maps](https://game-docs.globo-games-4716.chatgpt.site/en/development/asset-maps)
and [acceptance workflow](https://game-docs.globo-games-4716.chatgpt.site/en/workflows/asset-review)
for the project review. The Spine Runtimes license is included with the dependency.
