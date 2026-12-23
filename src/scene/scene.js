import {
  AdditiveBlending, BackSide, BufferGeometry, CircleGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PMREMGenerator, Points, PointsMaterial,
  PolarGridHelper, Raycaster, RingGeometry, Scene, ShaderMaterial, ShadowMaterial, SphereGeometry, Spherical, Vector2,
  Vector3, WebGLRenderer,
} from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bowel, coronaries, organs, skeleton, skinGeometry, ureters, vessels } from './anatomy.js';
import { blood, breath, flesh, glass, time } from './materials.js';

const CYAN = 0x5fe0f0;

const WHOLE = { at: [0, 8.8, 0], radius: 9.8, turn: 0.2 };
const VIEWS = {
  blood: { at: [0, 12.2, 0], radius: 3.9, turn: 0.15, anchor: [0.15, 13.75, 0.1] },
  heart: { at: [0.12, 12.75, 0.35], radius: 1.35, turn: 0.1, anchor: [0.12, 12.75, 0.5] },
  liver: { at: [-0.35, 11.6, 0.1], radius: 1.6, turn: -0.15, anchor: [-0.6, 11.6, 0.5] },
  kidneys: { at: [0, 10.8, -0.35], radius: 1.45, turn: 0.1, anchor: [-0.62, 10.75, -0.3] },
  pancreas: { at: [0.3, 10.95, 0], radius: 1.2, turn: 0.1, anchor: [0.3, 11.03, 0.2] },
  thyroid: { at: [0, 14.9, 0.2], radius: 0.95, turn: 0.1, anchor: [0, 14.8, 0.35] },
  bones: { at: [0, 8.8, 0], radius: 9.8, turn: -0.35, anchor: [1.0, 6.8, 0] },
  urinary: { at: [0, 9.8, 0], radius: 1.7, turn: 0.2, anchor: [0, 9.1, 0.4] },
  'whole-body': { ...WHOLE, anchor: [-2.2, 12.6, 0.1] },
};

const LAYERS = { Arteries: 'vessels', Veins: 'vessels', Bones: 'skeleton', Body: 'skin' };
const layerOf = (mesh) => LAYERS[mesh.name] ?? 'organs';
const RELATED = { heart: ['Arteries', 'Veins'], urinary: ['Kidneys'] };
const AROUND = { organs: 0.1, vessels: 0.16, skeleton: 0.22, skin: 0.55 };

function lab(scene) {
  scene.background = new Color(0x061226);
  scene.add(new HemisphereLight(0xbfe8ff, 0x10203c, 0.45));
  const key = new DirectionalLight(0xfff4ea, 2.3);
  key.target.position.set(0, 11.5, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 7, bottom: -14, near: 1, far: 50 });
  const back = new DirectionalLight(CYAN, 1.6);
  back.position.set(8, 14, -12);
  scene.add(key, key.target, back);

  const backdrop = new Mesh(new SphereGeometry(60, 32, 16), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vPlace; void main() { vPlace = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vPlace;
      void main() {
        gl_FragColor = vec4(mix(vec3(0.002, 0.006, 0.018), vec3(0.005, 0.022, 0.06), exp(-pow(vPlace.y * 2.6, 2.0))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const grid = new PolarGridHelper(16, 24, 10, 72, 0x1d5a80, 0x12395c);
  grid.position.y = -0.12;
  grid.material.transparent = true;
  grid.material.opacity = 0.5;
  const disc = new CircleGeometry(4.4, 72).rotateX(-Math.PI / 2);
  const pad = new Mesh(disc, new MeshBasicMaterial({ color: 0x0b2f4d, transparent: true, opacity: 0.6, depthWrite: false }));
  pad.position.y = -0.11;
  const shade = new Mesh(disc, new ShadowMaterial({ opacity: 0.5, depthWrite: false }));
  shade.position.y = -0.105;
  shade.receiveShadow = true;
  scene.add(backdrop, grid, pad, shade);

  const ring = (inner, outer, opacity) => new Mesh(new RingGeometry(inner, outer, 96).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: CYAN, transparent: true, opacity, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }));
  scene.add(...[[4.3, 4.4], [4.7, 4.73]].map(([inner, outer]) => ring(inner, outer, 0.7).translateY(-0.1)));
  const scanner = new Group().add(ring(4.2, 4.28, 0.85), ring(3.75, 4.2, 0.07));
  scene.add(scanner);

  const spots = Array.from({ length: 900 }, (_, i) => (i % 3 === 1 ? Math.random() * 20 : (Math.random() - 0.5) * 30));
  const dust = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(spots, 3)),
    new PointsMaterial({ color: CYAN, size: 0.05, transparent: true, opacity: 0.45, depthWrite: false, blending: AdditiveBlending }));
  scene.add(dust);
  return { key, scanner, dust };
}

