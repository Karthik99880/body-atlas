import {
  AdditiveBlending, BackSide, BufferGeometry, CircleGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, Points, PointsMaterial,
  PolarGridHelper, Raycaster, RingGeometry, Scene, ShaderMaterial, SphereGeometry, Vector2, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { bowel, organs, skeleton, skinGeometry, ureters, vessels } from './anatomy.js';

const CYAN = 0x5fe0f0;
const time = { value: 0 };
const breath = { value: 0 };

const CHEST = `
  float chest = exp(-pow((position.y - 12.9) / 1.3, 2.0)) * (1.0 - smoothstep(1.5, 1.9, abs(position.x)));
  vec3 moved = position + vec3(position.x * 0.02, 0.0, position.z * 0.05) * chest * uBreath;`;

function glass(color, { base, rim, scan = 0 }) {
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(color) }, uBase: { value: base }, uRim: { value: rim }, uScan: { value: scan },
      uGlow: { value: 0 }, uTime: time, uBreath: breath,
    },
    vertexShader: `
      uniform float uBreath;
      varying vec3 vNormal, vView;
      varying float vHeight;
      void main() {
        ${CHEST}
        vec4 view = modelViewMatrix * vec4(moved, 1.0);
        vNormal = normalMatrix * normal;
        vView = -view.xyz;
        vHeight = moved.y;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uBase, uRim, uScan, uGlow, uTime;
      varying vec3 vNormal, vView;
      varying float vHeight;
      void main() {
        float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
        float line = exp(-pow((vHeight - (9.0 + 8.6 * sin(uTime * 0.35))) * 6.0, 2.0)) * uScan;
        gl_FragColor = vec4(uColor, uBase + pow(edge, 2.2) * uRim + line + uGlow * (0.15 + edge * 0.5));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
}

function blood(color, direction) {
  return new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uDirection: { value: direction }, uGlow: { value: 0 }, uTime: time },
    vertexShader: `
      varying float vAlong;
      varying vec3 vNormal, vView;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vAlong = uv.x;
        vNormal = normalMatrix * normal;
        vView = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uDirection, uGlow, uTime;
      varying float vAlong;
      varying vec3 vNormal, vView;
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        float pulse = pow(0.5 + 0.5 * sin(vAlong * 5.0 - uDirection * uTime * 4.0), 8.0);
        vec3 lit = uColor * (0.35 + facing * 0.5 + uGlow * 0.6) + mix(uColor, vec3(1.0), 0.45) * pulse * (0.55 + uGlow);
        gl_FragColor = vec4(lit, 0.85);
        #include <colorspace_fragment>
      }`,
    transparent: true,
  });
}

function flesh(color, opacity = 1) {
  return new MeshPhysicalMaterial({
    color, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35,
    emissive: color, emissiveIntensity: 0.12, transparent: opacity < 1, opacity, depthWrite: opacity === 1,
  });
}

function lab(scene) {
  scene.background = new Color(0x061226);
  scene.add(new HemisphereLight(0xbfe8ff, 0x10203c, 1.6));
  const key = new DirectionalLight(0xffffff, 2.4);
  key.position.set(-6, 20, 14);
  const back = new DirectionalLight(CYAN, 1.6);
  back.position.set(8, 14, -12);
  scene.add(key, back);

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
  const pad = new Mesh(new CircleGeometry(4.4, 72).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0x0b2f4d, transparent: true, opacity: 0.6, depthWrite: false }));
  pad.position.y = -0.11;
  scene.add(backdrop, grid, pad);

  const ring = (inner, outer, opacity) => new Mesh(new RingGeometry(inner, outer, 96).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: CYAN, transparent: true, opacity, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }));
  scene.add(...[[4.3, 4.4], [4.7, 4.73]].map(([inner, outer]) => ring(inner, outer, 0.7).translateY(-0.1)));
  const scanner = new Group().add(ring(4.2, 4.28, 0.85), ring(3.75, 4.2, 0.07));
  scene.add(scanner);

  const spots = Array.from({ length: 900 }, (_, i) => (i % 3 === 1 ? Math.random() * 20 : (Math.random() - 0.5) * 30));
  const dust = new Points(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(spots, 3)),
    new PointsMaterial({ color: CYAN, size: 0.05, transparent: true, opacity: 0.45, depthWrite: false, blending: AdditiveBlending }));
  scene.add(dust);
  return { scanner, dust };
}

const thump = (t, at) => Math.exp(-(((t - at) / 0.055) ** 2));

export function createScene(stage, { onPick, onHover }) {
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Illustrative 3D body. Use the body systems menu to choose an organ.');
  stage.prepend(canvas);

  const scene = new Scene();
  const { scanner, dust } = lab(scene);
  const camera = new PerspectiveCamera(34, 1, 0.1, 150);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.zoomToCursor = true;
  controls.minDistance = 4;
  controls.maxDistance = 55;
  controls.maxPolarAngle = Math.PI * 0.55;

  const parts = [];
  const add = (name, system, geometry, material, order = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.name = name;
    mesh.userData.system = system;
    scene.add(mesh);
    parts.push(mesh);
    return mesh;
  };

  const { arteries, veins } = vessels();
  add('Arteries', 'blood', arteries, blood(0xff3b4e, 1));
  add('Veins', 'blood', veins, blood(0x3f7dff, -1));
  for (const { name, system, color, opacity, geometry } of organs()) {
    geometry.computeBoundingBox();
    const middle = geometry.boundingBox.getCenter(camera.position.clone());
    geometry.translate(-middle.x, -middle.y, -middle.z);
    add(name, system, geometry, flesh(color, opacity), opacity ? 1 : 0).position.copy(middle);
  }
  add('Ureters', 'urinary', ureters(), flesh(0xe9c46a));
  add('Bowel', undefined, bowel(), flesh(0xc98577, 0.3), 1);
  add('Bones', 'bones', skeleton(), glass(0xdfeeff, { base: 0.05, rim: 0.5 }), 2);
  add('Body', 'whole-body', skinGeometry(), glass(0x3fc4e8, { base: 0.015, rim: 0.75, scan: 0.35 }), 3);

  const named = Object.fromEntries(parts.map((mesh) => [mesh.name, mesh]));
  const layers = [
    parts.filter((mesh) => mesh.userData.system && !['blood', 'bones', 'whole-body'].includes(mesh.userData.system)),
    [named.Arteries, named.Veins, named.Bones],
    [named.Body],
  ];
  const raycaster = new Raycaster();
  function pick(event) {
    const box = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2), camera);
    for (const layer of layers) {
      const [hit] = raycaster.intersectObjects(layer, false);
      if (hit) return hit.object;
    }
    return null;
  }

  let pressed = null;
  let pointer = null;
  canvas.addEventListener('pointerdown', (event) => { pressed = event; });
  canvas.addEventListener('pointerup', (event) => {
    if (pressed && Math.hypot(event.clientX - pressed.clientX, event.clientY - pressed.clientY) < 6) {
      const system = pick(event)?.userData.system;
      if (system) onPick(system);
    }
    pressed = null;
  });
  canvas.addEventListener('pointermove', (event) => { pointer = event.pointerType === 'mouse' && !event.buttons ? event : null; });
  canvas.addEventListener('pointerleave', () => { pointer = null; onHover(null); });

  let framed = false;
  new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (framed) return;
    framed = true;
    const distance = Math.max(9.8, 4.7 / camera.aspect) / Math.tan((camera.fov * Math.PI) / 360);
    controls.target.set(0, 8.8, 0);
    camera.position.set(distance * 0.2, 10.5, distance * 0.98);
    controls.update();
  }).observe(stage);

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let last = 0;
  renderer.setAnimationLoop((now) => {
    const step = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!still.matches) time.value += step;
    const t = time.value;
    const beat = (t * 1.1) % 1;
    const squeeze = 0.07 * thump(beat, 0.12) + 0.045 * thump(beat, 0.4);
    breath.value = 0.5 - 0.5 * Math.cos(t * 1.5);
    named.Heart.scale.setScalar(1 - squeeze);
    named.Lungs.scale.set(1 + 0.02 * breath.value, 1 + 0.03 * breath.value, 1 + 0.05 * breath.value);
    scanner.position.y = 9 + 8.6 * Math.sin(t * 0.35);
    dust.rotation.y = t * 0.02;
    if (pointer) {
      const mesh = pick(pointer);
      canvas.style.cursor = mesh ? 'pointer' : '';
      onHover(mesh?.name, pointer);
      pointer = null;
    }
    controls.update();
    renderer.render(scene, camera);
  });

  return {
    select(system) {
      for (const { material, userData } of parts) {
        const on = userData.system === system;
        if (material.uniforms) material.uniforms.uGlow.value = on ? 0.6 : 0;
        else material.emissiveIntensity = on ? 0.6 : 0.12;
      }
    },
  };
}
