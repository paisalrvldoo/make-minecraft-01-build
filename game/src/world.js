// The voxel world: a flat array of block kinds plus the one rule that shapes MIRRORMASON, every
// edit landing on both sides of the wall at once.
import { AIR, WORLD, mirrorIndex } from './config.js';

export class VoxelWorld {
  constructor() {
    this.data = new Uint8Array(WORLD.w * WORLD.d * WORLD.h);
    this.dirty = new Set();
  }

  inside(x, y, z) {
    return x >= 0 && x < WORLD.w && y >= 0 && y < WORLD.h && z >= 0 && z < WORLD.d;
  }

  index(x, y, z) {
    return (y * WORLD.d + z) * WORLD.w + x;
  }

  get(x, y, z) {
    if (!this.inside(x, y, z)) return AIR;
    return this.data[this.index(x, y, z)];
  }

  setRaw(x, y, z, kind) {
    if (!this.inside(x, y, z)) return;
    this.data[this.index(x, y, z)] = kind;
    this.markDirty(x, z);
  }

  /** Set a block and its twin across the wall. Returns true when either side changed. */
  setMirrored(x, y, z, kind) {
    const mx = mirrorIndex(x);
    if (!this.inside(x, y, z) || !this.inside(mx, y, z)) return false;
    const a = this.index(x, y, z), b = this.index(mx, y, z);
    if (this.data[a] === kind && this.data[b] === kind) return false;
    this.data[a] = kind;
    this.data[b] = kind;
    this.markDirty(x, z);
    this.markDirty(mx, z);
    return true;
  }

  markDirty(x, z) {
    this.dirty.add(`${x >> 4},${z >> 4}`);
  }

  takeDirty() {
    const out = [...this.dirty];
    this.dirty.clear();
    return out;
  }

  /** The highest solid block in a column, or -1 for void. */
  surfaceY(x, z) {
    for (let y = WORLD.h - 1; y >= 0; y -= 1) {
      const k = this.get(x, y, z);
      if (k !== AIR && k !== 6) return y;
    }
    return -1;
  }

  clear() {
    this.data.fill(AIR);
    this.dirty.clear();
  }
}
