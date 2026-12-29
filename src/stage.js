import { $, el, svg, titleOf } from './dom.js';
import { SYSTEMS } from './data/schema.js';
import { PARTS } from './scene/parts.js';
import { createFlat } from './scene/flat.js';
import { createScene } from './scene/scene.js';

const EVERYWHERE = ['blood', 'whole-body', 'other'];
const PLACED = SYSTEMS.filter((system) => !EVERYWHERE.includes(system));

export function createStage({ onSelect, storyFor, tests, outside }) {
  const stopList = () => [...SYSTEMS.filter((system) => tests(system)), 'doctor'];
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let body = null;
  let current = 'all';
  let touring = false;
  let isolated = false;
  let narrating = false;
  let paused = false;
  let voice = null;
  let tags = [];
  const rail = matchMedia('(min-width: 861px)');

  const pressed = (button, on) => button.setAttribute('aria-pressed', on);

  function findVoice() {
    const local = (window.speechSynthesis?.getVoices() ?? []).filter((v) => v.localService && v.lang.startsWith('en'));
    voice = local.find((v) => v.lang === 'en-IN') ?? local.find((v) => v.lang === 'en-GB') ?? local[0] ?? null;
    $('narrate').disabled = !voice;
    $('narrate').title = voice ? '' : 'No on-device English voice was found';
  }

  function speak() {
    window.speechSynthesis?.cancel();
    if (!narrating || paused || !voice || (current === 'all' && !touring)) return;
    const speech = new SpeechSynthesisUtterance(storyFor(current));
    speech.voice = voice;
    speech.lang = voice.lang;
    speechSynthesis.speak(speech);
  }

  function layoutTags() {
    if (!tags.length) return;
    const { clientWidth: width, clientHeight: height } = $('view');
    const narrow = width < 560;
    const box = $('view').getBoundingClientRect();
    for (const tag of tags.filter((item) => item.menu)) {
      const row = tag.button.getBoundingClientRect();
      tag.edge = row.right - box.left;
      tag.y = row.top + row.height / 2 - box.top;
    }
    const left = rail.matches ? $('systems').offsetWidth + 28 : narrow ? 6 : 24;
    for (const side of [0, 1]) {
      const column = tags.filter((tag) => !tag.menu && tag.side === side);
      const space = narrow ? 8 : 24;
      const total = column.reduce((sum, tag) => sum + tag.button.offsetHeight + space, -space);
      let top = Math.max(4, (height - total) / 2);
      column.forEach((tag) => {
        tag.y = top + tag.button.offsetHeight / 2;
        top += tag.button.offsetHeight + space;
        tag.button.style.top = `${tag.y}px`;
        tag.button.style[side ? 'right' : 'left'] = `${side ? (narrow ? 6 : 24) : left}px`;
        tag.edge = side ? tag.button.offsetLeft : tag.button.offsetLeft + tag.button.offsetWidth;
      });
    }
  }

  function moveLines() {
    if (!body) return;
    for (const { line, dot, spot, edge, y } of tags) {
      const point = body.anchor(spot);
      line.setAttribute('x1', edge);
      line.setAttribute('y1', y);
      line.setAttribute('x2', point.x);
      line.setAttribute('y2', point.y);
      dot.setAttribute('cx', point.x);
      dot.setAttribute('cy', point.y);
    }
  }

  function partTags(lines) {
    if (body?.flat) return [];
    const byX = [...(PARTS[current] ?? [])].sort((a, b) => a.at[0] - b.at[0]);
    return byX.map((part, i) => ({ ...part, side: i < byX.length / 2 ? 0 : 1 }))
      .sort((a, b) => b.at[1] - a.at[1])
      .map(({ name, note, at, side }) => {
        const button = el('div', { className: 'tag part' }, el('strong', {}, name), el('span', {}, note));
        const line = svg('line', { class: 'part' });
        const dot = svg('circle', { r: 5, class: 'part' });
        lines.append(line, dot);
        return { button, line, dot, spot: at, side };
      });
  }

  function showTags() {
    const lines = svg('svg', { 'aria-hidden': 'true' });
    const overview = !SYSTEMS.includes(current);
    const items = !overview || ['ask', 'doctor'].includes(current) || rail.matches ? [] : PLACED.filter(tests);
    if (body) items.sort((a, b) => body.anchor(a).y - body.anchor(b).y);
    tags = overview ? items.map((system, i) => {
      const tone = outside(system) ? 'outside' : '';
      const button = el('button', { type: 'button', className: `tag ${tone}`, onclick: () => onSelect(system) }, titleOf(system));
      const line = svg('line', { class: tone });
      const dot = svg('circle', { r: 3.5, class: tone });
      lines.append(line, dot);
      return { button, line, dot, spot: system, side: i % 2 };
    }) : partTags(lines);
    $('tags').replaceChildren(lines, ...tags.map((tag) => tag.button));
    if (overview && !['ask', 'doctor'].includes(current) && rail.matches) {
      for (const button of $('systems').children) {
        const { system } = button.dataset;
        if (!PLACED.includes(system) || !tests(system)) continue;
        const tone = outside(system) ? 'outside' : '';
        const line = svg('line', { class: tone });
        const dot = svg('circle', { r: 3.5, class: tone });
        lines.append(line, dot);
        const lit = (on) => { for (const mark of [line, dot]) mark.classList.toggle('lit', on); };
        button.onpointerenter = button.onfocus = () => lit(true);
        button.onpointerleave = button.onblur = () => lit(false);
        tags.push({ button, line, dot, spot: system, menu: true });
      }
    }
    layoutTags();
    moveLines();
  }

  function revealLayer() {
    const layer = { blood: 'vessels', bones: 'skeleton', 'whole-body': 'skin' }[current] ?? 'organs';
    const box = $('layers').querySelector(`[value="${layer}"]`);
    if (!SYSTEMS.includes(current) || box.checked) return;
    box.checked = true;
    body?.setLayer(layer, true);
  }

  function show(system) {
    const changed = system !== current;
    current = system;
    if (changed) isolated = false;
    const organ = SYSTEMS.includes(system);
    $('isolate').disabled = !organ || body?.flat;
    pressed($('isolate'), isolated);
    $('reset').disabled = Boolean(body?.flat);
    const stops = stopList();
    const stop = stops.indexOf(system);
    if (touring && stop < 0) touring = false;
    $('tour').hidden = !touring;
    $('start').hidden = touring || system === 'all';
    if (touring) {
      $('tour-step').textContent = `${stop + 1} of ${stops.length}: ${titleOf(system)}`;
      $('tour-back').disabled = stop === 0;
      $('tour-next').textContent = stop === stops.length - 1 ? 'Finish' : 'Next';
    }
    revealLayer();
    body?.focus(system, isolated);
    showTags();
    speak();
  }

  const go = (step) => {
    const stops = stopList();
    const next = stops[stops.indexOf(current) + step];
    if (next) onSelect(next);
    else endTour();
  };
  const startTour = () => { touring = true; onSelect(stopList()[0]); $('tour-next').focus(); };
  function endTour() { touring = false; onSelect('all'); $('welcome-tour').focus(); }

  function setCalm(on) {
    pressed($('calm'), on);
    body?.setCalm(on);
    document.body.classList.toggle('calm', on);
  }

  function hover(name, event) {
    const label = $('organ-name');
    label.hidden = !name;
    if (!name) return;
    const box = $('view').getBoundingClientRect();
    label.textContent = name;
    label.style.left = `${event.clientX - box.left}px`;
    label.style.top = `${event.clientY - box.top}px`;
  }

  function build() {
    const handlers = { onPick: onSelect, onHover: hover, onFrame: moveLines, inset: () => (rail.matches ? $('systems').offsetWidth + 12 : 0) };
    try {
      body = createScene($('view'), handlers);
      $('stage-status').hidden = true;
    } catch {
      $('view').querySelector('canvas')?.remove();
      body = createFlat($('view'), handlers);
      $('stage-status').textContent = '3D isn\'t available on this device, so this is a simple 2D view.';
      $('stage-status').classList.add('note');
      for (const id of ['reset', 'isolate', 'pause', 'calm', 'layers']) $(id).hidden = true;
    }
    setCalm(calmQuery.matches);
    body.focus(current, isolated);
    showTags();
  }

  $('welcome-tour').onclick = startTour;
  $('start').onclick = startTour;
  $('tour-back').onclick = () => go(-1);
  $('tour-next').onclick = () => go(1);
  $('tour-end').onclick = endTour;
  $('reset').onclick = () => body?.reset();
  $('isolate').onclick = () => {
    isolated = !isolated;
    pressed($('isolate'), isolated);
    revealLayer();
    body?.focus(current, isolated);
  };
  $('pause').onclick = () => {
    paused = !paused;
    pressed($('pause'), paused);
    body?.setPaused(paused);
    speak();
  };
  $('narrate').onclick = () => {
    narrating = !narrating;
    pressed($('narrate'), narrating);
    speak();
  };
  $('calm').onclick = () => setCalm($('calm').getAttribute('aria-pressed') !== 'true');
  calmQuery.onchange = () => setCalm(calmQuery.matches);
  for (const box of $('layers').querySelectorAll('input')) box.onchange = () => body?.setLayer(box.value, box.checked);
  document.addEventListener('click', (event) => { if (!$('layers').contains(event.target)) $('layers').open = false; });
  $('systems').addEventListener('scroll', () => { layoutTags(); moveLines(); }, { passive: true });
  rail.onchange = () => body && showTags();
  addEventListener('pagehide', () => window.speechSynthesis?.cancel());
  new ResizeObserver(() => { layoutTags(); moveLines(); }).observe($('view'));
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = findVoice;
  findVoice();
  setTimeout(build, 50);
  return { show };
}
