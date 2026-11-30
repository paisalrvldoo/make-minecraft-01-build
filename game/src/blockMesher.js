// blockMesher.js: turns a chunk of voxels into two merged, vertex-coloured meshes, one lit surface
// mesh and one unlit glow mesh, with baked corner ambient occlusion so the blocks read softly.
import * as THREE from '../vendor/three.module.min.js';
import { BLOCKS, WORLD, isClear } from './config.js';

// Side faces sit well below the tops so blocks read as cubes instead of flat cells.
const FACES = [
  { n: [1, 0, 0], shade: 0.64, tint: [1.06, 1.0, 0.93], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], shade: 0.58, tint: [0.93, 0.98, 1.06], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], shade: 1.14, tint: [1.07, 1.0, 0.9], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], shade: 0.34, tint: [0.95, 1.0, 1.08], c: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]] },
  { n: [0, 0, 1], shade: 0.55, tint: [1.03, 0.99, 0.95], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], shade: 0.48, tint: [0.96, 0.99, 1.05], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

// The two halves of the world are lit differently on purpose: hot sunset amber on your side, cold
// blue-violet on the Reflection's side, so a glance across the wall reads which half you are on.
const AMBER_SIDE = [1.42, 0.92, 0.55];
const VIOLET_SIDE = [0.64, 0.74, 1.46];

const AO_LEVELS = [0.52, 0.68, 0.84, 1.0];
const rgbCache = new Map();
function toLinear(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    // Vertex colours arrive raw, so convert the palette's sRGB hex into the renderer's linear space.
    v = [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
    rgbCache.set(hex, v);
  }
  return v;
}

function blockTint(kind, x, y, z) {
  // A stable per-block variation keeps large surfaces from looking flat.
  const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return 0.9 + (h - Math.floor(h)) * 0.2;
}

/** The colour of one face of a kind: grass on top, its own material on the sides. */
function faceColor(kind, ny) {
  const block = BLOCKS[kind];
  if (ny === 1 && block.top) return block.top;
  if (ny === -1 && block.under) return block.under;
  return block.side || block.color;
}

function solidAt(world, x, y, z) {
  return !isClear(world.get(x, y, z));
}

function cornerAo(world, x, y, z, face, corner) {
  const [nx, ny, nz] = face.n;
  const [cx, cy, cz] = corner;
  // The two axes tangent to the face, and which side of each this corner sits on.
  const axes = [0, 1, 2].filter((a) => face.n[a] === 0);
  const offsets = axes.map((a) => ( [cx, cy, cz][a] === 1 ? 1 : -1 ));
  const p = [x + nx, y + ny, z + nz];
  const p1 = [...p], p2 = [...p], pc = [...p];
  p1[axes[0]] += offsets[0];
  p2[axes[1]] += offsets[1];
  pc[axes[0]] += offsets[0];
  pc[axes[1]] += offsets[1];
  const s1 = solidAt(world, ...p1) ? 1 : 0;
  const s2 = solidAt(world, ...p2) ? 1 : 0;
  const sc = solidAt(world, ...pc) ? 1 : 0;
  if (s1 && s2) return 0;
  return 3 - (s1 + s2 + sc);
}

class Bucket {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.idx = [];
  }
  quad(world, kind, x, y, z, face) {
    const base = rgb(faceColor(kind, face.n[1]));
    const tint = blockTint(kind, x, y, z);
    const side = x < 0 ? AMBER_SIDE : VIOLET_SIDE;
    const start = this.pos.length / 3;
    for (let i = 0; i < 4; i += 1) {
      const corner = face.c[i];
      this.pos.push(x + corner[0], y + corner[1], z + corner[2]);
      this.nor.push(face.n[0], face.n[1], face.n[2]);
      const ao = AO_LEVELS[cornerAo(world, x, y, z, face, corner)];
      const light = face.shade * ao * tint;
      this.col.push(
        Math.min(1, base[0] * light * face.tint[0] * side[0]),
        Math.min(1, base[1] * light * face.tint[1] * side[1]),
        Math.min(1, base[2] * light * face.tint[2] * side[2]),
      );
    }
    this.idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/** Build the lit and glow geometries for the chunk whose index corner is (cx * 16, 0, cz * 16). */
export function buildChunk(world, cx, cz) {
  const lit = new Bucket();
  const glow = new Bucket();
  const x0 = cx * 16 - WORLD.ox, z0 = cz * 16 - WORLD.oz;
  const x1 = Math.min(x0 + 16, WORLD.w - WORLD.ox), z1 = Math.min(z0 + 16, WORLD.d - WORLD.oz);
  for (let y = 0; y < WORLD.h; y += 1) {
    for (let z = z0; z < z1; z += 1) {
      for (let x = x0; x < x1; x += 1) {
        const kind = world.get(x, y, z);
        if (kind === 0) continue;
        const target = BLOCKS[kind].glow > 0.5 ? glow : lit;
        for (const face of FACES) {
          if (!isClear(world.get(x + face.n[0], y + face.n[1], z + face.n[2]))) continue;
          target.quad(world, kind, x, y, z, face);
        }
      }
    }
  }
  return { lit: lit.geometry(), glow: glow.geometry() };
}

export const CHUNKS_X = WORLD.w / 16;
export const CHUNKS_Z = WORLD.d / 16;
