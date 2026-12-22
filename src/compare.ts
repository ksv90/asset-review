import { z } from 'zod';
import type { Review } from './review.ts';
import { scoped } from './report.ts';
import { compare } from './files.ts';

const name = z.string().min(1);
const remote = z.object({
  path: name, id: name, modified_time: name.optional(), revision: name.optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
});
export const listingSchema = z.object({
  listed_at: name.optional(), files: z.array(remote),
});
export const reskinSchema = z.object({
  game: name, revision: name,
  assets: z.array(z.object({
    key: name, targets: z.array(name).default([]), evidence: name.optional(),
    status: z.enum(['pending', 'blocked', 'ready', 'replaced', 'reused', 'removed']),
    uses: z.array(z.object({ path: name, verified: z.boolean() })).default([]),
  })),
});
const member = z.object({ name: z.string(), kind: z.string() }).passthrough();
const api = z.object({
  version: name, bindings: z.array(member), names: z.array(member),
});
const clips = z.array(z.object({
  name, duration: z.number(), events: z.array(z.object({ name, time: z.number() }).passthrough()),
}));
const previousApi = z.object({ snapshot: name, api, clips });
export const snapshotSchema = z.object({
  snapshot: name, complete: z.boolean(),
  files: z.array(z.object({ path: name, sha256: name, remote: remote.optional() })),
  animations: z.array(z.object({
    key: name, api: api.optional(), clips: clips.optional(), lastReadable: previousApi.optional(),
  })),
});
type Baseline = z.output<typeof snapshotSchema>;
type Listing = z.output<typeof listingSchema>;
type Donor = z.output<typeof reskinSchema>;
type Observed = Pick<Review['animations'][number], 'api' | 'clips'> | Pick<Baseline['animations'][number], 'api' | 'clips'>;

const signature = (value: Observed) => {
  const entries = new Map<string, string>();
  const publicClips = new Set<string>();
  for (const item of value.api?.names ?? []) {
    entries.set(item.kind + ' ' + item.name, 'present');
    if (item.kind === 'clip') publicClips.add(item.name);
  }
  for (const item of value.api?.bindings ?? []) {
    const key = item.kind === 'attachment' ? JSON.stringify([item.skin, item.slot, item.name]) : item.name;
    entries.set(item.kind + ' ' + key, 'present');
  }
  for (const clip of value.clips ?? []) {
    if (publicClips.has(clip.name)) entries.set('clip ' + clip.name, JSON.stringify([clip.duration, clip.events]));
  }
  return entries;
};

const unique = <T>(items: T[], key: (item: T) => string) => {
  const map = new Map<string, T>();
  for (const item of items) {
    const id = key(item);
    if (map.has(id)) throw new Error('Duplicate identifier: ' + id);
    map.set(id, item);
  }
  return map;
};

export interface Reference {
  previous?: Baseline;
  listing?: Listing;
  prefix?: string;
  donor?: Donor;
}

