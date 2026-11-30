// Seeded randomness and value noise, so every seed rebuilds the same floating world.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    // xorshift32: cheap, deterministic and good enough for terrain decisions.
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function hash2(x, z, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1]: four hashed corners blended with a smoothstep. */
export function noise2(x, z, seed) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi, seed), b = hash2(xi + 1, zi, seed);
  const c = hash2(xi, zi + 1, seed), d = hash2(xi + 1, zi + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

/** A few octaves of value noise, in [0, 1], each half the strength and twice the frequency. */
export function fbm2(x, z, seed, octaves = 3) {
  let sum = 0, amp = 1, norm = 0, fx = x, fz = z;
  for (let i = 0; i < octaves; i += 1) {
    sum += noise2(fx, fz, seed + i * 101) * amp;
    norm += amp;
    amp *= 0.5;
    fx *= 2.03; fz *= 2.03;
  }
  return sum / norm;
}

/** Pick one item from a list with the given rng. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}
