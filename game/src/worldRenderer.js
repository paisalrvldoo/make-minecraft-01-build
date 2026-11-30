// worldRenderer.js: keeps one merged mesh per 16x16 chunk and rebuilds only the chunks an edit
// touched, so breaking and placing stays instant while the world is large.
import * as THREE from '../vendor/three.module.min.js';
import { buildChunk, CHUNKS_X, CHUNKS_Z } from './blockMesher.js';

export class WorldRenderer {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.chunks = new Map();
    // One shared material per mesh kind: the chunk geometries carry all the colour themselves.
    this.litMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
    this.glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, fog: true, toneMapped: false });
  }

  rebuildAll() {
    for (const { lit, glow } of this.chunks.values()) {
      lit.dispose(); glow.dispose();
    }
    this.chunks.clear();
    this.group.clear();
    for (let cz = 0; cz < CHUNKS_Z; cz += 1) {
      for (let cx = 0; cx < CHUNKS_X; cx += 1) this.build(cx, cz);
    }
  }

  build(cx, cz) {
    const key = `${cx},${cz}`;
    const old = this.chunks.get(key);
    if (old) {
      this.group.remove(old.group);
      old.lit.dispose(); old.glow.dispose();
    }
    const { lit, glow } = buildChunk(this.world, cx, cz);
    const g = new THREE.Group();
    // An empty bucket still makes a geometry; skip it rather than draw nothing.
    if (lit.attributes.position.count > 0) g.add(new THREE.Mesh(lit, this.litMaterial));
    if (glow.attributes.position.count > 0) g.add(new THREE.Mesh(glow, this.glowMaterial));
    this.group.add(g);
    this.chunks.set(key, { group: g, lit, glow });

    // The dirty key set also notifies neighbours; rebuild any chunk border we may have opened.
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const nx = cx + dx, nz = cz + dz;
        if ((dx !== 0 || dz !== 0) && nx >= 0 && nz >= 0 && nx < CHUNKS_X && nz < CHUNKS_Z) {
          const nkey = `${nx},${nz}`;
          if (this.chunks.has(nkey) && this.world.dirty.has(nkey)) this.markAround(nx, nz);
        }
      }
    }
  }

  markAround(cx, cz) {
    // Rebuild a dirty neighbour on the next flush rather than recursively now.
    this.dirtyNeighbours = this.dirtyNeighbours || new Set();
    this.dirtyNeighbours.add(`${cx},${cz}`);
  }

  update() {
    const dirty = this.world.takeDirty();
    if (dirty.length === 0 && !this.dirtyNeighbours) return;
    const keys = new Set(dirty);
    if (this.dirtyNeighbours) for (const k of this.dirtyNeighbours) keys.add(k);
    this.dirtyNeighbours = null;
    for (const key of keys) {
      const [cx, cz] = key.split(',').map(Number);
      if (cx >= 0 && cz >= 0 && cx < CHUNKS_X && cz < CHUNKS_Z) this.build(cx, cz);
    }
  }
}
