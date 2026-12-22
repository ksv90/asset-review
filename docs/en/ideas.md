# Ideas for Asset Review

[Roadmap](roadmap.md) · [Русский](../ru/ideas.md)

These are implementation options and questions for future prototypes.
They have no assigned stage or priority. When we select an idea, move the
decision and its acceptance criterion into the roadmap.

## Workspace

Delivery review mockup. The character, animation settings and findings are illustrative.

![Asset Review with the asset tree on the left, animation and timeline in the center, inspector on the right and findings below](../assets/asset-review-workspace.png)

- Collapse the tree and bottom panel for a single asset. Restore panel sizes,
  search and selection on return to the delivery.
- Try opening multiple folders at once. Show the project root for identical
  filenames. Make the scope of checks and report export clear to avoid
  accidentally combining separate deliveries.
- Use Spine, Figma and VS Code as references for information density. Thin
  dividers and a neutral background keep attention on the asset. Pair status
  colors with icons and labels.
- Compare two clip selectors. A visible list suits a handful of short names.
  A searchable dropdown may work better for dozens of long names.

## Spotting animation issues

| Task | Experiment |
| --- | --- |
| Catch a jump between clips | Show the origin and skeleton bounds. Overlay the starting pose outline on the current frame |
| Check an effect anchor | Highlight a selected bone or slot and follow it during slow playback |
| Find a loop seam | Step between the last and first frames. Show the step in seconds and the selected frame rate |
| Check an event | Link its timeline marker and Events row. Jump to the event and show clip, track, time and payload |
| Check a character reaction | Keep idle on the main track, play a reaction above it and observe the return. Vary the mix duration |
| Check in-game size | Switch between actual size and intended game scale. Show both dimensions together |

Try PixiJS DevTools first for each mode. Add viewer actions when they help
repeat an asset check or explain a finding to Art.

## Inspector and public API

- Show export and runtime versions separately. For each atlas page, show
  dimensions, file size and estimated decoded memory. A 2048 × 2048 RGBA8
  page without mipmaps takes 16 MiB. This estimates one texture and excludes
  the rest of the application's memory.
- Count bones, slots, attachments and constraints. Highlight changes during
  comparison to help explain growth.
- Group Clips, Skins, Events, Slots, Bones, Attachments and Constraints.
  Filter public names according to the handoff contract and copy exact names
  with one click. Include skin and slot for attachments.
- Try short and long amounts, different separators and an image in a public
  slot such as `$number`. Check clipping and alignment throughout the clip.
  Reset to the original appearance without editing the export.

## From finding to Art feedback

- Show the object, expected and observed values, impact on the game and a
  possible fix. For S05, compare the skeleton path with the atlas region
  list. Preserve the original spelling.
- Group repeated consequences of one loading error while keeping the full
  list accessible. Separate animation events in Events from load errors
  in Console.
- Try a Warnings filter for optimization suggestions. Preserve the
  [core statuses](checks.md). Explain why a check could not run and which
  inputs are missing.
- Keep the observation, question for Art, screenshot and reply together.
  For example, “The window shows two Free Spins labels and two numbers at
  once. Is this a layout guide or part of the final animation?”
- Select open questions and review screenshot captions before export. On
  redelivery, show the original finding, reply and new frame side by side.
  Mark a fix after checking the relevant revision.

## Comparison and reuse

- For unequal durations, try matching elapsed time or relative progress.
  The first reveals event delays. The second helps compare poses.
- For a reskin, match assets by their role in the original game. Distinguish
  missing replacements, agreed reuse and unresolved behavior changes.
- On cloud reimport, preview changes before downloading. Highlight duplicate
  paths and version choices. Link the local snapshot to the delivery map so
  the review can be repeated offline.

## Repeated animations and performance

The [optimization review](roadmap.md#optimization-review) is part of the
roadmap. The examples below explore implementation options.

### At handoff, before integration

Review the whole delivery together. An effect shared by several projects
is easy to miss when inspecting one at a time. Show matches side by side
to Art while the export structure and public API are still open for discussion.

| Observation | Suggestion for Art | What to verify first |
| --- | --- | --- |
| Several symbols include the same flash in their win animations | Move the flash to a separate Spine project and play it alongside each symbol's clip | Do the start time, anchor, draw order and stop time match? |
| The motion is identical and only the color differs | Keep one clip and select the appearance through a skin | Can swapping attachments express the difference? If animation keys drive the color, would a skin suffice? |
| Six anticipation clips differ only in reel position | Keep one clip and position each instance in the game | After removing a constant offset, do all trajectories and event times match? |

Compare durations, motion keys and events to find candidates. Highlight
differences in color, attachments and position separately. For shared effects,
compare parts of clips too. Offer synchronized playback of each pair.
Treat a match as a discussion point. Different timing or a dependency on
a mask may justify separate exports.

### Load test in the viewer

On demand, create visible instances of the selected animation with shared
textures and independent playback. Start with one, then try the typical and
peak counts for the game. Repeat with simultaneous and staggered starts to
cover a mass win and a regular loop.

After warm-up, measure FPS and frame time over equal intervals. Show median
and 95th percentile frame times in milliseconds to surface slow frames.
Record instance count, clip, skin, scale, resolution, device, browser and
runtime version. Compare revisions under the same conditions. Use the
game's own targets to assess results. If no target is available, show
measurements without a verdict.

### In the assembled game

Repeat the peak scenario on a target device with the background, UI and
other effects active. Compare the original and revised versions of the same
scene. For an extracted effect, verify synchronization, overlap and cleanup
when the clip is interrupted. Record changes in texture size and frame time
separately. Fewer exports alone do not guarantee higher FPS.

## First scene experiment

Assemble part of a reel scene from a background, frame, symbols and an effect
above them. Place the same symbol twice, play a win on just one instance and
move the effect behind the frame. Try selecting an object on the canvas and
locating it in its group. Replace the symbol source and see which instance
settings survive and which clips or skins require reselection. Use this
experiment to decide what belongs in a scene document.