export const compareDelivery = (review: Review, reference: Reference = {}) => {
  const { previous, listing, prefix = '', donor } = reference;
  const results = [...review.results];
  const summary = scoped(results, '.');
  const cloud = unique(listing?.files.filter(f => f.path.startsWith(prefix)) ?? [], f => f.path.slice(prefix.length));
  const before = unique(previous?.files ?? [], f => f.path);
  const withId = unique([...before.values()].filter(f => f.remote), f => f.remote!.id);
  const changed = new Set<string>();
  const matched = new Set<string>();
  const files = review.files.map(file => {
    const meta = cloud.get(file.path);
    const note = scoped(results, file.path);
    const old = meta ? withId.get(meta.id) ?? before.get(file.path) : before.get(file.path);
    if (old) matched.add(old.path);
    if (meta?.sha256) {
      const same = meta.sha256.toLowerCase() === file.sha256;
      note('D01', same ? 'pass' : 'mismatch', same ? 'Matches listing checksum' : 'Refresh local copy: checksum differs');
    } else if (meta?.revision && old?.remote?.id === meta.id && old.remote.revision === meta.revision &&
      old.remote.sha256 === old.sha256 && old.sha256 === file.sha256) {
      note('D01', 'pass', 'Verified cached revision');
    } else if (listing) note('D01', 'unverified', 'Refresh or verify local copy: no matching checksum or trusted revision');
    if (previous) {
      const replaced = meta && old?.remote && old.remote.id !== meta.id;
      if (!old || replaced || old.sha256 !== file.sha256 || old.path !== file.path) {
        changed.add(file.path);
        const kind = !old ? 'Added' : replaced ? 'Replaced' : old.path !== file.path ? 'Moved from ' + old.path : 'Modified';
        note('D02', 'pass', kind + (old && old.sha256 !== file.sha256 ? ' (content changed)' : ''));
      }
    }
    return { ...file, remote: meta };
  });
  unique(files.filter(f => f.remote), f => f.remote!.id);
  if (!listing) summary('D01', 'unverified', 'No cloud listing');
  for (const path of cloud.keys()) {
    if (!files.some(f => f.path === path)) scoped(results, path)('D01', 'unverified', 'Listed file absent locally');
  }
  for (const path of before.keys()) {
    if (!matched.has(path)) scoped(results, path)('D02', review.complete ? 'mismatch' : 'unverified', 'Absent from this delivery');
  }
  if (!previous) summary('D02', 'not_applicable', 'First delivery');
  else if (!results.some(r => r.check === 'D02')) summary('D02', 'pass', 'Same files');

  const originals = unique(previous?.animations ?? [], a => a.key);
  const animations = review.animations.map(animation => {
    const old = originals.get(animation.key);
    originals.delete(animation.key);
    const note = scoped(results, animation.file);
    const prior = old?.api && old.clips ? { api: old.api, clips: old.clips, snapshot: previous!.snapshot } : old?.lastReadable;
    const ready = animation.api && animation.clips;
    if (!old) {
      note('D04', 'not_applicable', previous ? 'New variant' : 'First delivery');
      note('D03', 'not_applicable', 'No previous variant');
    } else if (!ready || !prior) {
      note('D04', 'unverified', 'Missing readable variant');
      note('D03', 'unverified', 'API comparison skipped');
    } else {
      note('D04', 'pass', 'Compared with ' + prior.snapshot);
      const left = signature(prior);
      const right = signature(animation);
      let differences = 0;
      for (const key of [...new Set([...left.keys(), ...right.keys()])].sort(compare)) {
        if (left.get(key) === right.get(key)) continue;
        differences++;
        const status = !left.has(key) ? 'pass' : 'mismatch';
        note('D03', status, key + ': ' + (left.get(key) ?? 'absent') + ' → ' + (right.get(key) ?? 'absent'));
      }
      if (!differences) note('D03', 'pass', 'Unchanged API');
    }
    const modified = [animation.file, animation.atlas, ...animation.pages].filter(path => changed.has(path));
    if (!previous) note('D05', 'not_applicable', 'First delivery');
    else if (modified.length) note('D05', 'unverified', 'Repeat visual review: ' + modified.join(', '));
    else note('D05', 'pass', 'No changed dependencies');
    return { ...animation, lastReadable: ready ? undefined : prior };
  });
  for (const key of originals.keys()) {
    scoped(results, key)('D04', review.complete ? 'mismatch' : 'unverified', 'Missing variant');
  }

  if (!donor) {
    for (const id of ['D06', 'D07']) summary(id, 'unverified', 'No donor map supplied');
  } else {
    unique(donor.assets, asset => asset.key);
    for (const item of donor.assets) {
      const note = scoped(results, item.key);
      const decision = item.status === 'reused' || item.status === 'removed';
      if (decision) note('D06', item.evidence ? 'pass' : 'unverified', item.evidence ?? 'Missing decision evidence');
      else {
        const missing = item.targets.filter(key => !animations.some(a => a.key === key));
        if (!item.targets.length) note('D06', 'unverified', 'No replacement mapped');
        else if (missing.length) note('D06', review.complete ? 'mismatch' : 'unverified', 'Missing ' + missing.join(', '));
        else note('D06', 'pass', 'Replacement mapped');
      }
      const open = item.uses.filter(u => !u.verified);
      if (!item.uses.length || (!decision && item.status !== 'replaced')) note('D07', 'unverified', 'Usage verification pending');
      else if (open.length) note('D07', 'mismatch', 'Open uses: ' + open.map(u => u.path).join(', '));
      else note('D07', 'pass', 'All listed uses confirmed in map');
    }
  }
  return { ...review, files, animations, results, listedAt: listing?.listed_at, previous: previous?.snapshot, donor };
};

export type Report = ReturnType<typeof compareDelivery>;
