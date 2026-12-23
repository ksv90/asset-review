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

Spine animations open paused at 100% zoom, centered on the first pose.
Standalone PNGs fit the window. The **User guide** button beside RU / EN
opens help in the selected language in a new tab.
Select a clip to start playback. Choose a skin in the inspector. Seeking, stepping a frame or clicking an event pauses playback.
Hover over a control or focus it with Tab to see its action. Drag to pan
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

Enter whole counts from 1 to 1000. Peak must be at least the typical count.
Above 100 copies the viewer warns that the tab may freeze. You can still run
the test. The warning threshold is a precaution, not a device rating.

## Review a frame

1. Click the camera above the scene. Choose a decision, enter a comment and
   click **Save note**. The viewer runs checks if it needs a delivery snapshot.
2. Open **Frame notes** and choose **Save JSON** before leaving the page.
   The JSON includes screenshots. **Markdown + PNG** downloads a ZIP with
   relative image links. **Print / PDF** opens the print dialog. Both summaries
   use Russian. Export reports outside the delivery folder.
3. Open the same delivery and use **Frame notes → Import report** to load the
   JSON. Import replaces the current notes and requires a matching snapshot.
   **Open frame** restores the asset, clip, skin, time, background and camera.
   Use the note ID to match the screenshot to the printed report.

## Compare revisions

1. Open the current delivery and click **Compare**. Choose **Previous
   report.json** for changes and saved comments or **Previous folder** for
   synchronized playback. You can add both in either order. The viewer checks
   that their snapshots match.
2. Under **Files**, compare file sizes and estimated RGBA8 atlas memory.
   Shared pages count once. A dash means the estimate is unavailable.
   For a partial delivery set `complete: false` in the configuration before
   comparing to distinguish missing files from confirmed removals.
3. Check **Public API** for changes to names, clip durations and events.
   Enable **Changes only** in the asset list to include animations affected
   by a texture or atlas update even when the skeleton is unchanged.
4. Under **Previous comments**, open the matching frame in the current version
   if available. Earlier decisions stay in the original report. Record a new
   decision through [frame review](#review-a-frame).
5. Under **Preview**, select a variant, clip and skin. Both versions start
   paused with a shared camera and timeline. Choose **Overlay** to adjust the
   opacity of the current version. By default the shorter clip holds its last
   pose. **Relative time** aligns both clips at the same percentage of their
   duration.

Use **Clear comparison** to select another previous delivery.

## Share a frame or report

Click **Share** in the camera dialog or beside a saved note. An empty comment
shares the original PNG. Otherwise the image includes the decision, frame
context and comment. Sharing a draft leaves it unsaved.

Choose **Frame notes → Share PDF** for a Russian report with technical results
and all saved notes and screenshots. The browser generates the file locally.
Check the contents before sharing. Choose **Share** to open the device menu
and select a recipient in Telegram or another app. If file sharing is unavailable
or the receiving app fails, use **Copy image** where supported or **Download file**.

## Publish the viewer

Publish a GitHub release with a tag such as `v1.2.3` on a reviewed commit
from `main`. The [workflow](../../.github/workflows/deploy.yml) runs on
publication, including pre-releases. Merges, tags alone and drafts do not
update the viewer.

After `pnpm check` and `pnpm build`, both deployment jobs use the same
archive of `dist/viewer`. Check [GitHub Pages](https://ksv90.github.io/asset-review/)
and [Sites](https://asset-review.globo-games-4716.chatgpt.site/) separately.
If one job fails, retry it in Actions within the seven-day artifact retention
window. Check for a newer release before retrying.

The `ASSET_REVIEW_RELEASE_TOKEN` secret in the `asset-review-sites` environment
must match the handler's `RELEASE_TOKEN` secret. To rotate it, update both
and redeploy the handler. Sites switches the entry page after writing all
files. Update both the output check and Sites handler before adding formats
beyond HTML, JS and CSS.

## Guides

- [CLI and input files](usage.md) covers scenarios, cloud listings, reskins and PDF export.
- [Checks and results](checks.md) explains status codes, S01–S10, R01–R05, D01–D07 and diagnostic limits.
- [Developer guide](api.md) covers the shared engine, Node.js, browser workers and tests.
- [Roadmap](roadmap.md) covers the four stages of asset review.

## Shared requirements

Use the [handoff contract](https://game-docs.globo-games-4716.chatgpt.site/en/development/spine-handoff),
[asset maps](https://game-docs.globo-games-4716.chatgpt.site/en/development/asset-maps)
and [acceptance workflow](https://game-docs.globo-games-4716.chatgpt.site/en/workflows/asset-review)
for the project review. The Spine Runtimes license is included with the dependency.
