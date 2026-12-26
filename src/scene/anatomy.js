import { CatmullRomCurve3, LatheGeometry, Quaternion, TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { blend, carve, ellipsoid, limb, mirror, sculpt } from './sculpt.js';

const flip = ([x, y, z]) => [-x, y, z];
const lerp = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);

const FINGERS = [
  [[3.24, 7.75, 0.63], [3.32, 7.02, 0.74]],
  [[3.25, 7.7, 0.41], [3.36, 6.9, 0.47]],
  [[3.25, 7.72, 0.19], [3.35, 6.98, 0.2]],
  [[3.23, 7.8, -0.02], [3.31, 7.2, -0.06]],
  [[3.1, 8.3, 0.65], [3.12, 7.7, 1.0]],
];

const frame = blend(0.35,
  ellipsoid([0, 16.5, 0.05], [0.8, 1.02, 0.98]),
  ellipsoid([0, 15.85, 0.28], [0.58, 0.62, 0.68]),
  limb([0, 14.3, -0.15], [0, 15.8, -0.05], 0.62, 0.56),
  limb([0.3, 14.35, -0.1], [1.7, 13.98, -0.05], 0.36, 0.56),
  ellipsoid([0, 13.0, 0], [1.62, 1.6, 1.1]),
  ellipsoid([0.65, 13.15, 0.55], [0.75, 0.55, 0.55]),
  ellipsoid([0, 11.1, 0], [1.36, 1.7, 0.94]),
  ellipsoid([0, 9.6, -0.05], [1.62, 1.15, 1.05]),
  ellipsoid([0.75, 9.1, -0.55], [0.8, 0.8, 0.65]),
  limb([1.85, 13.95, -0.05], [2.55, 11.15, -0.1], 0.56, 0.39),
  limb([2.55, 11.15, -0.1], [3.08, 8.75, 0.25], 0.41, 0.3),
  limb([0.88, 9.1, 0], [0.97, 5.05, 0.05], 0.9, 0.53),
  limb([0.97, 5.05, 0.05], [0.97, 0.8, -0.1], 0.5, 0.3),
  ellipsoid([1.0, 3.75, -0.22], [0.52, 1.15, 0.52]),
  limb([0.97, 0.36, -0.25], [1.12, 0.22, 1.15], 0.35, 0.25));

export const skin = mirror(blend(0.08, frame,
  ellipsoid([3.19, 8.15, 0.3], [0.21, 0.66, 0.46]),
  ...FINGERS.map(([base, tip]) => limb(base, tip, 0.125, 0.09))));

export const skinGeometry = () => sculpt(skin, [-3.7, -0.2, -1.6], [3.7, 17.8, 1.7], 0.09);

const ripple = (part, size, frequency) => (x, y, z) =>
  part(x, y, z) + size * Math.sin(x * frequency) * Math.sin(y * frequency) * Math.sin(z * frequency);

const heart = blend(0.085,
  limb([0.1, 12.95, 0.3], [0.62, 12.3, 0.55], 0.42, 0.2),
  limb([-0.12, 12.8, 0.42], [0.42, 12.34, 0.62], 0.32, 0.17),
  ellipsoid([-0.32, 13.1, 0.22], [0.25, 0.3, 0.28]),
  ellipsoid([0.3, 13.29, 0.08], [0.28, 0.22, 0.22]));

const dome = blend(0.16,
  ellipsoid([-0.56, 11.6, 0.035], [0.7, 0.64, 0.61]),
  limb([-0.2, 11.74, 0.18], [0.53, 11.86, 0.26], 0.46, 0.13));
const liver = (x, y, z) => {
  const d = (x + 0.1 - 0.16 * (y - 11.65)) / 0.073;
  const groove = Math.exp(-d * d);
  return Math.max(dome(x, y, z) + 0.14 * groove * Math.max(0, z),
    11.56 + 0.32 * x - 0.52 * z + 0.07 * groove - y);
};

const lungSpace = blend(0.1, heart, ellipsoid([-0.6, 11.55, 0.1], [0.95, 0.72, 0.85]),
  ellipsoid([0.6, 11.4, 0.05], [0.85, 0.65, 0.8]));
