/**
 * Frame intervals are in milliseconds. FPS includes slow frames, including the last one.
 *
 * Интервалы заданы в миллисекундах. FPS учитывает и медленные кадры, включая последний.
 */
export const frameStats = (intervals: number[]) => {
  if (!intervals.length) throw new Error('No frames recorded');
  const sorted = intervals.toSorted((a, b) => a - b);
  const count = sorted.length;
  const duration = intervals.reduce((sum, ms) => sum + ms, 0);
  return {
    frames: count, duration, fps: count * 1000 / duration,
    median: (sorted[Math.floor((count - 1) / 2)] + sorted[Math.floor(count / 2)]) / 2,
    p95: sorted[Math.ceil(count * 0.95) - 1],
  };
};