const thump = (t, at) => Math.exp(-(((t - at) / 0.055) ** 2));

export function createScene(view, { onPick, onHover, onFrame }) {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', 'Illustrative 3D body. Arrow keys rotate, plus and minus zoom. Use the body systems menu to choose an organ.');

  const scene = new Scene();
  const { key, scanner, dust } = lab(scene);
  const studio = new PMREMGenerator(renderer);
  scene.environment = studio.fromScene(new RoomEnvironment()).texture;
  scene.environmentIntensity = 0.35;
  studio.dispose();

  const camera = new PerspectiveCamera(34, 1, 0.1, 150);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.zoomToCursor = true;
  controls.minDistance = 1.2;
  controls.maxPolarAngle = Math.PI * 0.62;

  const parts = [];
  const add = (name, system, geometry, material, order = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.name = name;
    Object.assign(mesh.userData, { system, fade: 1, glow: 0, opacity: material.opacity, solid: material.depthWrite });
    scene.add(mesh);
    parts.push(mesh);
    return mesh;
  };

  const { arteries, veins } = vessels();
  add('Arteries', 'blood', arteries, blood(0xff3b4e, 1));
  add('Veins', 'blood', veins, blood(0x3f7dff, -1));
  for (const { name, system, color, surface, opacity, geometry } of organs()) {
    geometry.computeBoundingBox();
    const middle = geometry.boundingBox.getCenter(new Vector3());
    geometry.translate(-middle.x, -middle.y, -middle.z);
    const mesh = add(name, system, geometry, flesh(color, surface, opacity), opacity ? 1 : 0);
    mesh.position.copy(middle);
    mesh.receiveShadow = !opacity;
  }
  add('Ureters', 'urinary', ureters(), flesh(0xe9c46a, 'capsule'));
  add('Bowel', undefined, bowel(), flesh(0xc98577, 'capsule', 0.3), 1);
  add('Bones', 'bones', skeleton(), glass(0xdfeeff, { base: 0.05, rim: 0.5 }), 2);
  add('Body', 'whole-body', skinGeometry(), glass(0x3fc4e8, { base: 0.015, rim: 0.75, scan: 0.35 }), 3);

  const named = Object.fromEntries(parts.map((mesh) => [mesh.name, mesh]));
  const { x, y, z } = named.Heart.position;
  const crown = new Mesh(coronaries().translate(-x, -y, -z), flesh(0xc92f3a, 'smooth'));
  crown.userData = { fade: 1, glow: 0, opacity: 1, solid: true, follows: named.Heart };
  named.Heart.add(crown);

  const hiddenLayers = new Set();
  function paint(mesh) {
    const { fade, glow, opacity, solid } = mesh.userData;
    const shown = hiddenLayers.has(layerOf(mesh)) ? 0 : fade;
    mesh.visible = shown > 0.01;
    const { material } = mesh;
    if (material.uniforms) {
      material.uniforms.uFade.value = shown;
      material.uniforms.uGlow.value = glow;
    } else {
      material.opacity = opacity * shown;
      material.emissiveIntensity = 0.04 + glow * 0.05;
    }
    material.depthWrite = solid && shown > 0.99;
    mesh.castShadow = material.depthWrite && !material.uniforms;
    if (mesh === named.Heart) {
      crown.material.opacity = shown;
      crown.material.depthWrite = shown > 0.99;
    }
  }

  const raycaster = new Raycaster();
  const inFront = (mesh) => mesh.userData.system && layerOf(mesh) === 'organs';
  const depthOrder = [inFront, (mesh) => ['vessels', 'skeleton'].includes(layerOf(mesh)), (mesh) => mesh.name === 'Body'];
  function pick(event) {
    const box = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    for (const group of depthOrder) {
      const [hit] = raycaster.intersectObjects(parts.filter((mesh) => mesh.visible && group(mesh)), false);
      if (hit) return hit.object;
    }
    return null;
  }

  let calm = false;
  let paused = false;
  let current = null;
  let flight = null;

  function place({ at, radius, turn }) {
    const reach = radius / Math.tan((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect * (radius > 5 ? 2 : 0.85));
    return { at: new Vector3(...at), reach, polar: 1.48, turn };
  }

  function fly(view) {
    flight?.kill();
    const goal = place(view);
    const start = new Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const target = controls.target.clone();
    const spin = Math.atan2(Math.sin(goal.turn - start.theta), Math.cos(goal.turn - start.theta));
    const move = { t: 0 };
    const put = () => {
      const { t } = move;
      controls.target.lerpVectors(target, goal.at, t);
      camera.position.copy(controls.target).add(new Vector3().setFromSphericalCoords(
        start.radius * (goal.reach / start.radius) ** t, start.phi + (goal.polar - start.phi) * t, start.theta + spin * t));
      camera.lookAt(controls.target);
    };
    controls.enabled = false;
    const land = () => { controls.enabled = true; controls.update(); };
    flight = gsap.to(move, { t: 1, duration: calm || paused ? 0 : 1.8, ease: 'power2.inOut', onUpdate: put, onComplete: () => { put(); land(); }, onInterrupt: land });
  }

  function focus(system, isolate = false, move = true) {
    const view = VIEWS[system];
    const whole = !view || (system === 'whole-body' && !isolate);
    for (const mesh of parts) {
      const chosen = mesh.userData.system === system;
      const fade = whole || chosen ? 1 : isolate ? 0
        : RELATED[system]?.includes(mesh.name) ? 0.4 : AROUND[layerOf(mesh)];
      gsap.killTweensOf(mesh.userData);
      gsap.to(mesh.userData, { fade, glow: chosen ? 1 : 0, duration: calm || paused ? 0 : 1.2, onUpdate: paint, onUpdateParams: [mesh], onComplete: paint, onCompleteParams: [mesh] });
    }
    current = system;
    if (move) fly(view ?? WHOLE);
  }

  const KEYS = {
    ArrowLeft: [-0.15, 0, 1], ArrowRight: [0.15, 0, 1], ArrowUp: [0, -0.1, 1], ArrowDown: [0, 0.1, 1],
    '+': [0, 0, 0.85], '=': [0, 0, 0.85], '-': [0, 0, 1.18],
  };
  canvas.addEventListener('keydown', (event) => {
    const change = KEYS[event.key];
    if (!change || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    flight?.kill();
    const spot = new Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    spot.theta += change[0];
    spot.phi = Math.min(controls.maxPolarAngle, Math.max(0.1, spot.phi + change[1]));
    spot.radius = Math.min(controls.maxDistance, Math.max(controls.minDistance, spot.radius * change[2]));
    camera.position.setFromSpherical(spot).add(controls.target);
    controls.update();
  });

  let pressed = null;
  let pointer = null;
  canvas.addEventListener('pointerdown', (event) => { pressed = event; flight?.kill(); });
  canvas.addEventListener('wheel', () => flight?.kill(), { passive: true });
  canvas.addEventListener('pointerup', (event) => {
    if (pressed && Math.hypot(event.clientX - pressed.clientX, event.clientY - pressed.clientY) < 6) {
      const system = pick(event)?.userData.system;
      if (system) onPick(system);
    }
    pressed = null;
  });
  canvas.addEventListener('pointermove', (event) => { pointer = event.pointerType === 'mouse' && !event.buttons ? event : null; });
  canvas.addEventListener('pointerleave', () => { pointer = null; onHover(null); });

  function resize() {
    const width = view.clientWidth || 1;
    const height = view.clientHeight || 1;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    controls.maxDistance = Math.max(60, place(WHOLE).reach * 1.3);
  }
  resize();
  const { at, reach, polar, turn } = place(WHOLE);
  controls.target.copy(at);
  camera.position.copy(at).add(new Vector3().setFromSphericalCoords(reach, polar, turn));
  controls.update();
  new ResizeObserver(resize).observe(view);

  let last = 0;
  renderer.setAnimationLoop((now) => {
    const step = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (document.querySelector('dialog[open]')) return;
    if (!paused && !calm) time.value += step;
    const t = time.value;
    const beat = (t * 1.1) % 1;
    const squeeze = 0.07 * thump(beat, 0.12) + 0.045 * thump(beat, 0.4);
    breath.value = 0.5 - 0.5 * Math.cos(t * 1.5);
    named.Heart.scale.setScalar(1 - squeeze);
    named.Lungs.scale.set(1 + 0.02 * breath.value, 1 + 0.03 * breath.value, 1 + 0.05 * breath.value);
    scanner.position.y = 9 + 8.6 * Math.sin(t * 0.35);
    dust.rotation.y = t * 0.02;
    key.position.set(-5 + 5 * Math.sin(t * 0.4), 21, 15);
    if (pointer) {
      const mesh = pick(pointer);
      canvas.style.cursor = mesh ? 'pointer' : '';
      onHover(mesh?.name, pointer);
      pointer = null;
    }
    if (controls.enabled) controls.update();
    renderer.render(scene, camera);
    onFrame();
  });

  parts.forEach(paint);
  view.prepend(canvas);
  return {
    focus,
    reset: () => fly(VIEWS[current] ?? WHOLE),
    setLayer(layer, shown) {
      if (shown) hiddenLayers.delete(layer);
      else hiddenLayers.add(layer);
      parts.forEach(paint);
    },
    setPaused(on) {
      paused = on;
      flight?.paused(on);
    },
    setCalm(on) { calm = on; },
    anchor(system) {
      const point = new Vector3(...VIEWS[system].anchor).project(camera);
      return { x: ((point.x + 1) / 2) * view.clientWidth, y: ((1 - point.y) / 2) * view.clientHeight };
    },
  };
}