const lungs = carve(blend(0.02,
  ellipsoid([-0.76, 13.05, -0.05], [0.56, 1.28, 0.74]),
  ellipsoid([0.78, 13.05, -0.05], [0.54, 1.25, 0.72])), (x, y, z) => lungSpace(x, y, z) - 0.05);

const renal = ellipsoid([0.6, 0, -0.42], [0.28, 0.51, 0.22], 0.14);
const kidney = (side, y) => (x, h, z) => {
  const u = side * x;
  const v = h - y;
  return renal(u - 0.48 * (0.88 - u) * Math.exp(-39 * v * v), v, z);
};
const pelvis = (side, y) => limb([side * 0.52, y + 0.035, -0.37], [side * 0.42, y - 0.05, -0.36], 0.105, 0.055, 0.85);

const ORGANS = [
  { name: 'Heart', system: 'heart', color: 0xb8323a, surface: 'fibres', shape: heart, min: [-0.8, 11.9, -0.4], max: [1.1, 13.7, 1.1], cell: 0.035 },
  { name: 'Liver', system: 'liver', color: 0x8a3324, surface: 'smooth', shape: liver, min: [-1.6, 10.8, -0.8], max: [0.9, 12.5, 1], cell: 0.045 },
  { name: 'Gallbladder', system: 'liver', color: 0x628342, surface: 'smooth',
    shape: limb([-0.63, 11.1, 0.405], [-0.45, 11.36, 0.18], 0.12, 0.05),
    min: [-0.83, 10.83, 0.08], max: [-0.32, 11.44, 0.65], cell: 0.032 },
  { name: 'Kidneys', system: 'kidneys', color: 0x9c3a30, surface: 'capsule', shape: blend(0.01, kidney(1, 10.95), kidney(-1, 10.75)),
    min: [-1.1, 10, -0.8], max: [1.1, 11.6, 0], cell: 0.035 },
  { name: 'Renal pelves', system: 'kidneys', color: 0xf1d8a0, surface: 'smooth', shape: blend(0.01, pelvis(1, 10.95), pelvis(-1, 10.75)),
    min: [-0.7, 10.57, -0.52], max: [0.7, 11.17, -0.22], cell: 0.025 },
  { name: 'Pancreas', system: 'pancreas', color: 0xd99a4a, surface: 'lobules', shape: ripple(blend(0.12,
    limb([-0.28, 10.62, 0.1], [-0.16, 10.92, 0.14], 0.17, 0.17),
    limb([-0.16, 10.92, 0.14], [0.35, 11.05, 0.12], 0.15, 0.12),
    limb([0.35, 11.05, 0.12], [0.92, 11.32, -0.2], 0.12, 0.07)), 0.012, 32),
    min: [-0.6, 10.3, -0.5], max: [1.2, 11.6, 0.5], cell: 0.03 },
  { name: 'Thyroid', system: 'thyroid', color: 0xe06a8a, surface: 'follicles', shape: mirror(blend(0.06,
    limb([0.15, 14.72, 0.3], [0.21, 15.08, 0.22], 0.1, 0.055),
    limb([0, 14.76, 0.36], [0.15, 14.74, 0.32], 0.055))),
    min: [-0.45, 14.5, 0], max: [0.45, 15.3, 0.6], cell: 0.025 },
  { name: 'Bladder', system: 'urinary', color: 0xe9c46a, surface: 'smooth', shape: blend(0.11,
    ellipsoid([0, 9.13, 0.32], [0.37, 0.26, 0.3]), limb([0, 8.94, 0.31], [0, 8.775, 0.3], 0.12, 0.068)),
    min: [-0.5, 8.6, -0.1], max: [0.5, 9.5, 0.8], cell: 0.04 },
  { name: 'Lungs', color: 0xd99aa6, surface: 'segments', opacity: 0.3, shape: lungs, min: [-1.5, 11.6, -1], max: [1.5, 14.5, 0.9], cell: 0.05 },
  { name: 'Stomach', color: 0xd08a7a, surface: 'capsule', opacity: 0.4, shape: blend(0.2,
    limb([0.6, 11.85, 0], [0.8, 11.4, 0.18], 0.32, 0.31),
    limb([0.8, 11.4, 0.18], [0.35, 10.98, 0.42], 0.27, 0.17),
    limb([0.35, 10.98, 0.42], [-0.08, 11.05, 0.36], 0.16, 0.1)),
    min: [-0.4, 10.5, -0.5], max: [1.3, 12.4, 0.8], cell: 0.045 },
  { name: 'Brain', color: 0xe3a7b3, surface: 'folds', opacity: 0.45, shape: ripple(mirror(
    ellipsoid([0.27, 16.72, -0.02], [0.32, 0.55, 0.7])), 0.03, 16),
    min: [-0.8, 15.9, -0.9], max: [0.8, 17.5, 0.9], cell: 0.04 },
];

