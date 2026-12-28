export const MAX_CANVAS_PIXELS = 24_000_000;

export function boundedScale(width, height, requestedScale, enlargement) {
  return Math.min(requestedScale, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)) / enlargement);
}
