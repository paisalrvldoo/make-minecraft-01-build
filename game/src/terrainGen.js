// terrainGen.js: builds the floating twin world. Both sides are generated from one seed, but the
// Reflection's side drops into chasms and lava where your side is solid ground, so a safe walk on
// one side is a fall on the other.
import {
  AIR, GLASSTONE, EMBERSLATE, DUSKROOT, MIRRORQUARTZ, FLUXGLASS, EMBERGLASS,
  WORLD, isSolid,
} from './config.js';
import { fbm2, makeRng } from './random.js';

const LEFT_LO = 2, LEFT_HI = 30;   // block index range on your side of the wall
const RIGHT_LO = 33, RIGHT_HI = 61; // block index range on the Reflection's side
const SEA = 5; // nothing below this floats

function islandEdge(x, z, side) {
  // Soft, noisy shore so the island has a ragged floating silhouette.
  const ax = side === 0 ? x - LEFT_LO : x - RIGHT_LO;
  const width = side === 0 ? LEFT_HI - LEFT_LO : RIGHT_HI - RIGHT_LO;
  const edge = Math.min(ax, width - ax);
  const zedge = Math.min(z - 3, 60 - z);
  return Math.min(edge, zedge);
}

function leftHeight(x, z, seed) {
  const wx = x - WORLD.ox;
  const base = 11 + fbm2(wx * 0.11, z * 0.09, seed + 11, 3) * 4;
  let h = Math.round(base / 2) * 2; // two-block terraces read as mesas, not noise
  // Broad mesa shelves.
  const shelf = fbm2(wx * 0.055 + 8, z * 0.05, seed + 23, 2);
  if (shelf > 0.62) h += 2;
  // A few pits in the shelf (void, not a floor): something to jump.
  const pit = fbm2(wx * 0.33 + 3, z * 0.33 + 9, seed + 41, 2);
  const nearSpawn = Math.abs(z - 32) < 6 && Math.abs(wx + 6) < 7;
  if (pit > 0.7 && !nearSpawn) h = -1;
  return h;
}

function rightHeight(x, z, seed) {
  const wx = x - WORLD.ox;
  const base = 10 + fbm2(wx * 0.13 + 40, z * 0.1, seed + 71, 3) * 5;
  let h = Math.round(base / 2) * 2;
  const ridge = fbm2(wx * 0.3 + 2, z * 0.3, seed + 89, 2);
  if (ridge > 0.66) h += 2;
  // Chasms: the mirror of your flat ground is often empty air.
  const chasm = fbm2(wx * 0.2 + 17, z * 0.13 + 5, seed + 101, 3);
  const nearSpawn = Math.abs(z - 32) < 5 && Math.abs(wx - 6) < 6;
  if (chasm < 0.39 && !nearSpawn) h = -1;
  return h;
}

function fillColumn(world, xi, zi, h, style, rng) {
  if (h < SEA) return;
  const depth = 3 + Math.floor(rng() * 4);
  const bottom = Math.max(SEA, h - depth);
  const x = xi - WORLD.ox, z = zi - WORLD.oz;
  for (let y = bottom; y <= h; y += 1) {
    let kind = y < h - 2 ? EMBERSLATE : GLASSTONE;
    if (y === h) {
      // Surface: grass over dirt, warm slate on the Reflection side, and a rare teal seam. Crystal
      // is left to the spires and high ground, so the island reads as ground, not coloured tiles.
      kind = GLASSTONE;
      const v = rng();
      if (style === 'right' && v < 0.3) kind = EMBERSLATE;
      if (v > 0.97) kind = FLUXGLASS;
    }
    world.setRaw(x, y, z, kind);
  }
}

function addSpire(world, xi, zi, top, rng) {
  const height = 2 + Math.floor(rng() * 3);
  const x = xi - WORLD.ox, z = zi - WORLD.oz;
  for (let i = 1; i <= height && top + i < WORLD.h; i += 1) world.setRaw(x, top + i, z, DUSKROOT);
  world.setRaw(x, top + height + 1, z, MIRRORQUARTZ);
}

