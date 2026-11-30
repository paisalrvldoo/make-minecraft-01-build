// game.js: the running MIRRORMASON session. It owns the world, the mason, the mode (title, play,
// fail, win), the clock, the score, and the one rule that every break or place echoes across the wall.
import * as THREE from '../vendor/three.module.min.js';
import { AIR, BLOCKS, HOTBAR, RULES, EMBERGLASS, mirrorIndex } from './config.js';
import { VoxelWorld } from './world.js';
import { generateWorld } from './terrainGen.js';
import { WorldRenderer } from './worldRenderer.js';
import { Player } from './player.js';
import { raycastVoxel } from './masonRay.js';
import { createSky, addWorldLights } from './sky.js';
import { createMirrorWall } from './mirrorWall.js';
import { ReflectionWalker } from './reflectionWalker.js';
import { createTwinShards } from './twinShards.js';
import { createFx } from './fx.js';
import { createAudio } from './audioSynth.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_FAIL = 'fail';
export const MODE_WIN = 'win';

export class MirrorMason {
  constructor(canvas, renderer, scene, camera) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.world = new VoxelWorld();
    this.player = new Player(camera);
    this.sky = createSky(scene);
    addWorldLights(scene);
    this.worldRenderer = new WorldRenderer(scene, this.world);
    this.wall = createMirrorWall(scene);
    this.reflection = new ReflectionWalker(scene, this.world);
    this.twinShards = createTwinShards(scene);
    this.fx = createFx(scene);
    this.audio = createAudio();
    this.danger = 0;

    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.selection = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc8fbff, transparent: true, opacity: 0.9, depthTest: false }));
    this.selection.visible = false;
    this.selection.renderOrder = 5;
    scene.add(this.selection);

    this.mode = MODE_TITLE;
    this.seed = 7;
    this.time = 0;
    this.timer = RULES.timeLimit;
    this.shards = 0;
    this.totalShards = RULES.shardPairs;
    this.score = 0;
    this.hit = null;
    this.breakTimer = 0;
    this.placeTimer = 0;
    this.message = '';
    this.messageTimer = 0;
    this.failReason = '';
    this.listeners = [];
    this.onEvent = null;
    this.slot = 0;
    this.inventory = {};
    this.blocksSaved = 0;
    this.shotHold = false;
    this.reset(7);
    this.setMode(MODE_TITLE);
  }

  subscribe(fn) { this.listeners.push(fn); }
  emit(type, data = {}) { if (this.onEvent) this.onEvent(type, data); }

  setMode(mode) {
    this.mode = mode;
    document.body.dataset.mode = mode;
    this.emit('mode', { mode });
  }

  reset(seed = this.seed) {
    this.seed = seed;
    this.world.clear();
    this.meta = generateWorld(this.world, seed);
    this.worldRenderer.rebuildAll();
    this.player.reset(this.meta.spawn);
    this.time = 0;
    this.timer = RULES.timeLimit;
    this.shards = 0;
    this.totalShards = RULES.shardPairs;
    this.score = 0;
    this.failReason = '';
    this.message = '';
    this.messageTimer = 0;
    this.breakTimer = 0;
    this.placeTimer = 0;
    this.slot = 0;
    this.inventory = {};
    // Only a staged screenshot sets a free camera; play always rides the mason's eyes.
    this.shotCamera = null;
    for (const k of HOTBAR) this.inventory[k] = RULES.blocksPerKind;
    this.blocksSaved = HOTBAR.reduce((n, k) => n + this.inventory[k], 0);
    // A fresh run has no target yet: the previous run's hit would point at blocks that are gone.
    this.hit = null;
    this.selection.visible = false;
    this.danger = 0;
    this.shotHold = false;
    this.reflection.reset(this.player);
    this.twinShards.build(this.meta.shards);
    this.emit('reset', { seed });
  }

  start() {
    this.reset(this.seed);
    this.setMode(MODE_PLAY);
    this.emit('start', {});
  }

  note(text, seconds = 2.4) {
    this.message = text;
    this.messageTimer = seconds;
  }

  currentKind() { return HOTBAR[this.slot]; }

  /** Break the block the crosshair is on, on both sides of the wall. */
  breakBlock() {
    const hit = this.hit;
    if (!hit) return false;
    const kind = hit.kind;
    if (!this.world.setMirrored(hit.x, hit.y, hit.z, AIR)) return false;
    if (BLOCKS[kind].placeable) {
      this.inventory[kind] = (this.inventory[kind] || 0) + 1;
      this.blocksSaved += 1;
    }
    this.fx.burst(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5, BLOCKS[kind].color, 16, 3.4);
    this.audio.breakBlock(kind);
    this.emit('break', { x: hit.x, y: hit.y, z: hit.z, kind });
    this.note(BLOCKS[kind].name + ' split across the mirror');
    return true;
  }

  /** Place the selected block against the face you look at, on both sides at once. */
  placeBlock() {
    const hit = this.hit;
    if (!hit) return false;
    const kind = this.currentKind();
    if ((this.inventory[kind] || 0) <= 0) {
      this.note('No ' + BLOCKS[kind].name + ' left — mine some', 1.8);
      return false;
    }
    const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
    if (this.world.get(x, y, z) !== AIR) return false;
    if (!this.world.inside(mirrorIndex(x), y, z)) return false;
    // Never entomb the mason or the Reflection.
    const p = this.player.pos;
    if (Math.abs(p.x - (x + 0.5)) < 0.9 && Math.abs(p.z - (z + 0.5)) < 0.9 && y + 1 > p.y && y < p.y + 1.78) return false;
    if (this.reflection && this.reflection.blocksBody(x, y, z)) return false;

    if (!this.world.setMirrored(x, y, z, kind)) return false;
    this.inventory[kind] -= 1;
    this.blocksSaved = Math.max(0, this.blocksSaved - 1);
    this.fx.burst(x + 0.5, y + 0.5, z + 0.5, BLOCKS[kind].color, 9, 1.8);
    this.audio.place(kind);
    this.emit('place', { x, y, z, kind });
    return true;
  }

  /** A body standing in lava, or under the world, has lost. */
  checkDanger() {
    const p = this.player.pos;
    if (p.y < 1.2) { this.fail('You fell into the void'); return; }
    const x0 = Math.floor(p.x - 0.3), x1 = Math.floor(p.x + 0.3);
    const z0 = Math.floor(p.z - 0.3), z1 = Math.floor(p.z + 0.3);
    const y0 = Math.floor(p.y), y1 = Math.floor(p.y + 1.7);
    for (let y = y0; y <= y1; y += 1) {
      for (let z = z0; z <= z1; z += 1) {
        for (let x = x0; x <= x1; x += 1) {
          if (this.world.get(x, y, z) === EMBERGLASS) { this.fail('You stepped into emberglass'); return; }
        }
      }
    }
  }

  fail(reason) {
    if (this.mode !== MODE_PLAY) return;
    this.failReason = reason;
    this.audio.fail();
    this.setMode(MODE_FAIL);
    this.emit('fail', { reason });
  }

  win() {
    if (this.mode !== MODE_PLAY) return;
    this.audio.win();
    this.setMode(MODE_WIN);
    this.emit('win', {});
  }

  /** The live score: twin shards, the time left and the blocks you never spent. */
  updateScore() {
    const timeBonus = 1 + Math.max(0, Math.round(this.timer)) / 45;
    this.score = Math.round(this.shards * 120 * timeBonus * (1 + this.blocksSaved / 30));
    return this.score;
  }

  update(dt, input) {
    this.time += dt;
    this.sky.update(this.time);
    this.wall.update(this.time, dt);
    this.fx.update(dt);
    if (this.messageTimer > 0) this.messageTimer -= dt;

    if (this.mode === MODE_TITLE) {
      const a = this.time * 0.09;
      this.camera.position.set(Math.sin(a) * 24 - 4, 27 + Math.sin(a * 0.7) * 2, Math.cos(a) * 24 + 6);
      this.camera.lookAt(-4, 17, 6);
      this.selection.visible = false;
      this.updateScore();
      this.worldRenderer.update();
      return;
    }

    if (this.mode !== MODE_PLAY) {
      this.worldRenderer.update();
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) { this.timer = 0; this.fail('The mirror shattered'); return; }

    this.player.look(input.takeMouse());
    const wasGrounded = this.player.onGround;
    this.player.update(dt, input, this.world);
    if (this.shotCamera) {
      // A staged shot frames the world from outside the body; nothing else moves the camera.
      this.camera.position.copy(this.shotCamera.pos);
      this.camera.lookAt(this.shotCamera.target);
    }
    this.player.pos.x = Math.min(this.player.pos.x, -0.42);
    if (!wasGrounded && this.player.onGround === false && this.player.vel.y > 2) this.audio.jump();

    const slot = input.takeSlot();
    if (slot !== null && slot < HOTBAR.length) this.slot = slot;
    const wheel = input.takeWheel();
    if (wheel) this.slot = (this.slot + wheel + HOTBAR.length) % HOTBAR.length;

    const dir = this.player.direction();
    this.hit = raycastVoxel(this.world, this.camera.position, dir, RULES.reach);
    if (this.hit) {
      this.selection.visible = true;
      this.selection.position.set(this.hit.x + 0.5, this.hit.y + 0.5, this.hit.z + 0.5);
    } else this.selection.visible = false;

    this.breakTimer -= dt;
    this.placeTimer -= dt;
    if (input.breakDown && this.breakTimer <= 0) { this.breakBlock(); this.breakTimer = 0.19; }
    if (input.placeDown && this.placeTimer <= 0) { this.placeBlock(); this.placeTimer = 0.2; }

    this.checkDanger();
    if (this.mode === MODE_PLAY) {
      if (!this.shotHold) {
        this.reflection.update(dt, this);
        this.danger = this.reflection.danger;
      } else {
        this.reflection.group.position.copy(this.reflection.pos);
      }
      this.twinShards.update(this);
      this.updateScore();
    }
    this.worldRenderer.update();
  }
}
