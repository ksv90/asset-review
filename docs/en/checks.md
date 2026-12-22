# Reading a review report

[Overview](README.md) · [Русский](../ru/checks.md)

Start with **R01** failures, then check the same export's S01–S07 rows.
One missing region can cause many attachment errors and a single load failure.
The summary counts observations, so its total can exceed the number of assets.

## Output files

| File | Use |
| --- | --- |
| `report.json` | Full results, snapshot, file inventory, variants and comparison context. Pass this file to `--previous` |
| `cloud.json` | Local paths, byte sizes, SHA-256 and matching cloud metadata when supplied |
| `animations.json` | Runtime, variant keys, dependencies, public API and clip metadata when readable |
| `reskin.json` | Validated donor input when supplied. Decisions remain those of the reviewer |
| `report.md`, `report.html` | Editable and printable summaries. Repeated diagnostics are grouped |
| `report.pdf` | Optional print of the generated HTML. Editing Markdown does not change this PDF |

Each entry in `results` has `check`, `file`, `status` and `detail`.
The file can be a relative path, a logical key or `.` for delivery-wide checks.
Filter by check and status. Detail is diagnostic text and may include JSON.
A check can have several results per export, for example one per scenario.

- `pass` — the check succeeded or recorded an informational change.
- `mismatch` — a discrepancy was observed.
- `unverified` — required information, a dependency or a visual assessment is missing.
- `not_applicable` — the rule does not apply, for example comparison on first delivery.

## Files and public API

| ID | Scope and interpretation |
| --- | --- |
| S01 | Skeleton inventory, expected atlas and unpaired atlases. Without a variant list coverage remains unknown. An empty skeleton inventory is a mismatch |
| S02 | Exact page path including case. Check the spelling in the atlas against every path segment |
| S03 | Atlas parsing, missing pages and PNG decoding with CRC checks. Pages over 32 million pixels are skipped by the local decoder guard |
| S04 | Declared and decoded dimensions and region bounds. Quarter turns swap width and height. Matching bounds cannot prove that the region contains the intended pixels |
| S05 | Region and mesh lookups by explicit path or fallback name. Preserve folder prefixes |
| S06 | Sequence frame paths with start and zero padding. Use the detailed log for the skin, slot and missing frame |
| S07 | JSON structure or binary decoding. Unsupported versions stay open. Binary decoding requires an atlas and stops on a missing region |
| S08 | File and folder names, clips, events and skins. Checks lowercase, whitespace and a leading `$`. Preview exceptions apply to named Spine objects only |
| S09 | Marked or declared bindings require a single leading `$` followed by a valid name. Unmarked internal objects are ignored |
| S10 | Required kind and exact name, including skin and slot for attachments. A bone cannot satisfy a slot declaration |

## Runtime

| ID | Scope and interpretation |
| --- | --- |
| R01 | Initial skeleton load and setup pose. A missing prerequisite or runtime version mismatch blocks playback |
| R02 | Sampled clip and skin combinations and optional scenario traces. Check non-finite coordinates, clips that never started and completion counts |
| R03 | Observed callbacks against the configured order, timing, track and requested payload fields. Missing expectations or an incomplete queue leave this open |
| R04 | Always open. Inspect actual rendering, transition quality, text placement and duplicate samples separately |
| R05 | Combined bytes of distinct available files per export, page dimensions and optional budget. Without a limit there is no size verdict |

## Delivery comparison

| ID | Scope and interpretation |
| --- | --- |
| D01 | Match local content to the supplied checksum or a previously verified copy with the same remote ID and revision. A timestamp alone is insufficient |
| D02 | Compare files by remote ID when available, otherwise by path. Additions, moves and changes are informational. Missing prior files are mismatches for complete deliveries and open for partial ones |
| D03 | Compare public names, marked bindings, clip durations and event timelines. Additions are informational. Removals and changes to existing signatures are mismatches |
| D04 | Check baseline availability. If a present variant becomes unreadable, `lastReadable` retains earlier API and clip data when available. Missing variants have separate findings |
| D05 | Flag visual rechecks for variants referencing added or changed files, including shared atlas pages |
| D06 | Check replacement target keys or recorded evidence for reuse and removal. Approval text is not independently verified |
| D07 | Check recorded use sites against the final decision. A claimed replacement with outstanding uses is a mismatch |

For a partial delivery retain the last complete snapshot too. The new report
only contains the current inventory. See [usage](usage.md) for the inputs
and [API](api.md) for programmatic access.
