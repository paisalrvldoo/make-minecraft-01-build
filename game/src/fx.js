// fx.js: small additive particle sparks for breaks, places and twin-syncs. All of it lives in one
// pooled Points cloud, so effects never allocate during play.
import * as THREE from '../vendor/three.module.min.js';

const MAX = 420;

export function createFx(scene) {
  const positions = new Float32Array(MAX * 3);
  const colors = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3);
  // Park every particle below the world until its first burst claims the slot.
  for (let i = 0; i < MAX; i += 1) positions[i * 3 + 1] = -999;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.18,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  let cursor = 0;
  const c = new THREE.Color();

  /** Claim `count` free particles at a point and throw them upward and outward in the block's colour. */
  function burst(x, y, z, hex, count = 18, spread = 3.2) {
    c.set(hex);
    for (let i = 0; i < count; i += 1) {
      const k = cursor;
      cursor = (cursor + 1) % MAX;
      positions[k * 3] = x + (Math.random() - 0.5) * 0.5;
      positions[k * 3 + 1] = y + (Math.random() - 0.5) * 0.5;
      positions[k * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
      vel[k * 3] = (Math.random() - 0.5) * spread;
      vel[k * 3 + 1] = Math.random() * spread * 0.9;
      vel[k * 3 + 2] = (Math.random() - 0.5) * spread;
      colors[k * 3] = c.r; colors[k * 3 + 1] = c.g; colors[k * 3 + 2] = c.b;
      life[k] = 0.5 + Math.random() * 0.5;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  /** Age the live particles, pull them down and retire the dead. */
  function update(dt) {
    let dirty = false;
    for (let i = 0; i < MAX; i += 1) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      dirty = true;
      if (life[i] <= 0) { positions[i * 3 + 1] = -999; continue; }
      vel[i * 3 + 1] -= 9 * dt;
      positions[i * 3] += vel[i * 3] * dt;
      positions[i * 3 + 1] += vel[i * 3 + 1] * dt;
      positions[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    if (dirty) geo.attributes.position.needsUpdate = true;
  }

  return { burst, update };
}
