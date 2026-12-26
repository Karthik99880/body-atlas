import test from 'node:test';
import assert from 'node:assert/strict';
import { bowel, coronaries, organs, skeleton, skin, skinGeometry, ureters, vessels } from './anatomy.js';
import { ellipsoid, sculpt } from './sculpt.js';
import { SYSTEMS } from '../data/schema.js';
import { PARTS } from './parts.js';

const points = (geometry) => {
  const { array } = geometry.attributes.position;
  return Array.from({ length: array.length / 3 }, (_, i) => array.slice(i * 3, i * 3 + 3));
};

test('sculpt makes a closed sphere facing outwards', () => {
  const sphere = sculpt(ellipsoid([0, 0, 0], [1, 1, 1]), [-1.3, -1.3, -1.3], [1.3, 1.3, 1.3], 0.1);
  for (const p of points(sphere)) assert.ok(Math.abs(Math.hypot(...p) - 1) < 0.03);
  const edges = new Map();
  const index = sphere.index.array;
  let volume = 0;
  const at = points(sphere);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    for (const edge of [[a, b], [b, c], [c, a]]) {
      const key = edge.sort((m, n) => m - n).join();
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
    const [p, q, r] = [at[a], at[b], at[c]];
    volume += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
  }
  assert.ok([...edges.values()].every((n) => n === 2));
  assert.ok(Math.abs(volume - (4 / 3) * Math.PI) < 0.1);
});

test('everything sits inside the skin', () => {
  const { arteries, veins } = vessels();
  const parts = [...organs(), ...Object.entries({ skeleton: skeleton(), ureters: ureters(), bowel: bowel(), coronaries: coronaries(), arteries, veins })
    .map(([name, geometry]) => ({ name, geometry }))];
  for (const { name, geometry } of parts) {
    const all = points(geometry);
    assert.ok(all.length > 100, `${name} is empty`);
    const worst = all.reduce((a, b) => (skin(...a) > skin(...b) ? a : b));
    assert.ok(skin(...worst) < 0, `${name} pokes out by ${skin(...worst).toFixed(2)} at ${[...worst].map((n) => n.toFixed(2))}`);
  }
});

test('organs are on the correct side and match body systems', () => {
  const middle = Object.fromEntries(organs().map(({ name, geometry }) => {
    geometry.computeBoundingBox();
    return [name, geometry.boundingBox.min.x + geometry.boundingBox.max.x];
  }));
  assert.ok(middle.Heart > 0 && middle.Stomach > 0 && middle.Liver < 0);
  for (const { system } of organs()) assert.ok(!system || SYSTEMS.includes(system));
  assert.ok(skinGeometry().index.count > 1000);
});

test('every pointer sits on the part it names', () => {
  const { arteries, veins } = vessels();
  const surfaces = { ...Object.fromEntries(organs().map(({ name, geometry }) => [name, geometry])),
    Bones: skeleton(), Ureters: ureters(), Coronaries: coronaries(), Arteries: arteries, Veins: veins };
  for (const [system, parts] of Object.entries(PARTS)) {
    assert.ok(SYSTEMS.includes(system));
    for (const { name, at, on } of parts) {
      const nearest = points(surfaces[on]).reduce((best, p) => {
        const gap = Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]);
        return gap < best.gap ? { gap, p } : best;
      }, { gap: Infinity });
      assert.ok(nearest.gap < 0.09, `${system}, ${name} is ${nearest.gap.toFixed(2)} away, nearest ${[...nearest.p].map((n) => n.toFixed(2))}`);
    }
  }
});
