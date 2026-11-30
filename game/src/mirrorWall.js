// mirrorWall.js: the shimmering plane between the two halves of the world. A custom shader draws
// slow vertical ripples, a bright waterline and floating motes, so the wall reads as living glass.
import * as THREE from '../vendor/three.module.min.js';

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

  void main() {
    float y = vUv.y;
    // Vertical ripples, wobbling slightly across the wall.
    float ripple = sin(y * 120.0 - uTime * 1.1 + sin(vUv.x * 9.0 + uTime * 0.2) * 1.4);
    float bands = smoothstep(0.55, 1.0, ripple) * 0.5;
    // Slow vertical streaks make the wall read as a standing pane of glass.
    float seams = pow(abs(sin(vUv.x * 22.0 + sin(y * 3.0 + uTime * 0.12) * 0.6)), 24.0);
    float scan = smoothstep(0.03, 0.0, abs(fract(y * 0.16 - uTime * 0.02) - 0.5)) * 0.5;
    // A warm horizon glow low down, cooling as it rises.
    vec3 col = mix(uWarm, uCool, smoothstep(0.0, 0.55, y));
    // Rim light: the pane catches bright cyan where it is seen edge-on.
    float fres = pow(1.0 - abs(normalize(vView).x), 1.7);
    float a = 0.09 + bands * 0.07 + fres * 0.14;
    // The waterline and a thin cyan cap along the top edge.
    a += smoothstep(0.035, 0.0, abs(y - 0.05)) * 0.22;
    a += smoothstep(0.008, 0.0, abs(y - 0.995)) * 0.55;
    a += seams * 0.05 + scan * 0.04;
    col += uCool * (0.12 + bands * 0.3 + seams * 0.45 + fres * 0.55) + uWarm * (1.0 - y) * 0.24;
    gl_FragColor = vec4(col, a);
  }
`;

function moteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(220,255,255,1)');
  grad.addColorStop(0.35, 'rgba(150,240,255,0.55)');
  grad.addColorStop(1, 'rgba(120,220,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createMirrorWall(scene) {
  const uniforms = {
    uTime: { value: 0 },
    uCool: { value: new THREE.Color('#a9f6ff') },
    uWarm: { value: new THREE.Color('#ffcf8f') },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const planeGeo = new THREE.PlaneGeometry(70, 44, 1, 1);
  const plane = new THREE.Mesh(planeGeo, material);
  plane.rotation.y = Math.PI / 2;
  plane.position.set(0, 22, 0);
  plane.renderOrder = 2;
  scene.add(plane);

  // A thin cyan rim traces the pane's outline, so its height reads against the sky.
  const rim = new THREE.LineSegments(
    new THREE.EdgesGeometry(planeGeo),
    new THREE.LineBasicMaterial({ color: 0xc4fcff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  rim.renderOrder = 4;
  plane.add(rim);

  // Motes drifting up the wall.
  const count = 260;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = 0.06;
    positions[i * 3 + 1] = Math.random() * 40;
    positions[i * 3 + 2] = -34 + Math.random() * 68;
    speeds[i] = 0.25 + Math.random() * 0.9;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const motes = new THREE.Points(g, new THREE.PointsMaterial({
    size: 0.42,
    map: moteTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xc8fbff,
    opacity: 0.8,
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
        if (y > 41) y = 0;
        p.setY(i, y);
      }
      p.needsUpdate = true;
      motes.material.opacity = 0.55 + Math.sin(time * 0.8) * 0.12;
    },
  };
}
