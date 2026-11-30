// shots.js: stages ?shot=start|play|build|end from the real game code. Each scene builds a bridge
// across the showcase chasm with the same mirrored edit the player uses, then stands the mason and
// the Reflection on opposite sides of the wall.
import { DUSKROOT, GLASSTONE, MIRRORQUARTZ, RULES } from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';

/** Lay a bridge of blocks across the twin chasm at the showcase shard pair. */
function bridge(game, pair, width, from, to, deckY) {
  const bx = Math.floor(pair.ax), bz = Math.floor(pair.az);
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let x = from; x <= to; x += 1) {
      const kind = x % 3 === 0 ? DUSKROOT : x % 5 === 0 ? MIRRORQUARTZ : GLASSTONE;
      game.world.setMirrored(x, deckY, bz + dz, kind);
    }
  }
  game.world.setMirrored(bx, deckY + 3, bz + 3, MIRRORQUARTZ);
  game.worldRenderer.rebuildAll();
}

function facePlayerAt(game, pos, target, pitch = -0.06) {
  game.player.pos.set(pos.x, pos.y, pos.z);
  game.player.vel.set(0, 0, 0);
  const dx = target.x - pos.x, dz = target.z - pos.z;
  game.player.yaw = Math.atan2(-dx, -dz);
  game.player.pitch = pitch;
}

export function stageShot(name, game, seed) {
  game.seed = seed;
  game.reset(seed);
  game.start();
  const pair = game.meta.shards[5];
  const deckY = Math.round(pair.ay - 2.2);
  const bz = pair.az;
  const bx = Math.floor(pair.ax);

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
  game.timer = name === 'build' ? 178 : 163;
  game.shards = name === 'build' ? 1 : 2;
  game.failReason = '';
  game.danger = name === 'build' ? 0.66 : 0.22;

  if (name === 'build') {
    bridge(game, pair, 1, bx - 8, bx - 4, deckY);
    facePlayerAt(game, { x: bx - 8.6, y: deckY + 1.02, z: bz + 0.9 }, { x: bx + 6, y: deckY + 0.4, z: bz }, -0.32);
    game.reflection.pos.set(-(bx - 8.6) + 1.4, deckY + 1, bz + 0.5);
    game.reflection.dead = false;
    game.slot = 0;
    game.inventory = { 1: 3, 2: 4, 3: 2, 4: 1, 5: 5 };
    game.blocksSaved = 15;
    game.note('Bridging the gap — your Reflection follows', 12);
  } else if (name === 'end') {
    bridge(game, pair, 1, bx - 8, bx + 3, deckY);
    facePlayerAt(game, { x: bx - 3.4, y: deckY + 1.02, z: bz + 0.6 }, { x: bx + 8, y: deckY + 1.4, z: bz + 2 }, -0.02);
    game.shards = 5;
    game.timer = 22;
    game.blocksSaved = 9;
    game.updateScore();
    game.shotHold = false;
    game.fail('The mirror shattered — you reached for the sixth pair too late');
    return;
  } else {
    // The cover: both shards in one line of sight, the bridge of real placed blocks underfoot.
    bridge(game, pair, 1, bx - 10, bx + 3, deckY);
    facePlayerAt(game, { x: bx - 6.3, y: deckY + 1.02, z: bz + 1.4 }, { x: -bx, y: deckY + 1.2, z: bz }, -0.05);
    game.reflection.pos.set(-bx + 0.6, deckY + 1, bz);
    game.reflection.dead = false;
    game.slot = 3;
    game.inventory = { 1: 2, 2: 3, 3: 1, 4: 4, 5: 6 };
    game.blocksSaved = 16;
    game.note('Twin shard in reach — hold still for your Reflection', 20);
  }
  game.reflection.history = [];
  game.updateScore();
}
