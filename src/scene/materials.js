import { AdditiveBlending, Color, MeshPhysicalMaterial, ShaderMaterial } from 'three';

export const time = { value: 0 };
export const breath = { value: 0 };

const FACING = 'float facing = abs(dot(normalize(vNormal), normalize(vView)));';

export function glass(color, { base, rim, scan = 0 }) {
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(color) }, uBase: { value: base }, uRim: { value: rim }, uScan: { value: scan },
      uGlow: { value: 0 }, uFade: { value: 1 }, uTime: time, uBreath: breath,
    },
    vertexShader: `
      uniform float uBreath;
      varying vec3 vNormal, vView;
      varying float vHeight;
      void main() {
        float chest = exp(-pow((position.y - 12.9) / 1.3, 2.0)) * (1.0 - smoothstep(1.5, 1.9, abs(position.x)));
        vec3 moved = position + vec3(position.x * 0.02, 0.0, position.z * 0.05) * chest * uBreath;
        vec4 view = modelViewMatrix * vec4(moved, 1.0);
        vNormal = normalMatrix * normal;
        vView = -view.xyz;
        vHeight = moved.y;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uBase, uRim, uScan, uGlow, uFade, uTime;
      varying vec3 vNormal, vView;
      varying float vHeight;
      void main() {
        ${FACING}
        float edge = 1.0 - facing;
        float line = exp(-pow((vHeight - (9.0 + 8.6 * sin(uTime * 0.35))) * 6.0, 2.0)) * uScan;
        float alpha = uBase + pow(edge, 2.2) * uRim + line + uGlow * (0.06 + edge * 0.35);
        gl_FragColor = vec4(uColor, alpha * uFade);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
}

export function blood(color, direction) {
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(color) }, uDirection: { value: direction },
      uGlow: { value: 0 }, uFade: { value: 1 }, uTime: time,
    },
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
      uniform float uDirection, uGlow, uFade, uTime;
      varying float vAlong;
      varying vec3 vNormal, vView;
      void main() {
        ${FACING}
        float pulse = pow(0.5 + 0.5 * sin(vAlong * 5.0 - uDirection * uTime * 4.0), 8.0);
        vec3 lit = uColor * (0.35 + facing * 0.5 + uGlow * 0.4) + mix(uColor, vec3(1.0), 0.45) * pulse * (0.55 + uGlow * 0.6);
        gl_FragColor = vec4(lit, 0.9 * uFade);
        #include <colorspace_fragment>
      }`,
    transparent: true,
  });
}

const NOISE = `
  varying vec3 vPlace;
  uniform mat3 normalMatrix;
  vec3 scatter(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(scatter(i).x, scatter(i + vec3(1, 0, 0)).x, f.x), mix(scatter(i + vec3(0, 1, 0)).x, scatter(i + vec3(1, 1, 0)).x, f.x), f.y),
      mix(mix(scatter(i + vec3(0, 0, 1)).x, scatter(i + vec3(1, 0, 1)).x, f.x), mix(scatter(i + vec3(0, 1, 1)).x, scatter(i + vec3(1, 1, 1)).x, f.x), f.y), f.z);
  }
  float cells(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    float nearest = 1.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 g = vec3(x, y, z);
      nearest = min(nearest, length(g + scatter(i + g) - f));
    }
    return nearest;
  }
  float veins(vec3 p) {
    float wander = noise(p * 3.0 + 1.7 * noise(p * 6.0)) - 0.5;
    return 1.0 - smoothstep(0.0, 0.035, abs(wander));
  }`;

const SURFACES = {
  fibres: {
    height: 'noise(vec3(dot(p, vec3(0.62, -0.6, 0.5)) * 44.0, dot(p, vec3(0.7, 0.71, 0.0)) * 5.0, dot(p, vec3(-0.35, 0.35, 0.87)) * 30.0))',
    bump: 0.014, groove: 0.45, veins: 0.25, roughness: 0.42,
  },
  smooth: { height: 'noise(p * 16.0) * 0.3', bump: 0.004, groove: 0.12, veins: 0, roughness: 0.2 },
  lobules: { height: '1.0 - cells(p * 11.0)', bump: 0.05, groove: 0.75, veins: 0.3, roughness: 0.5 },
  follicles: { height: '1.0 - cells(p * 26.0)', bump: 0.014, groove: 0.5, veins: 0.5, roughness: 0.4 },
  capsule: { height: 'noise(p * 22.0) * 0.5', bump: 0.006, groove: 0.2, veins: 0.7, roughness: 0.3 },
  folds: { height: 'smoothstep(0.0, 0.3, abs(noise(p * 4.5 + noise(p * 5.0)) - 0.5) * 2.0)', bump: 0.05, groove: 0.6, veins: 0.3, roughness: 0.5 },
  segments: { height: '1.0 - cells(p * 7.0)', bump: 0.012, groove: 0.45, veins: 0.4, roughness: 0.55 },
};

const decimal = (n) => n.toFixed(4);

export function flesh(color, surface, opacity = 1) {
  const material = new MeshPhysicalMaterial({
    color, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.28, emissive: color, emissiveIntensity: 0.04,
    transparent: true, opacity, depthWrite: opacity === 1, envMapIntensity: 0.5,
  });
  const { height, bump, groove, veins, roughness } = SURFACES[surface];
  material.roughness = roughness;
  material.customProgramCacheKey = () => surface;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${NOISE}
        float height(vec3 p) { return ${height}; }`)
      .replace('#include <color_fragment>', `
        float near = 1.0 - smoothstep(7.0, 20.0, length(vViewPosition));
        float raised = height(vPlace);
        diffuseColor.rgb *= mix(1.0, mix(1.0 - ${decimal(groove)}, 1.15, smoothstep(0.1, 0.75, raised)), near);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.015, 0.03), veins(vPlace) * ${decimal(veins)} * near);`)
      .replace('#include <normal_fragment_maps>', `
        vec2 shift = vec2(0.004, 0.0);
        vec3 slope = (vec3(height(vPlace + shift.xyy), height(vPlace + shift.yxy), height(vPlace + shift.yyx)) - raised) / shift.x;
        slope = normalMatrix * slope;
        normal = normalize(normal - (slope - dot(slope, normal) * normal) * ${decimal(bump)} * near);`);
  };
  return material;
}
