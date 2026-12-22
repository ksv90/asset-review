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
