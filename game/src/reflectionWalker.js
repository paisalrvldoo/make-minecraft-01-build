// reflectionWalker.js: your Reflection. It replays your path across the wall a beat late, but it
// collides with the real terrain on its own side, so it falls where your ground is solid.
import * as THREE from '../vendor/three.module.min.js';
import { AIR, EMBERGLASS, WORLD } from './config.js';

const LAG = 0.95;

function limb(radius, length) {
  return new THREE.CapsuleGeometry(radius, length, 3, 8);
}

export class ReflectionWalker {
  constructor(scene, world) {
    this.world = world;
    this.group = new THREE.Group();
    // Glassy, self-lit skin so the Reflection reads as a ghost against the far island.
    const skin = new THREE.MeshStandardMaterial({
      color: 0xd8f6ff,
      emissive: 0x3fb8e8,
      emissiveIntensity: 1.15,
      metalness: 0.75,
      roughness: 0.22,
      transparent: true,
      opacity: 0.94,
    });
    const glow = new THREE.MeshBasicMaterial({ color: 0x9fefff, transparent: true, opacity: 0.35 });

    this.torso = new THREE.Mesh(limb(0.26, 0.52), skin);
    this.torso.position.y = 1.05;
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), skin);
    this.head.position.y = 1.68;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 6, 28), glow);
    halo.position.y = 1.68;
    halo.rotation.x = Math.PI / 2;
    this.armL = new THREE.Mesh(limb(0.075, 0.42), skin);
    this.armR = new THREE.Mesh(limb(0.075, 0.42), skin);
    this.armL.position.set(-0.36, 1.06, 0);
    this.armR.position.set(0.36, 1.06, 0);
    this.legL = new THREE.Mesh(limb(0.095, 0.42), skin);
    this.legR = new THREE.Mesh(limb(0.095, 0.42), skin);
    this.legL.position.set(-0.15, 0.42, 0);
    this.legR.position.set(0.15, 0.42, 0);
    this.group.add(this.torso, this.head, halo, this.armL, this.armR, this.legL, this.legR);

    // A flat ghost plane that is turned to face the camera, so the body still reads through glass.
    this.mirrorSkin = new THREE.Mesh(
      new THREE.PlaneGeometry(0.78, 1.9),
      new THREE.MeshBasicMaterial({ color: 0x9fefff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.mirrorSkin.position.y = 0.95;
    this.group.add(this.mirrorSkin);

    this.light = new THREE.PointLight(0x9fefff, 14, 7, 2);
    this.light.position.y = 1.2;
    this.group.add(this.light);

    scene.add(this.group);
    this.history = [];
    this.pos = new THREE.Vector3(6, 20, 0);
    this.vy = 0;
    this.walkPhase = 0;
    this.moving = false;
    this.danger = 0;
    this.stride = 0;
    this.heading = { x: 0, z: 0 };
    this.dead = false;
  }

  reset(player) {
    this.history = [];
    const g = this.sampleGround(-player.pos.x, player.pos.z);
    this.pos.set(-player.pos.x, g.void ? player.pos.y : g.y + 1, player.pos.z);
    this.vy = 0;
    this.stride = 0;
    this.danger = 0;
    this.dead = false;
    this.group.position.copy(this.pos);
    this.group.visible = true;
  }

  blocksBody(x, y, z) {
    const p = this.pos;
    return Math.abs(p.x - (x + 0.5)) < 0.7 && Math.abs(p.z - (z + 0.5)) < 0.7 && p.y < y + 1 && p.y + 1.9 > y;
  }

  /** Ground height and hazard of the Reflection's own column at (x, z). */
  sampleGround(x, z) {
    const bx = Math.floor(x), bz = Math.floor(z);
    const y = this.world.surfaceY(bx, bz);
    if (y < 0) return { y: -1, lava: false, void: true };
    const top = this.world.get(bx, y, bz);
    return { y, lava: top === EMBERGLASS, void: false };
  }

  update(dt, game) {
    const p = game.player.pos;
    // Keep four seconds of your path, only as often as the lag needs it.
    this.history.push({ t: game.time, x: p.x, z: p.z });
    while (this.history.length > 2 && this.history[0].t < game.time - 4) this.history.shift();

    // The delayed sample from your own path, mirrored across the wall.
    let sample = this.history[0];
    for (let i = this.history.length - 1; i >= 0; i -= 1) {
      if (this.history[i].t <= game.time - LAG) { sample = this.history[i]; break; }
    }
    const targetX = -sample.x;
    const targetZ = sample.z;
    const dx = targetX - this.pos.x, dz = targetZ - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const step = Math.min(dist, 6.5 * dt);
    if (dist > 0.02) {
      this.pos.x += (dx / dist) * step;
      this.pos.z += (dz / dist) * step;
      this.heading.x = dx / dist; this.heading.z = dz / dist;
      this.stride += step;
      this.moving = true;
    } else this.moving = false;

    // Follow the far side's real surface up steps, and drop when there is nothing underneath.
    const ground = this.sampleGround(this.pos.x, this.pos.z);
    const feet = ground.void ? -99 : ground.y + 1;
    if (feet > this.pos.y - 2.2) {
      const rise = feet - this.pos.y;
      this.pos.y += rise * Math.min(1, dt * 11);
      this.vy = 0;
    } else {
      // Nothing under it: it drops. Lava or the void below ends the run.
      this.vy -= 26 * dt;
      this.pos.y += this.vy * dt;
    }

    if (!ground.void && ground.lava && this.pos.y < ground.y + 1.05) {
      this.fail(game, 'Your Reflection touched emberglass');
      return;
    }
    if (this.pos.y < 2.2) {
      this.fail(game, 'Your Reflection fell into the void');
      return;
    }

    this.updateDanger();

    this.group.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.group.rotation.y = Math.atan2(-this.heading.x, -this.heading.z) + Math.PI;
    const swing = this.moving ? Math.sin(this.stride * 7) * 0.55 : 0;
    this.armL.rotation.x = swing;
    this.armR.rotation.x = -swing;
    this.legL.rotation.x = -swing * 0.8;
    this.legR.rotation.x = swing * 0.8;
    this.head.rotation.y = Math.sin(game.time * 1.2) * 0.25 * (this.moving ? 0 : 1);
    this.light.intensity = 11 + Math.sin(game.time * 2.2) * 3;
    this.mirrorSkin.rotation.y = Math.PI / 2;
  }

  toggleMirrorSkin(camera) {
    // Keep the flat mirror ghost facing the camera so it reads as a thin reflection.
    this.mirrorSkin.rotation.y = Math.PI / 2 + Math.atan2(camera.position.z - this.pos.z, camera.position.x - this.pos.x);
  }

  /** Ahead of the Reflection, how much of its next steps has no safe floor. */
  updateDanger() {
    let bad = 0;
    const n = 6;
    const len = Math.hypot(this.heading.x, this.heading.z) || 1;
    for (let i = 1; i <= n; i += 1) {
      const x = this.pos.x + (this.heading.x / len) * i * 0.8;
      const z = this.pos.z + (this.heading.z / len) * i * 0.8;
      const g = this.sampleGround(x, z);
      const here = this.pos.y;
      if (g.void || g.lava || Math.abs(g.y + 1 - here) > 2.4) bad += 1;
    }
    this.danger = bad / n;
  }

  fail(game, reason) {
    if (this.dead) return;
    this.dead = true;
    game.fail(reason);
  }
}

export const MIRROR_LAG = LAG;
export { AIR, WORLD };
