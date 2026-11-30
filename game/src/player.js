// player.js: the first-person mason. A small AABB body with gravity and wall collision, a camera
// that mouse-look turns, and a subtle walk bob so movement has weight.
import * as THREE from '../vendor/three.module.min.js';
import { RULES, WORLD, isSolid } from './config.js';

const HALF = 0.3;
const HEIGHT = 1.78;

export function bodyCollides(world, x, y, z) {
  const x0 = Math.floor(x - HALF), x1 = Math.floor(x + HALF);
  const y0 = Math.floor(y + 0.02), y1 = Math.floor(y + HEIGHT - 0.02);
  const z0 = Math.floor(z - HALF), z1 = Math.floor(z + HALF);
  for (let by = y0; by <= y1; by += 1) {
    for (let bz = z0; bz <= z1; bz += 1) {
      for (let bx = x0; bx <= x1; bx += 1) {
        if (isSolid(world.get(bx, by, bz))) return true;
      }
    }
  }
  return false;
}

export class Player {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3(-6.5, 24, 32.5);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI * 0.5;
    this.pitch = -0.12;
    this.onGround = false;
    this.bob = 0;
    this.eye = 1.62;
  }

  reset(spawn, yaw = -Math.PI * 0.46) {
    this.pos.set(spawn.x, spawn.y + 0.1, spawn.z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = -0.08;
    this.onGround = false;
    this.bob = 0;
  }

  look(mouse) {
    this.yaw -= mouse.dx * 0.0022;
    this.pitch -= mouse.dy * 0.0022;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
  }

  direction(out = new THREE.Vector3()) {
    const cp = Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp).normalize();
  }

  update(dt, input, world) {
    const forward = (input.keys.has('KeyW') ? 1 : 0) - (input.keys.has('KeyS') ? 1 : 0);
    const strafe = (input.keys.has('KeyD') ? 1 : 0) - (input.keys.has('KeyA') ? 1 : 0);
    const speed = input.keys.has('ShiftLeft') ? RULES.sprintSpeed : RULES.walkSpeed;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = -sin * forward + cos * strafe;
    let wz = -cos * forward - sin * strafe;
    const len = Math.hypot(wx, wz);
    if (len > 0.001) { wx = (wx / len) * speed; wz = (wz / len) * speed; } else { wx = 0; wz = 0; }

    // Ground starts and stops much more sharply than air, so jumps keep their momentum.
    const accel = this.onGround ? 18 : 6;
    this.vel.x += (wx - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (wz - this.vel.z) * Math.min(1, accel * dt);
    this.vel.y -= RULES.gravity * dt;

    if (input.keys.has('Space') && this.onGround) {
      this.vel.y = RULES.jumpSpeed;
      this.onGround = false;
    }

    // Axis by axis so a wall stops one direction and a step keeps the other.
    const steps = Math.max(1, Math.ceil((Math.abs(this.vel.x) + Math.abs(this.vel.z) + Math.abs(this.vel.y)) * dt / 0.25));
    const sdt = dt / steps;
    for (let i = 0; i < steps; i += 1) this.step(sdt, world);

    if (this.pos.y < -8) this.pos.y = -8;
    this.bob += Math.hypot(this.vel.x, this.vel.z) * dt * 1.6;
    const moving = Math.hypot(this.vel.x, this.vel.z) > 0.6 && this.onGround;
    const bobY = moving ? Math.sin(this.bob * 7) * 0.035 : 0;
    const bobX = moving ? Math.cos(this.bob * 3.5) * 0.02 : 0;
    this.camera.position.set(this.pos.x + bobX, this.pos.y + this.eye + bobY, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  step(dt, world) {
    // Move and resolve one axis at a time: x, then z, then y.
    this.pos.x += this.vel.x * dt;
    if (bodyCollides(world, this.pos.x, this.pos.y, this.pos.z)) {
      this.pos.x -= this.vel.x * dt; this.vel.x = 0;
    }
    this.pos.z += this.vel.z * dt;
    if (bodyCollides(world, this.pos.x, this.pos.y, this.pos.z)) {
      this.pos.z -= this.vel.z * dt; this.vel.z = 0;
    }
    this.pos.y += this.vel.y * dt;
    if (bodyCollides(world, this.pos.x, this.pos.y, this.pos.z)) {
      this.pos.y -= this.vel.y * dt;
      if (this.vel.y < 0) this.onGround = true;
      this.vel.y = 0;
    } else if (this.vel.y < -0.1) {
      this.onGround = false;
    }
    // Standing on a block: probe just below the feet so the next jump is allowed.
    if (this.vel.y <= 0 && bodyCollides(world, this.pos.x, this.pos.y - 0.06, this.pos.z)) this.onGround = true;
    if (!world.inside(Math.floor(this.pos.x), 0, Math.floor(this.pos.z))) this.onGround = false;
  }
}