export const organs = () => ORGANS.map(({ shape, min, max, cell, ...organ }) =>
  ({ ...organ, geometry: sculpt(shape, min, max, cell) }));

function tube(points, radius, sides = 8) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const length = curve.getLength();
  const geometry = new TubeGeometry(curve, Math.max(6, Math.ceil(length * 7)), radius, sides);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * length);
  return geometry;
}

function onHeart(start, end, bend) {
  return Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const p = lerp(start, end, t).map((n, axis) => n + bend[axis] * Math.sin(t * Math.PI));
    for (let step = 0; step < 6; step++) {
      const d = heart(...p);
      const slope = [0, 1, 2].map((axis) => heart(...p.map((n, k) => n + (k === axis ? 0.01 : 0))) - d);
      const length = Math.hypot(...slope) || 1;
      for (let axis = 0; axis < 3; axis++) p[axis] -= (slope[axis] / length) * d;
    }
    return p;
  });
}

export const coronaries = () => mergeGeometries([
  tube([[0.1, 13.0, 0.25], [0.04, 13.5, 0.22], [0.1, 13.76, 0.08], [0.21, 13.7, -0.12]], 0.125, 14),
  tube([[0.22, 13.0, 0.5], [0.24, 13.36, 0.4], [0.42, 13.5, 0.12]], 0.11, 14),
  tube([[-0.3, 13.1, 0.15], [-0.28, 13.6, 0.1], [-0.24, 13.85, 0.05]], 0.1, 14),
  ...[
    [[0.12, 13.2, 0.7], [0.6, 12.2, 0.85], [-0.09, 0, 0.1], 0.026],
    [[0.13, 13.0, 0.75], [0.62, 12.65, 0.75], [0.05, 0.09, 0.05], 0.018],
    [[0.27, 12.8, 0.8], [0.68, 12.4, 0.7], [0.05, 0.03, 0.05], 0.015],
    [[0.27, 12.75, 0.8], [0.18, 12.4, 0.95], [-0.05, 0, 0.05], 0.013],
    [[-0.05, 13.15, 0.65], [-0.2, 12.45, 0.65], [-0.22, 0, 0.05], 0.024],
    [[-0.25, 12.7, 0.75], [0.25, 12.3, 0.95], [-0.05, -0.1, 0.05], 0.015],
    [[-0.15, 12.95, 0.75], [0.05, 12.65, 0.9], [0, 0.03, 0.05], 0.012],
  ].map(([start, end, bend, radius]) => tube(onHeart(start, end, bend), radius, 6)),
]);

const bothSides = (points) => [points, points.map(flip)];

export const ureters = () => mergeGeometries([
  tube([[0.42, 10.9, -0.36], [0.36, 10.4, -0.25], [0.42, 9.6, -0.2], [0.2, 9.05, 0.15]], 0.035),
  tube([[-0.42, 10.7, -0.36], [-0.36, 10.3, -0.25], [-0.42, 9.6, -0.2], [-0.2, 9.05, 0.15]], 0.035),
]);

