// shots.js: stages ?shot=start|play|build|end from the real game code. Each scene builds its bridge
// with the same mirrored edit the player uses, then stands the mason and the Reflection on opposite
// sides of the wall, so every screenshot is a real frame of the running rules.
import * as THREE from '../vendor/three.module.min.js';
import { DUSKROOT, GLASSTONE, MIRRORQUARTZ } from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';

/** The mason's own body, shown only when a shot frames the world from outside it. */
function masonFigure(scene, player) {
  const g = new THREE.Group();
  // A warm, slightly self-lit jacket so the mason stays legible against the sunset island.
  const jacket = new THREE.MeshStandardMaterial({ color: 0xf08a3c, emissive: 0x7a3410, emissiveIntensity: 0.55, roughness: 0.6, metalness: 0.06 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x584c68, roughness: 0.75 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf5ccA2, emissive: 0x4a2c18, emissiveIntensity: 0.3, roughness: 0.7 });
  const hat = new THREE.MeshStandardMaterial({ color: 0x342c40, roughness: 0.55 });
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

  const legL = box(0.22, 0.62, 0.26, cloth);
  const legR = box(0.22, 0.62, 0.26, cloth);
  legL.position.set(-0.16, 0.31, 0);
  legR.position.set(0.16, 0.31, 0);
  const body = box(0.62, 0.66, 0.34, jacket);
  body.position.set(0, 1.05, 0);
  const armL = box(0.17, 0.56, 0.21, jacket);
  const armR = box(0.17, 0.56, 0.21, jacket);
  armL.position.set(-0.4, 1.02, 0);
  armR.position.set(0.4, 1.02, 0);
  const head = box(0.42, 0.42, 0.4, skin);
  head.position.set(0, 1.62, 0.01);
  const brim = box(0.44, 0.06, 0.44, hat);
  brim.position.set(0, 1.83, 0);

  g.add(legL, legR, body, armL, armR, head, brim);
  g.position.copy(player.pos);
  g.rotation.y = player.yaw;
  scene.add(g);
  return g;
}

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
  const deckY = 13;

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
    // chasm, the framed wall holds the gap, and the mirrored deck with the Reflection answers it.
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
    // The camera stands off the real island and above the deck, looking three-quarters along the
    // wall, so the framed pane runs away through the frame with both islands and the chasm either
    // side of it, the mason near the foreground and the Reflection further down the bridge.
    deck(game, deckY, -3, -1, 4, 18);
    const here = { x: -1.5, y: deckY + 1, z: 16.6 };
    standAt(game, here.x, here.y, here.z, { x: 1.4, z: 3 }, -0.04);
    masonFigure(game.scene, game.player);
    game.reflection.pos.set(0.5, deckY + 1, 12.4);
    game.reflection.group.rotation.y = Math.PI;
    game.shotCamera = {
      pos: new THREE.Vector3(-13.5, deckY + 12.5, 27),
      target: new THREE.Vector3(0.3, deckY - 3.2, 5.5),
    };
    game.slot = 3;
    game.note('Twin shard in reach — hold still for your Reflection', 20);
  }
  game.reflection.history = [];
  game.updateScore();
}
