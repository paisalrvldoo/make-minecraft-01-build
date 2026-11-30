// MIRRORMASON's constants and palette: the block kinds, how each one looks, and the rules of the
// mirrored world. Everything here is original: no Minecraft names, colours or textures.
export const WORLD = {
  w: 64, // blocks across, world x from -32 to 31
  d: 64, // blocks deep, world z from -32 to 31
  h: 48,
  ox: 32, // world x = index - ox
  oz: 32,
};

export const RULES = {
  shardPairs: 8,
  timeLimit: 260, // seconds until the mirror shatters
  blocksPerKind: 6,
  reach: 6.5,
  gravity: 26,
  jumpSpeed: 8.4,
  walkSpeed: 4.6,
  sprintSpeed: 7.0,
  reflectionLag: 0.95, // seconds the Reflection trails behind your walk
  syncRadius: 1.9,
};

export const AIR = 0;
export const GLASSTONE = 1;
export const EMBERSLATE = 2;
export const DUSKROOT = 3;
export const MIRRORQUARTZ = 4;
export const FLUXGLASS = 5;
export const EMBERGLASS = 6;

// kind: id, name, colour, whether it glows, and whether it can be placed from the hotbar.
export const BLOCKS = [
  null,
  { id: GLASSTONE, name: 'Glasstone', color: '#9fd6cb', glow: 0.0, placeable: true, icon: '#8ecfc2' },
  { id: EMBERSLATE, name: 'Emberslate', color: '#585268', glow: 0.0, placeable: true, icon: '#5b556d' },
  { id: DUSKROOT, name: 'Duskroot', color: '#8a5738', glow: 0.0, placeable: true, icon: '#9a6038' },
  { id: MIRRORQUARTZ, name: 'Mirror Quartz', color: '#d9d2ff', glow: 0.85, placeable: true, icon: '#e7e2ff' },
  { id: FLUXGLASS, name: 'Fluxglass', color: '#6fe6ef', glow: 0.55, placeable: true, icon: '#6fe6ef' },
  { id: EMBERGLASS, name: 'Emberglass', color: '#ff8a3c', glow: 1.0, placeable: false, icon: '#ff8a3c' },
];

export const HOTBAR = [GLASSTONE, EMBERSLATE, DUSKROOT, MIRRORQUARTZ, FLUXGLASS];

// A warm, bright palette used by the sky, fog, HUD and glow.
export const PALETTE = {
  skyTop: '#2f6fb8',
  skyMid: '#7fc6e8',
  skyLow: '#ffd7a0',
  sun: '#fff1c4',
  fog: '#f3cf9e',
  mirror: '#a8f7ff',
  ink: '#20182b',
  ember: '#ff8a3c',
};

/** True for a block a body cannot pass through (emberglass is lava: you fall in). */
export function isSolid(kind) {
  return kind !== AIR && kind !== EMBERGLASS;
}

/** True for a kind that should not hide the face of a neighbour behind it. */
export function isClear(kind) {
  return kind === AIR;
}

/** The mirror of a block index: the block on the far side of the wall that pairs with it. */
export function mirrorIndex(i) {
  return WORLD.w - 1 - i;
}

/** The mirror of a world x coordinate (blocks span [x, x+1], so the wall sits at 0). */
export function mirrorX(x) {
  return -1 - x;
}