export const bowel = () => mergeGeometries([
  tube([[-0.85, 9.55, 0.3], [-0.92, 10.2, 0.3], [-0.85, 10.72, 0.3], [0, 10.6, 0.55], [0.85, 10.85, 0.2],
    [0.95, 10.1, 0.25], [0.85, 9.5, 0.2], [0.3, 9.45, -0.1], [0, 9.0, -0.4]], 0.17, 10),
  tube(Array.from({ length: 34 }, (_, i) => {
    const row = Math.floor(i / 5);
    const across = (i % 5) / 4;
    return [(row % 2 ? 1 - across : across) * 1.1 - 0.55, 10.3 - row * 0.13, 0.35 + 0.14 * Math.sin(i * 1.9)];
  }), 0.085),
]);

function bone(a, b, radius) {
  const from = new Vector3(...a);
  const along = new Vector3(...b).sub(from);
  const length = along.length();
  const profile = [[0, 0], [1.3, 0.02], [1.6, 0.06], [1.1, 0.16], [0.9, 0.35], [0.85, 0.6], [1.1, 0.84], [1.6, 0.94], [1.3, 0.98], [0, 1]]
    .map(([r, t]) => new Vector2(r * radius, t * length));
  return new LatheGeometry(profile, 10)
    .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize()))
    .translate(...a);
}

const chain = (a, b, radius, joints) => joints.slice(1).map((end, i) => bone(lerp(a, b, joints[i]), lerp(a, b, end - 0.02), radius));

const SPINE = new CatmullRomCurve3([
  [0, 15.75, -0.2], [0, 14.9, -0.22], [0, 13.7, -0.58], [0, 12.5, -0.68], [0, 11.4, -0.52], [0, 10.6, -0.38], [0, 9.95, -0.45],
].map((p) => new Vector3(...p)));

function spine() {
  const vertebra = sculpt(blend(0.1,
    limb([0, -0.25, 0], [0, 0.25, 0], 0.62),
    limb([0, 0, -0.5], [0, -0.45, -1.1], 0.2, 0.14),
    mirror(limb([0.3, 0, -0.55], [1.15, 0.05, -0.8], 0.2, 0.14))), [-1.5, -1.1, -1.9], [1.5, 1.1, 0.9], 0.16);
  return Array.from({ length: 24 }, (_, i) => {
    const t = (i + 0.5) / 24;
    const size = 0.15 + 0.14 * t;
    return vertebra.clone().scale(size, 0.17, size).translate(...SPINE.getPointAt(t));
  });
}

function ribs() {
  return Array.from({ length: 12 }, (_, i) => {
    const y = 14.0 - i * 0.235;
    const width = 0.62 + 0.57 * Math.sin(Math.min(1, (i + 1) / 7) * Math.PI / 2) - Math.max(0, i - 8) * 0.06;
    const depth = 0.42 + 0.36 * Math.min(1, (i + 1) / 5);
    const back = SPINE.getPointAt((i + 7.5) / 24);
    const path = [[0.14, y, back.z - 0.05], [width * 0.62, y - 0.02, -0.68 * Math.min(1, depth + 0.25)], [width, y - 0.32, -0.12]];
    if (i < 10) path.push([width * 0.78, y - 0.58, depth * 0.67]);
    if (i < 7) path.push([0.12, 13.72 - i * 0.2, 0.5 + 0.3 * Math.min(1, (i + 1) / 5)]);
    else if (i < 10) path.push([0.2 + (i - 6) * 0.17, 12.4 - (i - 6) * 0.2, 0.77 - (i - 6) * 0.03]);
    return bothSides(path).map((side) => tube(side, 0.05, 6));
  }).flat();
}

const HALF = [
  [[1.72, 13.95, -0.05], [2.52, 11.2, -0.1], 0.13],
  [[2.48, 11.05, -0.05], [3.02, 8.75, 0.38], 0.075],
  [[2.6, 11.15, -0.18], [3.1, 8.75, 0.14], 0.075],
  [[0.72, 9.25, -0.05], [1.2, 8.95, -0.05], 0.13],
  [[1.2, 9.05, -0.05], [0.96, 5.12, 0.05], 0.17],
  [[0.9, 4.95, 0.05], [0.94, 0.72, -0.05], 0.14],
  [[1.2, 4.75, -0.12], [1.13, 0.75, -0.12], 0.06],
  [[0.97, 0.55, 0], [0.97, 0.28, -0.42], 0.13],
];

