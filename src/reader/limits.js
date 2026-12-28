const MAX_CANVAS_PIXELS = 24_000_000;

export function boundedScale(width, height, requestedScale, enlargement) {
  const pixelsAt = (scale) => Math.ceil(Math.ceil(width * scale) * enlargement) * Math.ceil(Math.ceil(height * scale) * enlargement);
  if (pixelsAt(requestedScale) <= MAX_CANVAS_PIXELS) return requestedScale;
  let low = 0;
  let high = requestedScale;
  for (let i = 0; i < 32; i++) {
    const middle = (low + high) / 2;
    if (pixelsAt(middle) <= MAX_CANVAS_PIXELS) low = middle;
    else high = middle;
  }
  return low;
}
