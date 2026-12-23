import { BufferGeometry, Float32BufferAttribute } from 'three';

export function ellipsoid([cx, cy, cz], [rx, ry, rz], tilt = 0) {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  return (px, py, pz) => {
    const dx = px - cx;
    const dy = py - cy;
    const x = (dx * cos + dy * sin) / rx;
    const y = (dy * cos - dx * sin) / ry;
    const z = (pz - cz) / rz;
    const outer = Math.sqrt(x * x + y * y + z * z);
    const inner = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2);
    return inner ? (outer * (outer - 1)) / inner : -Math.min(rx, ry, rz);
  };
}

export function limb([ax, ay, az], [bx, by, bz], startRadius, endRadius = startRadius, depth = 1) {
  const x = bx - ax;
  const y = by - ay;
  const z = (bz - az) / depth;
  const lengthSquared = x * x + y * y + z * z;
  return (px, py, pz) => {
    const dx = px - ax;
    const dy = py - ay;
    const dz = (pz - az) / depth;
    const t = Math.min(1, Math.max(0, (dx * x + dy * y + dz * z) / lengthSquared));
    return Math.sqrt((dx - t * x) ** 2 + (dy - t * y) ** 2 + (dz - t * z) ** 2)
      - startRadius - t * (endRadius - startRadius);
  };
}

export const blend = (softness, ...parts) => (x, y, z) => {
  let distance = Infinity;
  for (const part of parts) {
    const next = part(x, y, z);
    const overlap = Math.max(softness - Math.abs(distance - next), 0) / softness;
    distance = Math.min(distance, next) - overlap * overlap * softness * 0.25;
  }
  return distance;
};

export const carve = (part, tool) => (x, y, z) => Math.max(part(x, y, z), -tool(x, y, z));

export const mirror = (part) => (x, y, z) => part(Math.abs(x), y, z);

const CORNERS = Array.from({ length: 8 }, (_, i) => [i & 1, (i >> 1) & 1, i >> 2]);
const EDGES = CORNERS.flatMap((_, a) => [1, 2, 4].filter((bit) => !(a & bit)).map((bit) => [a, a | bit]));

export function sculpt(distance, min, max, cell) {
  const [nx, ny, nz] = min.map((low, i) => Math.ceil((max[i] - low) / cell) + 1);
  const strides = [1, nx, nx * ny];
  const values = new Float32Array(nx * ny * nz);
  for (let z = 0, i = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++, i++) {
        values[i] = distance(min[0] + x * cell, min[1] + y * cell, min[2] + z * cell);
      }
    }
  }

  const positions = [];
  const vertexAt = new Int32Array(values.length).fill(-1);
  const offsets = CORNERS.map(([x, y, z]) => x + y * strides[1] + z * strides[2]);
  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        const i = x + y * strides[1] + z * strides[2];
        const sum = [0, 0, 0];
        let crossings = 0;
        for (const [a, b] of EDGES) {
          const from = values[i + offsets[a]];
          const to = values[i + offsets[b]];
          if (from < 0 === to < 0) continue;
          const t = from / (from - to);
          for (let axis = 0; axis < 3; axis++) {
            sum[axis] += CORNERS[a][axis] + t * (CORNERS[b][axis] - CORNERS[a][axis]);
          }
          crossings++;
        }
        if (!crossings) continue;
        vertexAt[i] = positions.length / 3;
        [x, y, z].forEach((n, axis) => positions.push(min[axis] + (n + sum[axis] / crossings) * cell));
      }
    }
  }

  const index = [];
  for (let z = 1; z < nz - 1; z++) {
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const i = x + y * strides[1] + z * strides[2];
        const inside = values[i] < 0;
        for (let axis = 0; axis < 3; axis++) {
          if (inside === values[i + strides[axis]] < 0) continue;
          const u = strides[(axis + 1) % 3];
          const v = strides[(axis + 2) % 3];
          const [a, b, c, d] = [i, i - u, i - u - v, i - v].map((cellIndex) => vertexAt[cellIndex]);
          if (inside) index.push(a, b, c, a, c, d);
          else index.push(a, c, b, a, d, c);
        }
      }
    }
  }

  const normals = [];
  const step = cell / 2;
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = positions.slice(i, i + 3);
    const slope = [
      distance(x + step, y, z) - distance(x - step, y, z),
      distance(x, y + step, z) - distance(x, y - step, z),
      distance(x, y, z + step) - distance(x, y, z - step),
    ];
    const length = Math.hypot(...slope) || 1;
    normals.push(...slope.map((n) => n / length));
  }

  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new Float32BufferAttribute(normals, 3))
    .setIndex(index);
}
