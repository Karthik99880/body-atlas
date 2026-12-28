const COLUMNS = 60;

export function evenLight({ data, width, height }) {
  const size = width / COLUMNS;
  const lines = Math.max(1, Math.round(height / size));
  const sums = new Float64Array(COLUMNS * lines);
  const counts = new Uint32Array(COLUMNS * lines);
  const grey = new Uint8Array(width * height);
  const cellX = (x) => Math.min(COLUMNS - 1, Math.floor(x / size));
  const cellY = (y) => Math.min(lines - 1, Math.floor((y * lines) / height));
  for (let y = 0, i = 0; y < height; y++) {
    const start = cellY(y) * COLUMNS;
    for (let x = 0; x < width; x++, i++) {
      grey[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
      const cell = start + cellX(x);
      sums[cell] += grey[i];
      counts[cell]++;
    }
  }
  const paper = (column, line) => {
    let most = 1;
    for (let y = Math.max(0, line - 1); y <= Math.min(lines - 1, line + 1); y++) {
      for (let x = Math.max(0, column - 1); x <= Math.min(COLUMNS - 1, column + 1); x++) {
        most = Math.max(most, sums[y * COLUMNS + x] / (counts[y * COLUMNS + x] || 1));
      }
    }
    return most;
  };
  const light = Float32Array.from(sums, (_, i) => paper(i % COLUMNS, Math.floor(i / COLUMNS)));
  const ratio = new Float32Array(width * height);
  const shades = new Uint32Array(256);
  for (let y = 0, i = 0; y < height; y++) {
    const v = Math.min(lines - 1, Math.max(0, ((y + 0.5) * lines) / height - 0.5));
    const top = Math.floor(v), below = Math.min(lines - 1, top + 1);
    for (let x = 0; x < width; x++, i++) {
      const u = Math.min(COLUMNS - 1, Math.max(0, (x + 0.5) / size - 0.5));
      const left = Math.floor(u), right = Math.min(COLUMNS - 1, left + 1);
      const mix = (line) => light[line * COLUMNS + left] * (1 - u + left) + light[line * COLUMNS + right] * (u - left);
      ratio[i] = Math.min(1, grey[i] / (mix(top) * (1 - v + top) + mix(below) * (v - top)));
      shades[Math.floor(ratio[i] * 255)]++;
    }
  }
  let ink = 0;
  for (let seen = shades[0]; seen < ratio.length * 0.005 && ink < 200; seen += shades[ink]) ink++;
  for (let i = 0; i < ratio.length; i++) {
    data.fill(Math.max(0, Math.min(255, ((ratio[i] * 255 - ink) / (235 - ink)) * 255)), i * 4, i * 4 + 3);
  }
}