export function skeleton() {
  const skull = carve(blend(0.15,
    ellipsoid([0, 16.67, -0.03], [0.68, 0.73, 0.82]),
    ellipsoid([0, 16.05, 0.38], [0.42, 0.42, 0.42])),
  mirror(blend(0.03, ellipsoid([0.25, 16.3, 0.82], [0.18, 0.15, 0.3]), ellipsoid([0, 15.98, 0.9], [0.1, 0.16, 0.25]))));
  const jaw = mirror(blend(0.06,
    limb([0.47, 16.1, 0], [0.43, 15.68, 0.12], 0.07, 0.09),
    limb([0.43, 15.68, 0.12], [0, 15.52, 0.68], 0.09, 0.11)));
  const pelvis = mirror(blend(0.1,
    carve(ellipsoid([0.72, 9.75, -0.2], [0.62, 0.62, 0.5], -0.35), ellipsoid([0.5, 9.95, 0.06], [0.62, 0.72, 0.55], -0.35)),
    limb([0.75, 9.25, -0.05], [0.08, 8.95, 0.42], 0.14, 0.1),
    limb([0.78, 9.15, -0.15], [0.5, 8.6, -0.25], 0.15, 0.13),
    limb([0.5, 8.6, -0.25], [0.1, 8.88, 0.36], 0.1, 0.08),
    limb([0, 9.85, -0.52], [0, 9.1, -0.72], 0.26, 0.07, 0.6)));
  const plates = blend(0.02,
    limb([0, 13.8, 0.55], [0, 12.42, 0.82], 0.13, 0.09, 0.6),
    mirror(blend(0.05,
      ellipsoid([0.92, 13.25, -0.57], [0.32, 0.6, 0.06], -0.25),
      limb([0.75, 13.55, -0.62], [1.6, 13.95, -0.25], 0.07, 0.09))));
  const half = [
    ...HALF.map((args) => bone(...args)),
    tube([[0.12, 13.9, 0.5], [0.8, 14.12, 0.32], [1.62, 14.2, -0.05]], 0.07, 6),
    ...FINGERS.flatMap(([base, tip], i) => i < 4
      ? [bone([3.1, 8.45, 0.37 - i * 0.06], base, 0.045), ...chain(base, tip, 0.038, [0, 0.45, 0.78, 0.98])]
      : [bone([3.1, 8.45, 0.39], base, 0.045), ...chain(base, tip, 0.042, [0, 0.55, 0.98])]),
    ...Array.from({ length: 5 }, (_, i) => {
      const x = 0.9 + i * 0.08;
      const toe = [x + 0.02, 0.21, 1.16 - i * 0.07];
      return [bone([0.92 + i * 0.05, 0.38, 0.1], lerp([0.92 + i * 0.05, 0.38, 0.1], toe, 0.65), 0.045),
        bone(lerp([0.92 + i * 0.05, 0.38, 0.1], toe, 0.68), toe, 0.035)];
    }).flat(),
  ];
  const parts = [
    sculpt(skull, [-0.9, 15.4, -1.1], [0.9, 17.6, 1], 0.05),
    sculpt(jaw, [-0.7, 15.3, -0.3], [0.7, 16.3, 0.95], 0.045),
    sculpt(pelvis, [-1.6, 8.3, -1.1], [1.6, 10.6, 0.7], 0.055),
    sculpt(plates, [-1.9, 12.2, -1], [1.9, 14.2, 1.1], 0.05),
    ...spine(),
    ...ribs(),
    ...half,
    ...half.map((geometry) => mirrored(geometry)),
  ];
  for (const part of parts) part.deleteAttribute('uv');
  return mergeGeometries(parts);
}

function mirrored(geometry) {
  const copy = geometry.clone().scale(-1, 1, 1);
  const index = copy.index.array;
  for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
  return copy;
}

