# Running a delivery review

[Overview](README.md) · [Русский](../ru/usage.md)

## Prepare the input

Point the [CLI](../../src/cli.ts) at one folder. It walks subfolders and treats
every `.json` and `.skel` file as a skeleton. Keep settings, source projects and
reports outside the delivery. Symlinks encountered during traversal, `.git`
and `.DS_Store` are skipped. Other regular files affect the snapshot and naming checks.

A typical export contains `big_win.json`, `big_win.atlas` and every PNG named
in the atlas. Use the exact path and case. Relative page paths start in the
atlas folder. Skeleton and atlas paths in the config start at the delivery root.

## Run and compare

Adapt the [sample configuration](../../examples/config.json) and
[reskin map](../../examples/reskin.json) to your files. Both are optional.

```sh
pnpm review ./exports --config examples/config.json --reskin examples/reskin.json --out ./reports/first
pnpm review ./revised --config examples/config.json --previous ./reports/first/report.json --out ./reports/second
```

Use the full previous `report.json` as the baseline. Pass the config,
listing and donor map again whenever they apply. To write only JSON to
stdout use `node src/cli.ts ./exports`. The summary goes to stderr.
Run `pnpm review --help` for syntax.

| Exit | Meaning |
| --- | --- |
| 0 | No mismatches under the selected policy, or help requested |
| 1 | At least one mismatch, or any unverified check with `--strict` |
| 2 | Invalid arguments, malformed settings, conflicting keys, I/O or printing error |

Read [check results](checks.md) before accepting the delivery. R04 stays
unverified for every skeleton, so strict mode returns 1 even when all
available technical checks pass.

## Configure the export

The [schema](../../src/core/schemas/config.ts) rejects unknown configuration fields.
Specify `source` as a safe descriptive string. It is copied to the report.
Set `runtime` to the exact target version when required. A different value
leaves runtime checks open. Use `complete: false` for a partial delivery.
Missing expected exports then stay open. Checks on supplied files still run.

Each property under `variants` is a relative skeleton path. Files outside
this dictionary are checked with defaults.

| Field | Meaning |
| --- | --- |
| `key` | Unique comparison key, defaulting to the skeleton path. Preserve it across moves |
| `atlas` | Atlas path. Defaults to the skeleton path with extension replaced by `.atlas` |
| `bindings` | Expected objects with `kind` and `name`. Use `slot`, `bone`, `constraint` or `attachment`. Attachments also require `skin` and `slot`. Omission leaves S10 open. An empty list declares no required objects |
| `preview` | Pairs of `kind` and `name` for preview-only clips, events or skins. Excludes these names from S08 and the public name list. Playback still samples them |
| `maxBytes` | Positive integer budget per export. Choose the project limit. The sample value is illustrative |
| `scenarios` | Playback sequences to verify in addition to automatic sampling |

### Playback scenarios

Give each scenario a `name`, a positive `seconds` window up to 120 seconds
and a nonempty `tracks` array. Track indices start at zero. Each track is a
nonempty queue of objects with `clip`, optional `loop` (default false) and
optional `completions` (expected count within the window). Set `skin` to
select a skin. The default `mix` duration is zero seconds.

`events` follows callback order. A missing list leaves R03 open. An empty
list expects silence. Each event requires `name` and `time` in seconds
from scenario start. The default `track` is 0. Optionally constrain `clip`,
`int`, `float` and `string`. The scenario's `tolerance` applies to time only
and defaults to 1/60 second. If a queued clip never starts, check the
observation window before reporting a missing event.

## Compare a saved cloud listing

Save this illustrative listing as `manifest.json`. Each entry requires
`id` and `path`. Optional fields include `modified_time`, `revision`
and a 64-digit hexadecimal `sha256`. The listing timestamp is optional.

```json
{
  "listed_at": "2026-01-15T12:00:00Z",
  "files": [
    { "id": "42", "path": "exports/big_win.json", "revision": "7" }
  ]
}
```

```sh
pnpm review ./exports --listing ./manifest.json --prefix "exports/" --out ./reports/cloud
```

The prefix selects matching entries and is removed literally. Include the
trailing slash for a folder. A revision alone cannot verify the first copy.
Supply checksums for independent verification. No downloads occur.

## Review a reskin

`--reskin` accepts `game`, `revision` and an `assets` array. Give each asset
a unique `key` and a `status` of `pending`, `blocked`, `ready`, `replaced`,
`reused` or `removed`. List replacement variant keys under `targets`.
For reuse or removal, provide a nonempty `evidence` string. Each item in
`uses` contains a `path` and a boolean `verified`. The tool relies on this
record. Verify actual usage in the game separately.

## Include frame notes

```sh
pnpm review ./exports --visual ./report.json --out ./reports/visual
```

Use --visual with a JSON report saved from the viewer for the same snapshot.
The CLI imports only frame notes and recomputes technical checks. A successful
run leaves open comments intact. Keep the frames/ directory next to report.md.
HTML embeds the screenshots. Add --pdf to print them with the same note IDs.

## Print the report

```sh
pnpm review ./exports --out ./reports/print --pdf "/absolute/path/to/chrome"
```

Use a new folder outside the input and the absolute path to an installed
Chrome or Chromium executable. The [Node writer](../../src/node/output.ts)
writes text first and prints HTML in a temporary profile with a 60-second
timeout. On printing failure, inspect the saved HTML and retry in a new
folder. Review the PDF layout and remove any private information before sharing.
