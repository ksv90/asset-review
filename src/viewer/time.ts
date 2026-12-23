/**
 * Keeps the displayed time within a clip while allowing Spine to process complete loops.
 *
 * Удерживает время на шкале в пределах клипа и передаёт Spine полные циклы.
 */
export const advance = (time: number, delta: number, duration: number, loop: boolean) => {
  if (!duration || (!loop && time + delta >= duration)) {
    return { time: duration, delta: duration - time, ended: true };
  }
  return { time: (time + delta) % duration, delta, ended: false };
};

/**
 * Moves to the adjacent frame boundary, including a partial last frame.
 *
 * Переходит к соседней границе кадра с учётом неполного последнего кадра.
 */
export const stepTime = (time: number, duration: number, fps: number, direction: -1 | 1) => {
  const index = time * fps;
  const frame = direction === 1 ? Math.floor(index + 1e-6) + 1 : Math.ceil(index - 1e-6) - 1;
  return Math.max(0, Math.min(duration, frame / fps));
};

/**
 * Holds the last pose of shorter clips or aligns both clips by normalized progress.
 *
 * Удерживает последнюю позу короткого клипа или синхронизирует клипы по доле длительности.
 */
export const pairedTime = (seconds: number, longest: number, duration: number, relative: boolean) =>
  relative && longest ? seconds / longest * duration : Math.min(seconds, duration);
