# Asset Review roadmap

[Overview](README.md) · [Русский](../ru/roadmap.md) · [Implementation ideas](ideas.md)

The first release should let an artist, developer or agent open a local Spine
export, reproduce a visual issue and check the delivery before integration.
The [review engine and browser API](api.md) and the [delivery viewer](README.md)
are available. In-game performance verification depends on the target game.

## 1. Preview one animation

Start with a local folder or a drop of related files. Match a JSON or SKEL
skeleton to its atlas and PNG pages by relative path, preserving case. Explain
missing dependencies by name. Keep source files unchanged and local.

Give the canvas most of the window. Fit the asset once on opening. Support
pan, zoom, actual size, fit and solid or checkerboard backgrounds. Keep the
camera fixed across clip and skin changes so that offsets remain visible.

Show actions for the current selection. For Spine, offer clip and skin
selection, play, pause, restart, loop on by default, speed and a timeline
with seeking, current time and duration. Show a zero-duration pose without
advancing time. A standalone texture will only need image controls.

**Ready when** a reviewer can switch between two clips, pause on an offset,
inspect it at actual size and reopen a corrected export without reloading
the page or installing a browser extension.

## 2. Review a delivery

Add a searchable asset tree on the left, selection details on the right and
findings below the canvas. Make panels collapsible and resizable. Group files
by export while retaining their paths. Load preview textures on demand and
release unused resources. Keep other exports accessible if one fails.

Show the Spine version, atlas pages, dimensions, file sizes, estimated texture
memory with its assumptions, and copyable public API names. Run basic loading
checks on open. **Run checks** sends the full delivery and review options to
the existing browser API in a Web Worker. Filter the resulting report by
selection without losing delivery-wide findings.

Use the [existing statuses and check IDs](checks.md). Show the reason for
each open check. Navigate to a file, clip or skin when the result identifies
it unambiguously. Keep technical findings separate from visual decisions.

**Ready when** a broken export and a valid one can be reviewed together,
playback stays responsive during checks and the CLI and browser return the
same findings for identical inputs and options.

### Optimization review

Start at handoff while Art can still change the export structure. Confirm
the outcome in the assembled game after integration.

1. **Before integration**, look for repeated effects across the delivery.
   Consider playing a shared effect from a separate project in parallel,
   selecting color variants through skins and positioning instances in game
   code. A match alone does not block acceptance. Attach examples to each
   recommendation and flag differences that could justify separate clips.
2. **In the viewer**, measure FPS and frame time on demand for one instance,
   typical load and peak load. Record the conditions for repeatable comparisons.
   Without game targets, report measurements only.
3. **In the assembled game**, compare the same scene under peak load on a
   target device before and after optimization. Check memory use, frame time
   and preservation of visual behavior separately.

**Ready when** a reviewer can give Art a supported recommendation and a
reproducible load scenario before integration, then attach in-game comparison
results afterward. The in-game benefit remains unconfirmed until then.

[Examples and measurement options](ideas.md#repeated-animations-and-performance)

## 3. Capture visual feedback

Available in the [viewer](README.md#review-a-frame) and [CLI](usage.md#include-frame-notes).

Add frame stepping, timeline event markers and fullscreen playback. Attach
a note, decision and screenshot to the snapshot, asset, clip, skin and time.
Let a person or agent reopen that context. Include visual evidence and open
questions in Markdown, JSON and PDF using the existing report pipeline.

**Ready when** a second reviewer can reproduce a marked frame and match the
screenshot in the PDF to the original finding. A successful automated run
leaves unanswered visual questions open.

## 4. Compare revisions

[Revision comparison](README.md#compare-revisions) completes the core review
workflow. Reviewers verify fixes against an earlier delivery and record new
decisions separately from the original report.

Consider ZIP import, local history in IndexedDB and explicit Google Drive
import independently as delivery volume grows. Keep local review available
offline.

**Ready when** a reviewer can verify a correction and spot a removed clip
without repeating the entire review or losing the previous evidence.

## Implementation choices

- Use TypeScript, Vite and SolidJS for the interface, PixiJS 8 and Spine Pixi
  for playback. Align the renderer and review runtime with the export version.
  Reuse small game components or helpers when they work independently of
  game startup, ECS and services.
- The compact dark interface supports Russian and English. Solid owns selection and controls. Pixi owns drawing,
  playback and resource disposal. Keep the CLI and core independent of the UI.
- Use [PixiJS DevTools](https://pixijs.io/devtools/docs/guide/features/scene/)
  for inspecting the live object tree and experimenting with properties.
  Keep repeatable asset actions in the viewer. Save authored scene changes
  explicitly when composition arrives.
- Separate source identity, preview instance and camera from the first stage.
  Two instances can reference the same source while keeping independent state.
  Start with one instance. Defer a scene hierarchy, persistence and editing
  history until there are multiple objects to manage.

## Separate direction — game scene composition

This tool would help teams assemble game scenes. All four stages of asset
review work independently of it. Start with the
[first scene experiment](ideas.md#first-scene-experiment).

First try text or image placement in a public slot, multiple animation tracks,
mixes and sequences. Then place several independent instances on one canvas.
Introduce named layers, nested groups, draw order, visibility, locking and
transforms. Add undo, redo and a separate scene document for saving and
reopening a composition. Decide on a game export format with the first
consumer.

**Ready when** two instances of one animation can use different skins and
clips, move between groups and retain their order and settings after reopening.
The source export stays byte-for-byte unchanged.
