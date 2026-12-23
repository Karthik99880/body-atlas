import { svg } from '../dom.js';

const ANCHORS = {
  blood: [100, 62], heart: [106, 74], liver: [88, 92], kidneys: [86, 108], pancreas: [104, 104],
  thyroid: [100, 45], bones: [112, 172], urinary: [100, 130], 'whole-body': [62, 100],
};

const line = (points, width, color) => svg('polyline', {
  points, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
});
const oval = (cx, cy, rx, ry, color, turn = 0) => svg('ellipse', { cx, cy, rx, ry, fill: color, transform: `rotate(${turn} ${cx} ${cy})` });

export function createFlat(view, { onPick }) {
  const body = '#1f5f86';
  const part = (system, ...shapes) => {
    const group = svg('g', { class: 'organ' }, ...shapes);
    group.onclick = () => onPick(system);
    group.dataset.system = system;
    return group;
  };
  const picture = svg('svg', { viewBox: '0 0 200 240', role: 'img', 'aria-label': 'Illustrative 2D body', class: 'flat' },
    part('whole-body', oval(100, 24, 11, 15, body), line('100,40 100,48', 12, body), line('78,60 122,60', 18, body),
      line('100,66 100,120', 40, body), line('72,62 62,102 55,136', 10, body), line('128,62 138,102 145,136', 10, body),
      line('90,124 88,176 88,222', 17, body), line('110,124 112,176 112,222', 17, body)),
    part('bones', line('100,46 100,122', 3, '#dcebf7'), line('90,128 88,176 88,220', 3, '#dcebf7'), line('110,128 112,176 112,220', 3, '#dcebf7')),
    part('blood', line('97,40 97,122 91,130 90,214', 1.8, '#ff5262'), line('103,40 103,122 109,130 110,214', 1.8, '#5b8dff')),
    part('thyroid', oval(97, 46, 2.5, 4, '#e88aa3'), oval(103, 46, 2.5, 4, '#e88aa3')),
    part('heart', oval(105, 75, 7, 10, '#e0505b', -30)),
    part('kidneys', oval(86, 108, 4, 7, '#c4584e'), oval(114, 106, 4, 7, '#c4584e')),
    part('liver', oval(91, 92, 14, 7, '#b5563f', -8)),
    part('pancreas', oval(104, 102, 11, 3, '#f0b45c', -12)),
    part('urinary', oval(100, 130, 6, 5, '#e9c46a')));
  view.prepend(picture);
  const idle = () => {};
  return {
    flat: true,
    focus(system) {
      for (const group of picture.children) {
        group.style.opacity = !ANCHORS[system] || system === 'whole-body' || group.dataset.system === system ? 1 : 0.3;
      }
    },
    reset: idle, setLayer: idle, setPaused: idle, setCalm: idle,
    anchor(system) {
      const [x, y] = ANCHORS[system];
      const box = view.getBoundingClientRect();
      const point = new DOMPoint(x, y).matrixTransform(picture.getScreenCTM());
      return { x: point.x - box.left, y: point.y - box.top };
    },
  };
}
