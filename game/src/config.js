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

// kind: id, name, colour, whether it glows, and whether it can be placed from the hotbar. The
// terrain kinds carry the three natural faces — grass on top, dirt and stone on the sides and
// underside — so the island reads as ground rather than as coloured tiles.
export const BLOCKS = [
  null,
  { id: GLASSTONE, name: 'Glasstone', color: '#5f9145', top: '#5d9a43', side: '#7b5434', under: '#5b5c63', glow: 0.0, placeable: true, icon: '#66a44b' },
  { id: EMBERSLATE, name: 'Emberslate', color: '#67656d', top: '#5c5a62', side: '#6d6b74', glow: 0.0, placeable: true, icon: '#77757f' },
  { id: DUSKROOT, name: 'Duskroot', color: '#7c4a26', top: '#8d5a2f', side: '#6f4222', glow: 0.0, placeable: true, icon: '#8f5a31' },
  { id: MIRRORQUARTZ, name: 'Mirror Quartz', color: '#6f5cc4', top: '#8b78e8', side: '#5f4cae', glow: 0.85, placeable: true, icon: '#8f7ce8' },
  { id: FLUXGLASS, name: 'Fluxglass', color: '#2f8896', top: '#3fa6b4', side: '#286d78', glow: 0.55, placeable: true, icon: '#54c0cf' },
  { id: EMBERGLASS, name: 'Emberglass', color: '#ff6a22', top: '#ffb347', side: '#e2551a', glow: 1.0, placeable: false, icon: '#ff7a33' },
];

export const HOTBAR = [GLASSTONE, EMBERSLATE, DUSKROOT, MIRRORQUARTZ, FLUXGLASS];

// The sunset palette: indigo overhead, rose through the mid sky, amber at the horizon, with a
// dusty violet haze so the far island reads as distance rather than a whiteout.
export const PALETTE = {
  skyTop: '#150c2c',
  skyMid: '#582c66',
  skyLow: '#ff8a3c',
  sun: '#ffd39a',
  fog: '#5c3b63',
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
