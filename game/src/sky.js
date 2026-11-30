// sky.js: the bright dramatic sky, warm sun and fog that frame the floating world. One shader dome,
// no textures, so the whole horizon is procedural.
import * as THREE from '../vendor/three.module.min.js';
import { PALETTE } from './config.js';

const vertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uLow;
  uniform vec3 uSun;
  uniform vec3 uSunDir;
  uniform float uTime;

  float bands(vec3 d) {
    // Wispy cloud bands, procedural and slow, kept well above the play area.
    float a = atan(d.z, d.x);
    float b = sin(a * 3.0 + uTime * 0.03) * 0.5 + sin(a * 7.0 - uTime * 0.05) * 0.25;
    float h = smoothstep(0.02, 0.22, d.y) * (1.0 - smoothstep(0.30, 0.55, d.y));
    return smoothstep(0.18, 0.55, b * 0.5 + 0.5) * h;
  }

  void main() {
    vec3 d = normalize(vDir);
    float t = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uLow, uMid, smoothstep(0.30, 0.58, t));
    col = mix(col, uTop, smoothstep(0.55, 0.95, t));

    float sun = max(dot(d, normalize(uSunDir)), 0.0);
    col += uSun * pow(sun, 220.0) * 0.9;
    col += uSun * pow(sun, 16.0) * 0.20;
    col += uSun * pow(sun, 3.0) * 0.06;

    // Below the horizon falls away into deep dusk haze, so the floating islands read as floating.
    col = mix(vec3(0.065, 0.082, 0.14), col, smoothstep(-0.42, 0.015, d.y));

    float cloud = bands(d);
    col = mix(col, vec3(1.0, 0.94, 0.86), cloud * 0.55);
    col += uSun * cloud * 0.12;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSky(scene) {
  const uniforms = {
    uTop: { value: new THREE.Color(PALETTE.skyTop) },
    uMid: { value: new THREE.Color(PALETTE.skyMid) },
    uLow: { value: new THREE.Color(PALETTE.skyLow) },
    uSun: { value: new THREE.Color(PALETTE.sun) },
    uSunDir: { value: new THREE.Vector3(0.62, 0.40, -0.55).normalize() },
    uTime: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 32, 20), material);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);

  scene.background = new THREE.Color(PALETTE.skyMid);
  scene.fog = new THREE.Fog(PALETTE.fog, 52, 168);

  return {
    dome,
    sunDir: uniforms.uSunDir.value,
    update(time) {
      uniforms.uTime.value = time;
      dome.position.set(0, 18, 0);
    },
  };
}

/** A warm key light and soft sky fill for the Reflection and props (voxels bake their own shade). */
export function addWorldLights(scene) {
  const key = new THREE.DirectionalLight(0xffe0b0, 2.2);
  key.position.set(-30, 60, -20);
  scene.add(key);
  const fill = new THREE.HemisphereLight(0xbfe8ff, 0xffb98a, 1.1);
  scene.add(fill);
}
