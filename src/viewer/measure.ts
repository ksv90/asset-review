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

export const maxCopies = 1000;

/**
 * Validates both copy counts and separates a nonblocking load warning from input errors.
 *
 * Проверяет количество копий и отделяет предупреждение о нагрузке от ошибок ввода.
 */
export const checkCounts = (typical: number, peak: number) => {
  const valid = (value: number) => Number.isInteger(value) && value > 0 && value <= maxCopies;
  const invalidTypical = !valid(typical);
  const invalidPeak = !valid(peak);
  const reversed = !invalidTypical && !invalidPeak && peak < typical;
  return {
    invalidTypical,
    invalidPeak: invalidPeak || reversed,
    reversed,
    warn: !invalidTypical && !invalidPeak && !reversed && peak > 100,
  };
};
