// world.js: the voxel world in world coordinates — the wall is the plane x = 0, your side is
// negative x — plus the one rule that shapes MIRRORMASON: every edit lands on both sides at once.
import { AIR, WORLD, mirrorX } from './config.js';

export class VoxelWorld {
  constructor() {
    this.data = new Uint8Array(WORLD.w * WORLD.d * WORLD.h);
    this.dirty = new Set();
  }

  /** A block coordinate (its minimum corner) is inside the world. */
  inside(x, y, z) {
    return x >= -WORLD.ox && x < WORLD.w - WORLD.ox && y >= 0 && y < WORLD.h && z >= -WORLD.oz && z < WORLD.d - WORLD.oz;
  }

  index(x, y, z) {
    return (y * WORLD.d + z + WORLD.oz) * WORLD.w + x + WORLD.ox;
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
    const mx = mirrorX(x);
    if (!this.inside(x, y, z) || !this.inside(mx, y, z)) return false;
    const a = this.index(x, y, z), b = this.index(mx, y, z);
    if (this.data[a] === kind && this.data[b] === kind) return false;
    this.data[a] = kind;
    this.data[b] = kind;
    this.markDirty(x, z);
    this.markDirty(mx, z);
    return true;
  }

  /** Flag the 16x16 chunk holding a column for the renderer's next rebuild. */
  markDirty(x, z) {
    this.dirty.add(`${Math.floor((x + WORLD.ox) / 16)},${Math.floor((z + WORLD.oz) / 16)}`);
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