const TRUNK = [
  [[[0.1, 13.2, 0.2], [0.02, 13.72, 0.15], [0.2, 13.8, -0.1], [0.22, 13.4, -0.38], [0.14, 12.3, -0.42], [0.08, 11, -0.2], [0.05, 10.1, -0.18]], 0.1],
  [[[0.05, 13.75, 0.05], [0.2, 14.3, 0.05], [0.28, 15, 0.08], [0.32, 15.8, 0]], 0.055],
  [[[0.05, 13.75, 0.05], [-0.2, 14.3, 0.05], [-0.28, 15, 0.08], [-0.32, 15.8, 0]], 0.055],
  [[[0.08, 10.98, -0.2], [0.25, 11, -0.3], [0.45, 10.95, -0.38]], 0.045],
  [[[0.08, 10.9, -0.2], [-0.25, 10.82, -0.3], [-0.45, 10.75, -0.38]], 0.045],
];
const LIMBS = [
  [[[0.12, 13.8, 0], [0.8, 14.05, 0.05], [1.6, 13.75, 0.05], [2.1, 12.5, 0.05], [2.5, 11.2, 0.12]], 0.06],
  [[[2.5, 11.2, 0.12], [2.75, 10.2, 0.2], [2.98, 8.8, 0.3], [3.2, 8.1, 0.34], [3.27, 7.6, 0.4]], 0.04],
  [[[2.5, 11.2, 0.12], [2.8, 10.2, -0.05], [3.06, 8.8, 0.17], [3.2, 8.1, 0.2], [3.27, 7.6, 0.2]], 0.035],
  [[[0.05, 10.12, -0.18], [0.4, 9.6, -0.1], [0.78, 9.1, 0.3], [0.85, 7.2, 0.25], [0.95, 5.4, -0.2], [0.95, 4.6, -0.2]], 0.07],
  [[[0.95, 4.6, -0.2], [0.85, 3, -0.25], [0.85, 0.9, -0.15], [0.95, 0.35, 0.2], [1.05, 0.25, 0.9]], 0.045],
  [[[0.95, 4.6, -0.2], [1.08, 3.4, 0.1], [0.98, 1.2, 0.02], [1.05, 0.4, 0.4]], 0.035],
];

function twigs(paths, count, random) {
  const grown = [];
  const grow = (start, direction, length, radius, depth) => {
    const points = [start];
    const heading = direction.clone().normalize();
    for (let i = 0; i < 4; i++) {
      heading.add(new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.7)).normalize();
      const next = points.at(-1).clone().addScaledVector(heading, length / 4);
      if (skin(...next) > -0.1) break;
      points.push(next);
    }
    if (points.length < 3) return;
    grown.push([points.map((p) => p.toArray()), radius]);
    if (depth) for (let i = 1; i < points.length; i++) grow(points[i], heading.clone().add(new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(2)), length * 0.6, radius * 0.6, depth - 1);
  };
  for (const [points, radius] of paths) {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    for (let i = 0; i < count; i++) {
      const t = (i + random()) / count;
      const sideways = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(2);
      grow(curve.getPoint(t), curve.getTangent(t).add(sideways), 0.7 + random() * 0.6, radius * 0.4, 1);
    }
  }
  return grown;
}

function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function vessels() {
  const limbs = LIMBS.flatMap(([points, radius]) => bothSides(points).map((side) => [side, radius]));
  const arteries = [...TRUNK, ...limbs];
  const shift = ([x, y, z]) => [x - (y > 7 && Math.abs(x) < 0.3 ? 0.2 : Math.sign(x) * 0.06), y, z - 0.02];
  const veins = arteries.map(([points, radius]) => [points.map(shift), radius * 1.05]);
  const random = seeded(7);
  const draw = (paths, grown) => mergeGeometries([
    ...paths.map(([points, radius]) => tube(points, radius, 8)),
    ...grown.map(([points, radius]) => tube(points, radius, 4)),
  ]);
  return {
    arteries: draw(arteries, twigs(arteries, 7, random)),
    veins: draw(veins, twigs(veins, 5, random)),
  };
}
