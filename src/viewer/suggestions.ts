import { digest } from '../core/files.ts';

type Candidate = { file: string; clip: string };
export type Suggestion = { reason: string; matches: Candidate[] };

/**
 * Groups matching animation data separately from heuristic timing matches.
 * Ignores attachment appearance only for the timing comparison.
 *
 * Разделяет совпадения данных анимации и приблизительные совпадения по времени.
 * При сравнении времени не учитывает внешний вид вложений.
 */
export const suggestions = async (files: Map<string, File>) => {
  const groups = new Map<string, Suggestion>();
  const add = (reason: string, data: unknown, candidate: Candidate) => {
    const key = reason + digest(JSON.stringify(data));
    const group = groups.get(key) ?? { reason, matches: [] };
    group.matches.push(candidate);
    groups.set(key, group);
  };
  for (const [file, source] of files) {
    if (!/\.json$/i.test(file)) continue;
    try {
      const raw = JSON.parse(await source.text());
      if (!raw?.skeleton?.spine) continue;
      for (const [clip, value] of Object.entries(raw.animations ?? {})) {
        if (!value || typeof value !== 'object' || !Object.keys(value).length) continue;
        const candidate = { file, clip };
        add('Matching clip data · check for a reusable effect', value, candidate);
        const colors: string[] = [];
        const normalized = JSON.stringify(value, (name, v) => {
          if (['color', 'light', 'dark'].includes(name) && typeof v === 'string') {
            colors.push(v);
            return '#';
          }
          return v;
        });
        if (colors.length) add('Matching motion · compare colors and skins', [file, normalized], candidate);
        const timing: string[] = [];
        const structure: string[] = [];
        for (const [section, channels] of Object.entries(value)) {
          if (section !== 'slots' && section !== 'bones') continue;
          for (const channel of Object.values(channels as object)) {
            for (const [kind, frames] of Object.entries(channel)) {
              if (Array.isArray(frames)) {
                structure.push(section + '/' + kind + ':' + frames.length);
                timing.push(section + '/' + kind + ':' + frames.map(frame => frame.time ?? 0).join(','));
              }
            }
          }
        }
        if (structure.length >= 3 && /\d/.test(clip)) {
          add('Numbered clips with similar tracks · compare placement and timing',
            [file, clip.replace(/\d+/g, '#'), structure.sort()], candidate);
        }
        if (timing.length >= 3) {
          add('Similar timing · check for position variants', [file, timing.sort()], candidate);
        }
      }
    } catch {
      // Invalid exports already have a diagnostic in the core report.
    }
  }
  const seen = new Set<string>();
  return [...groups.values()].filter(group => {
    if (group.matches.length < 2) return false;
    const key = JSON.stringify(group.matches);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
