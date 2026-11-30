// shots.js: stages ?shot=start|play|build|end from the real game code. Each scene builds its bridge
// with the same mirrored edit the player uses, then stands the mason and the Reflection on opposite
// sides of the wall, so every screenshot is a real frame of the running rules.
import { DUSKROOT, GLASSTONE, MIRRORQUARTZ } from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';

const KIND = (x) => (x % 3 === 0 ? DUSKROOT : x % 5 === 0 ? MIRRORQUARTZ : GLASSTONE);

/** Place a deck of blocks with the real mirrored edit, so it lands on both sides at once. */
function deck(game, y, x0, x1, z0, z1) {
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) game.world.setMirrored(x, y, z, KIND(x));
  }
  game.worldRenderer.rebuildAll();
}

/** Stand a body at (x, z) on the deck top `y`, facing `target`. */
function standAt(game, x, y, z, target, pitch = -0.05) {
  game.player.pos.set(x, y, z);
  game.player.vel.set(0, 0, 0);
  const dx = target.x - x, dz = target.z - z;
  game.player.yaw = Math.atan2(-dx, -dz);
  game.player.pitch = pitch;
}

export function stageShot(name, game, seed) {
  game.seed = seed;
  game.reset(seed);
  game.start();

  // The showcase pair sits in the chasm carved beside the wall (see terrainGen): solid ground ends
  // at x = -8 on your side and picks up at x = 7 on the Reflection's, with a five-block gap each.
  const pair = game.meta.shards[5];
  const deckY = 11;

  if (name === 'start') {
    game.shotHold = true;
    game.shards = 2;
    game.timer = 214;
    game.time = 9;
    game.setMode(MODE_TITLE);
    return;
  }

  game.shotHold = true;
  game.time = 26;
  game.setMode(MODE_PLAY);
  game.failReason = '';
  game.timer = 171;
  game.shards = 2;
  game.danger = 0.22;
  game.blocksSaved = 15;
  game.inventory = { 1: 2, 2: 3, 3: 1, 4: 4, 5: 6 };
  game.slot = 0;
  game.reflection.dead = false;

  if (name === 'build') {
    // Twin bridge: the same deck of placed blocks spans both halves, so the Reflection can reach
    // its shard only because you laid yours. Stand on your deck and look through the wall at it.
    deck(game, deckY, -7, -4, 9, 14);
    // Stand at the near end of your span and look straight down it: your deck runs out over the
    // chasm, the wall glows in the gap, and the mirrored deck with the Reflection answers it.
    standAt(game, -7, deckY + 1, 11.5, { x: 6, z: 11.5 }, -0.2);
    game.reflection.pos.set(4.5, deckY + 1, 11.5);
    game.reflection.group.rotation.y = -Math.PI / 2;
    game.shards = 1;
    game.timer = 138;
    game.danger = 0.66;
    game.note('Your bridge is its bridge — the far shard is in reach', 20);
  } else if (name === 'end') {
    deck(game, deckY, -7, 7, 10, 12);
    game.shards = 5;
    game.timer = 188;
    game.blocksSaved = 9;
    game.updateScore();
    game.fail('The mirror shattered — the sixth pair slipped away');
    // The run is over, so the frame is free: hang the camera above the island and let the card read.
    game.camera.position.set(-22, 28, 27);
    game.camera.lookAt(2, 12, 2);
    return;
  } else {
    // The cover: a deck laid along the wall, mirrored to the far side, with the Reflection walking it.
    // Stand back at the deck's near end so both walkways lead into the glowing pane side by side.
    deck(game, deckY, -2, -1, 4, 18);
    standAt(game, -1.5, deckY + 1, 17.4, { x: 0.9, z: 4.5 }, -0.09);
    game.reflection.pos.set(0.5, deckY + 1, 10.5);
    game.reflection.group.rotation.y = Math.PI;
    game.slot = 3;
    game.note('Twin shard in reach — hold still for your Reflection', 20);
  }
  game.reflection.history = [];
  game.updateScore();
}
