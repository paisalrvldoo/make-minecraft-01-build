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
    // Indigo overhead, rose through the middle, a hot amber band hugging the horizon.
    vec3 col = mix(uMid, uTop, smoothstep(0.02, 0.58, d.y));
    col = mix(uLow, col, smoothstep(-0.06, 0.22, d.y));

    vec3 sdir = normalize(uSunDir);
    float sun = max(dot(d, sdir), 0.0);
    // The disc is kept just under clipping so it stays a sun and not a white hole.
    col += uSun * pow(sun, 900.0) * 0.95;
    col += uSun * pow(sun, 60.0) * 0.30;
    col += uSun * pow(sun, 9.0) * 0.16;
    col += uSun * pow(sun, 2.0) * 0.10;

    // Warm rays fanning out of the low sun, dim enough to stay sky rather than stripes.
    vec3 tangent = normalize(cross(sdir, vec3(0.0, 1.0, 0.0)));
    vec3 binorm = cross(sdir, tangent);
    float around = atan(dot(d, binorm), dot(d, tangent));
    float spokes = pow(max(0.0, sin(around * 15.0 + 1.1) * 0.5 + 0.5), 7.0);
    float fan = spokes * smoothstep(0.42, 0.99, sun) * smoothstep(0.30, 0.9, sun);
    col += uSun * fan * 0.28;

    // Below the horizon falls away into deep dusk haze, so the floating islands read as floating.
    col = mix(vec3(0.045, 0.043, 0.09), col, smoothstep(-0.5, 0.0, d.y));

    float cloud = bands(d);
    col = mix(col, vec3(1.0, 0.72, 0.58), cloud * 0.38);
    col += uSun * cloud * 0.10;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSky(scene) {
  const uniforms = {
    uTop: { value: new THREE.Color(PALETTE.skyTop) },
    uMid: { value: new THREE.Color(PALETTE.skyMid) },
    uLow: { value: new THREE.Color(PALETTE.skyLow) },
    uSun: { value: new THREE.Color(PALETTE.sun) },
    // The sun sits low beyond the mirror wall, so the cover's camera looks into it across the pane.
    uSunDir: { value: new THREE.Vector3(0.70, 0.09, -0.71).normalize() },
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
  scene.fog = new THREE.Fog(PALETTE.fog, 58, 195);

  return {
    dome,
    sunDir: uniforms.uSunDir.value,
    update(time) {
      uniforms.uTime.value = time;
      dome.position.set(0, 18, 0);
    },
  };
}

/** A warm low key light and a cool sky fill for the Reflection and props (voxels bake their own shade).
 *  The key comes from the real island's sunset, the fill is the reflected side's blue-violet. */
export function addWorldLights(scene) {
  const key = new THREE.DirectionalLight(0xffa259, 1.6);
  key.position.set(22, 17, -42);
  scene.add(key);
  const fill = new THREE.HemisphereLight(0x6a63ff, 0xff8a45, 0.58);
  scene.add(fill);
}