export function generateWorld(world, seed) {
  world.clear();
  const rng = makeRng(seed * 2654435761 + 7);
  const heightLeft = new Int16Array(WORLD.w * WORLD.d);
  const heightRight = new Int16Array(WORLD.w * WORLD.d);

  for (let z = 0; z < WORLD.d; z += 1) {
    for (let x = LEFT_LO; x <= LEFT_HI; x += 1) {
      const edge = islandEdge(x, z, 0);
      let h = leftHeight(x, z, seed);
      if (edge < 3) h = -1;
      heightLeft[z * WORLD.w + x] = h;
      fillColumn(world, x, z, h, 'left', rng);
    }
    for (let x = RIGHT_LO; x <= RIGHT_HI; x += 1) {
      const edge = islandEdge(x, z, 1);
      let h = rightHeight(x, z, seed);
      if (edge < 3) h = -1;
      heightRight[z * WORLD.w + x] = h;
      fillColumn(world, x, z, h, 'right', rng);
      // Lava pools sit in the low basins of the Reflection side.
      if (h >= SEA && h <= 9) {
        for (let y = SEA - 1; y <= h; y += 1) world.setRaw(x - WORLD.ox, y, z - WORLD.oz, EMBERGLASS);
      }
      // Quartz crystals catch the light on high ground.
      if (h > 14 && rng() < 0.05) world.setRaw(x - WORLD.ox, h + 1, z - WORLD.oz, MIRRORQUARTZ);
    }
  }

  // Duskroot spires with a glow at their tip, on both sides.
  for (let i = 0; i < 22; i += 1) {
    const x = LEFT_LO + 2 + Math.floor(rng() * (LEFT_HI - LEFT_LO - 4));
    const z = 6 + Math.floor(rng() * 52);
    const h = heightLeft[z * WORLD.w + x];
    if (h > SEA + 2) addSpire(world, x, z, h, rng);
  }

  // Find 8 twin shard pads: your pad on solid ground, its twin mirrored; the last two twins hang
  // over a chasm, so they only become reachable once you bridge that gap from your side.
  const shards = [];
  const zSlots = [-23, -17, -11, -4, 2, 11, 17, 23];
  for (let i = 0; i < zSlots.length; i += 1) {
    const z = zSlots[i] + WORLD.oz;
    const candidates = [];
    for (let x = LEFT_LO + 4; x <= 28; x += 1) {
      const h = heightLeft[z * WORLD.w + x];
      if (h < SEA + 2 || !isSolid(world.get(x - WORLD.ox, h, z - WORLD.oz))) continue;
      const mx = WORLD.w - 1 - x;
      const rh = heightRight[z * WORLD.w + mx];
      const score = i === 5
        ? x * 0.4
        : i < 6
          ? (rh >= SEA ? 2 - Math.abs(rh - h) * 0.15 : 0)
          : (rh < 0 ? 2 : 0);
      candidates.push({ x, mx, h, rh, score });
    }
    if (candidates.length === 0) continue;
    candidates.sort((p, q) => q.score - p.score || Math.abs(p.x - 14) - Math.abs(q.x - 14));
    const pick = candidates[0];
    const { x, mx, h } = pick;
    let rh = pick.rh;
    let bridgePair = false;

    if (i === 5) {
      // The showcase pair: a twin chasm right beside the wall, crossed by one mirrored bridge.
      bridgePair = true;
      for (let dz = -3; dz <= 3; dz += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const zz = z - WORLD.oz + dz;
          const lx = x - WORLD.ox + dx;
          const top = Math.max(world.surfaceY(lx, zz), world.surfaceY(-1 - lx, zz));
          for (let y = SEA; y <= Math.max(top, SEA + 1); y += 1) {
            world.setRaw(lx, y, zz, AIR);
            world.setRaw(-1 - lx, y, zz, AIR);
          }
        }
      }
    }

    if (i >= 6) {
      // Twin bridge pairs: the Reflection's shard hangs over a real chasm, carved wider than one
      // column so it reads as a gap you must bridge from your side.
      const bx = mx - WORLD.ox;
      for (let dz = -2; dz <= 2; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const zz = z - WORLD.oz + dz;
          const top = world.surfaceY(bx + dx, zz);
          for (let y = SEA; y <= Math.max(top, SEA + 1); y += 1) world.setRaw(bx + dx, y, zz, AIR);
        }
      }
      rh = -1;
    }
    const ay = bridgePair ? h + 2.2 : h + 1 + 0.62;
    const by = bridgePair ? ay : rh >= SEA ? rh + 1 + 0.62 : ay;
    const ax = x - WORLD.ox + 0.5;
    shards.push({
      ax, ay, az: z - WORLD.oz + 0.5,
      bx: mx - WORLD.ox + 0.5, by, bz: z - WORLD.oz + 0.5,
      got: false, glow: 0,
    });
  }

  // The mason's overlook: a quartz-rimmed deck held up by four glasstone legs, high enough to see
  // both halves of the world on the first frame.
  const sx = -12.5, sz = 0.5;
  const groundY = world.surfaceY(Math.floor(sx), Math.floor(sz));
  let deckY = groundY + 5;
  for (let y = deckY; y < WORLD.h - 1; y += 1) world.setRaw(Math.floor(sx), y, Math.floor(sz), AIR);
  for (let dz = -3; dz <= 2; dz += 1) {
    for (let dx = -3; dx <= 2; dx += 1) {
      const bx = Math.floor(sx) + dx, bz = Math.floor(sz) + dz;
      for (let y = deckY + 1; y <= deckY + 9; y += 1) world.setRaw(bx, y, bz, AIR);
      world.setRaw(bx, deckY, bz, dx === -3 || dx === 2 || dz === -3 || dz === 2 ? MIRRORQUARTZ : GLASSTONE);
      if (dx === -3 || dx === 2 || dz === -3 || dz === 2) {
        for (let y = Math.max(SEA, deckY - 3); y < deckY; y += 1) world.setRaw(bx, y, bz, GLASSTONE);
      }
    }
  }

  return {
    shards,
    spawn: { x: sx, y: deckY + 1.05, z: sz },
    heights: { left: heightLeft, right: heightRight },
  };
}
