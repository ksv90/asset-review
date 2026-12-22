import {
  AnimationState, AnimationStateData, AtlasAttachmentLoader, EventTimeline, Physics, Skeleton,
  SkeletonJson, type Event, SkeletonData, type TextureAtlas,
} from '@esotericsoftware/spine-core';
import type { Variant } from '../schemas/config.ts';
import { message, scoped, type Result } from '../report.ts';

/**
 * Spine Core version reported by the checker. Keep it aligned with the pinned dependency.
 *
 * Версия Spine Core в отчёте. Она должна совпадать с закреплённой версией зависимости.
 */
export const runtime = '4.2.121';

/**
 * Selects event values shared by timeline descriptions and observed callbacks.
 *
 * Извлекает общие поля событий из таймлайнов и фактических вызовов.
 */
const payload = (e: Event) => ({ name: e.data.name, int: e.intValue, float: e.floatValue, string: e.stringValue });

/**
 * Extracts clip durations and authored event times from runtime timelines.
 *
 * Извлекает длительности клипов и заданное время событий из таймлайнов.
 */
export const describe = (data: SkeletonData) => {
  return data.animations.map(clip => ({
    name: clip.name, duration: clip.duration,
    events: clip.timelines.flatMap(t => t instanceof EventTimeline ?
      t.events.map(event => ({ time: event.time, ...payload(event) })) : []),
  }));
};

/**
 * Serializable clip metadata used by delivery comparisons.
 *
 * Сериализуемые данные клипов для сравнения поставок.
 */
export type Clips = ReturnType<typeof describe>;

/**
 * Creates an isolated skeleton in its setup pose and resets physics for the selected skin.
 *
 * Создаёт отдельный скелет в исходной позе и сбрасывает физику для выбранного скина.
 */
const pose = (data: SkeletonData, skin?: string) => {
  const skeleton = new Skeleton(data);
  if (skin) skeleton.setSkinByName(skin);
  skeleton.setToSetupPose();
  skeleton.updateWorldTransform(Physics.reset);
  return skeleton;
};

/**
 * Samples each clip and skin combination at the start, midpoint, end and loop boundary. Stops on
 * the first exception or non-finite world position.
 *
 * Для каждого сочетания клипа и скина проверяет начало, середину, конец и границу цикла.
 * Останавливается при первом исключении или неконечном значении мировой координаты.
 */
const smoke = (data: SkeletonData) => {
  const skins = data.skins.length ? data.skins.map(s => s.name) : [undefined];
  for (const skin of skins) {
    for (const clip of data.animations) {
      try {
        const skeleton = pose(data, skin);
        const state = new AnimationState(new AnimationStateData(data));
        state.setAnimation(0, clip.name, clip.duration > 0);
        for (const delta of [0, clip.duration / 2, clip.duration / 2, Math.min(0.016, clip.duration)]) {
          state.update(delta);
          state.apply(skeleton);
          skeleton.update(delta);
          skeleton.updateWorldTransform(Physics.update);
          if (skeleton.bones.some(b => !Number.isFinite(b.worldX) || !Number.isFinite(b.worldY))) {
            throw new Error('Non-finite bone position');
          }
        }
      } catch (error) {
        throw new Error([skin, clip.name, message(error)].join(' / '));
      }
    }
  }
  return data.animations.length * skins.length;
};

/**
 * Advances parallel queues at 60 steps per second and records start times, completions and event
 * callbacks in scenario time.
 *
 * Продвигает параллельные очереди с шагом 1/60 секунды и записывает время запуска, число
 * завершений и вызовы событий в шкале времени сценария.
 */
const simulate = (data: SkeletonData, scenario: Variant['scenarios'][number]) => {
  const skeleton = pose(data, scenario.skin);
  const settings = new AnimationStateData(data);
  settings.defaultMix = scenario.mix;
  const state = new AnimationState(settings);
  const events: (ReturnType<typeof payload> & { time: number; track: number; clip: string })[] = [];
  const trace: { track: number; clip: string; started: number | null; completions: number; expected?: number }[] = [];
  let time = 0;
  state.addListener({ event: (entry, event) => {
    events.push({ time, track: entry.trackIndex, clip: entry.animation?.name ?? '', ...payload(event) });
  } });
  scenario.tracks.forEach((clips, track) => {
    clips.forEach(({ clip, loop, completions }, i) => {
      const entry = i === 0 ? state.setAnimation(track, clip, loop) : state.addAnimation(track, clip, loop, 0);
      const item = { track, clip, started: i === 0 ? 0 : null as number | null, completions: 0, expected: completions };
      trace.push(item);
      entry.listener = {
        start: () => { item.started = time; },
        complete: () => { item.completions++; },
      };
    });
  });
  for (let frame = 0; frame <= Math.ceil(scenario.seconds * 60); frame++) {
    const next = Math.min(frame / 60, scenario.seconds);
    const delta = next - time;
    time = next;
    state.update(delta);
    state.apply(skeleton);
    skeleton.update(delta);
    skeleton.updateWorldTransform(Physics.update);
  }
  return { events, trace };
};

/**
 * Loads JSON or accepts decoded binary data, records R01–R03 and returns clip metadata. Sampling
 * and scenario errors are recorded separately from load failures.
 *
 * Загружает JSON или принимает декодированный бинарный скелет, записывает R01–R03 и возвращает
 * сведения о клипах. Ошибки выборочной проверки и сценариев учитываются отдельно от ошибок
 * загрузки.
 *
 * @throws If initial loading or setup fails. При ошибке загрузки или создания исходной позы.
 */
export const playback = (raw: object, atlas: TextureAtlas, variant: Variant, file: string, results: Result[]) => {
  const note = scoped(results, file);
  const data = raw instanceof SkeletonData ? raw : new SkeletonJson(new AtlasAttachmentLoader(atlas)).readSkeletonData(raw);
  pose(data);
  note('R01', 'pass', 'Spine Core ' + runtime);
  try {
    const count = smoke(data);
    note('R02', count ? 'pass' : 'not_applicable', count + ' sampled clip/skin pairs');
  } catch (error) {
    note('R02', 'mismatch', message(error));
  }
  if (!variant.scenarios.length) note('R03', 'unverified', 'No event scenario supplied');
  for (const scenario of variant.scenarios) {
    try {
      const { events: observed, trace } = simulate(data, scenario);
      const traceDetail = scenario.name + ' ' + JSON.stringify(trace);
      const wrongCount = trace.some(t => t.expected !== undefined && t.expected !== t.completions);
      const truncated = trace.some(t => t.started === null);
      const status = wrongCount ? 'mismatch' : truncated ? 'unverified' : 'pass';
      note('R02', status, traceDetail);
      if (truncated) {
        note('R03', 'unverified', scenario.name + ': some clips never started in the observation window');
        continue;
      }
      const expected = scenario.events;
      if (!expected) {
        note('R03', 'unverified', scenario.name + ' no expected events');
        continue;
      }
      const ok = observed.length === expected.length && expected.every((event, index) => {
        const actual = observed[index];
        return Math.abs(actual.time - event.time) <= scenario.tolerance &&
          Object.entries(event).every(([key, value]) => key === 'time' || actual[key as keyof typeof actual] === value);
      });
      note('R03', ok ? 'pass' : 'mismatch', scenario.name + ' ' + JSON.stringify({ expected, observed }));
    } catch (error) {
      note('R02', 'mismatch', scenario.name + ': ' + message(error));
      note('R03', 'unverified', scenario.name);
    }
  }
  return describe(data);
};
