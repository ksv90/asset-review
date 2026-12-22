/**
 * Centers the pose at actual size or fits it with a margin. Empty poses use the origin.
 *
 * Центрирует позу в исходном масштабе или вписывает её с отступом. Для пустой позы использует начало координат.
 */
export const fitPose = (width: number, height: number, bounds: {
  x: number; y: number; width: number; height: number;
}, mode: 'fit' | 'actual' = 'fit') => {
  const valid = bounds.width > 0 && bounds.height > 0 && Number.isFinite(bounds.width + bounds.height);
  const scale = valid && mode === 'fit' ? 0.88 * Math.min(width / bounds.width, height / bounds.height) : 1;
  return {
    scale,
    x: width / 2 - (valid ? (bounds.x + bounds.width / 2) * scale : 0),
    y: height / 2 - (valid ? (bounds.y + bounds.height / 2) * scale : 0),
  };
};

/**
 * Zooms around a point in viewport coordinates without moving the asset under it.
 *
 * Масштабирует относительно точки окна, сохраняя положение ассета под ней.
 */
export const zoomAt = (camera: { x: number; y: number; scale: number }, scale: number, x: number, y: number) => {
  const ratio = scale / camera.scale;
  return { scale, x: x + (camera.x - x) * ratio, y: y + (camera.y - y) * ratio };
};
