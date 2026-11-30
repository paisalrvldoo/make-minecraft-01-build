// mirrorWall.js: the shimmering plane between the two halves of the world. A framed pane of glass:
// a faint rippled surface, a thin cyan rim around its edges and a brighter cap along the top, with
// a few motes drifting up it. Kept deliberately dim so the wall reads as a frame, not a light shaft.
import * as THREE from '../vendor/three.module.min.js';

const WALL_W = 44; // along z
const WALL_H = 22; // from the sea line upward, tall enough to read as a wall from the deck
const WALL_Y = WALL_H / 2;

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vView;
  uniform float uTime;
  uniform vec3 uCool;
  uniform vec3 uWarm;
  uniform vec2 uSize;

  void main() {
    float y = vUv.y;
    // Fine vertical seams, drifting very slowly: the weave of a standing pane.
    float seam = 0.5 + 0.5 * sin(vUv.x * 96.0 + sin(y * 5.0 + uTime * 0.14) * 0.9);
    // A broad, soft swell so the surface never looks like flat fog.
    float swell = 0.5 + 0.5 * sin(y * 8.0 - uTime * 0.45 + vUv.x * 2.4);

    // The near (real) side sees the back of the pane and picks up its sunset warmth; the far side
    // sees the front and cools toward the Reflection's blue-violet.
    vec3 side = gl_FrontFacing ? uCool : mix(uWarm, uCool, 0.35);
    // Seen edge-on the glass thickens a little; from straight on it stays nearly clear.
    float edgeOn = pow(1.0 - abs(normalize(vView).x), 2.2);

    // Distance to the pane's border in world units, so the frame stays a thin, even line.
    float border = min(min(vUv.x, 1.0 - vUv.x) * uSize.x, min(vUv.y, 1.0 - vUv.y) * uSize.y);
    float frame = smoothstep(0.34, 0.07, border);
    float top = smoothstep(0.93, 1.0, y);

    vec3 col = side * (0.62 + seam * 0.16);
    col += uCool * (edgeOn * 0.30 + frame * 0.55 + top * 0.45);

    float a = 0.055 + seam * 0.03 + swell * 0.022 + edgeOn * 0.09;
    a += frame * 0.65 + top * 0.22;

    gl_FragColor = vec4(col, a);
  }
`;

function moteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(215,250,255,0.85)');
  grad.addColorStop(0.4, 'rgba(150,240,255,0.3)');
  grad.addColorStop(1, 'rgba(120,220,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createMirrorWall(scene) {
  const uniforms = {
    uTime: { value: 0 },
    uCool: { value: new THREE.Color('#9fe9ff') },
    uWarm: { value: new THREE.Color('#ffc07a') },
    uSize: { value: new THREE.Vector2(WALL_W, WALL_H) },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Normal blending: the pane tints what is behind it instead of piling light on top of it.
    blending: THREE.NormalBlending,
  });
  const planeGeo = new THREE.PlaneGeometry(WALL_W, WALL_H, 1, 1);
  const plane = new THREE.Mesh(planeGeo, material);
  plane.rotation.y = Math.PI / 2;
  plane.position.set(0, WALL_Y, 0);
  plane.renderOrder = 2;
  scene.add(plane);

  // A crisp cyan rim on the pane's outline, so the frame reads against the sky. Its lines sit just
  // under full brightness: sharp, never a bloom source.
  const rim = new THREE.LineSegments(
    new THREE.EdgesGeometry(planeGeo),
    new THREE.LineBasicMaterial({ color: 0x8defff, transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false }),
  );
  rim.renderOrder = 4;
  plane.add(rim);

  // A brighter cap along the top edge, the one line that should read from far away.
  const cap = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(WALL_W - 0.02, 0.001)),
    new THREE.LineBasicMaterial({ color: 0xcdfaff, transparent: true, opacity: 1, depthWrite: false, toneMapped: false }),
  );
  cap.position.set(0, WALL_H / 2 - 0.02, 0.01);
  cap.renderOrder = 4;
  plane.add(cap);

  // Motes drifting up the wall, dim enough to stay texture rather than sparks.
  const count = 150;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = 0.05;
    positions[i * 3 + 1] = Math.random() * (WALL_H - 1);
    positions[i * 3 + 2] = (Math.random() - 0.5) * (WALL_W - 2);
    speeds[i] = 0.2 + Math.random() * 0.7;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const motes = new THREE.Points(g, new THREE.PointsMaterial({
    size: 0.26,
    map: moteTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xc6f6ff,
    opacity: 0.42,
  }));
  motes.renderOrder = 3;
  scene.add(motes);

  return {
    plane,
    rim,
    motes,
    update(time, dt) {
      uniforms.uTime.value = time;
      const p = g.attributes.position;
      for (let i = 0; i < count; i += 1) {
        let y = p.getY(i) + speeds[i] * dt;
        if (y > WALL_H - 1) y = 0;
        p.setY(i, y);
      }
      p.needsUpdate = true;
      motes.material.opacity = 0.34 + Math.sin(time * 0.8) * 0.06;
    },
  };
}
