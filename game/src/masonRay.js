// masonRay.js: the block the mason is looking at, found by stepping the voxel grid along the view
// ray (Amanatides-Woo), plus the face normal you would place against.
import { WORLD, isSolid } from './config.js';

export function raycastVoxel(world, origin, dir, maxDist) {
  let x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
  const stepX = Math.sign(dir.x) || 0;
  const stepY = Math.sign(dir.y) || 0;
  const stepZ = Math.sign(dir.z) || 0;
  // Distance along the ray for one whole block on each axis; infinite when the ray is parallel to it.
  const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
  const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
  const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;
  // Distance to the first boundary crossing on each axis.
  let tMaxX = stepX !== 0 ? (stepX > 0 ? x + 1 - origin.x : origin.x - x) * tDeltaX : Infinity;
  let tMaxY = stepY !== 0 ? (stepY > 0 ? y + 1 - origin.y : origin.y - y) * tDeltaY : Infinity;
  let tMaxZ = stepZ !== 0 ? (stepZ > 0 ? z + 1 - origin.z : origin.z - z) * tDeltaZ : Infinity;
  // The face crossed on the step that reached the hit block; place against it.
  let nx = 0, ny = 0, nz = 0;
  let t = 0;
  while (t <= maxDist) {
    if (x >= 0 && x < WORLD.w && y >= 0 && y < WORLD.h && z >= 0 && z < WORLD.d) {
      const kind = world.get(x, y, z);
      if (isSolid(kind)) {
        return { x, y, z, kind, nx, ny, nz, distance: t };
      }
    }
    // Advance across whichever axis boundary the ray meets first.
    if (tMaxX < tMaxY && tMaxX < tMaxZ) {
      x += stepX; t = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
    } else if (tMaxY < tMaxZ) {
      y += stepY; t = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
    } else {
      z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
    }
  }
  return null;
}
