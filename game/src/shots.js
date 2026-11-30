// shots.js: stages ?shot=start|play|build|end from the real game code. Each scene builds its bridge
// with the same mirrored edit the player uses, then stands the mason and the Reflection on opposite
// sides of the wall, so every screenshot is a real frame of the running rules.
import * as THREE from '../vendor/three.module.min.js';
import { DUSKROOT, GLASSTONE } from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';

/** A drifting cloud of mirror dust that catches the sunset around the cover's bridge. */
function shardMotes(scene, centre) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(205,250,255,0.85)');
  grad.addColorStop(1, 'rgba(130,215,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const count = 150;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = centre.x - 4.5 + Math.random() * 9;
    pos[i * 3 + 1] = centre.y - 2.6 + Math.random() * 6.4;
    pos[i * 3 + 2] = centre.z - 5.5 + Math.random() * 11;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.17,
    map: new THREE.CanvasTexture(c),
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xd9f8ff,
  }));
  scene.add(points);
  return points;
}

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

// The staged bridges are laid in timber with stone footings, so they read as something the mason
// built out of the island rather than a ribbon of glowing crystal.
const KIND = (x) => (x % 4 === 0 ? GLASSTONE : DUSKROOT);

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
    // its shard only because you laid yours. Both spans, the framed wall between them and the
    // Reflection on its far end are framed from outside, looking down the length of the chasm.
    deck(game, deckY, -8, -1, 9, 14);
    const here = { x: -7, y: deckY + 1, z: 11.5 };
    standAt(game, here.x, here.y, here.z, { x: 5.5, z: 11.5 }, -0.04);
    masonFigure(game.scene, game.player);
    const there = { x: 5.5, z: 11.5 };
    game.reflection.pos.set(there.x, deckY + 1, there.z);
    game.reflection.group.rotation.y = Math.atan2(-(here.x - there.x), -(here.z - there.z));
    // Raised and three-quarters: your deck in the foreground, the wall across the chasm, the
    // mirrored deck answering it with the Reflection facing you under the low sun.
    game.shotCamera = {
      pos: new THREE.Vector3(-4.2, deckY + 6.4, 22.5),
      target: new THREE.Vector3(0.2, deckY - 0.4, 11.5),
    };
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
    // The wall came apart behind the card: glowing plates hang where the pane stood.
    game.wall.shatter();
    // The run is over, so the frame is free: hang the camera above the island and let the card read.
    game.camera.position.set(-14, 22.5, 17);
    game.camera.lookAt(0.5, 13.5, 2);
    return;
  } else {
    // The cover: a deck laid along the wall, mirrored to the far side, with the Reflection walking it.
    // Close and three-quarters, the mason and the Reflection face each other across the framed pane
    // with the twin bridge between them, a loose shard hanging in the air and mirror dust around it.
    deck(game, deckY, -3, -1, 4, 18);
    const here = { x: -2.2, y: deckY + 1, z: 15.4 };
    standAt(game, here.x, here.y, here.z, { x: 1.6, z: 12.2 }, -0.03);
    masonFigure(game.scene, game.player);
    // A soft warm lamp behind the camera keeps the mason's back from going to silhouette.
    const lamp = new THREE.PointLight(0xffc08a, 68, 28, 2);
    lamp.position.set(-6.5, deckY + 4.4, 20);
    game.scene.add(lamp);
    const there = { x: 1.4, z: 12.6 };
    game.reflection.pos.set(there.x, deckY + 1, there.z);
    // Turn the Reflection to face the mason, so the two read as a pair across the wall.
    game.reflection.group.rotation.y = Math.atan2(-(here.x - there.x), -(here.z - there.z));

    // A loose shard hangs over the deck beside the mason, its twin answering on the far side.
    const pickup = game.meta.shards[5];
    pickup.ax = -1.2; pickup.ay = deckY + 3; pickup.az = 13.2;
    pickup.bx = 1.2; pickup.by = deckY + 3; pickup.bz = 13.2;
    game.twinShards.build(game.meta.shards);
    shardMotes(game.scene, { x: 0, y: deckY + 3, z: 13 });

    game.shotCamera = {
      pos: new THREE.Vector3(-5.9, deckY + 4.0, 22.7),
      target: new THREE.Vector3(0.3, deckY - 0.5, 12.0),
    };
    game.slot = 3;
    game.note('Twin shard in reach — hold still for your Reflection', 20);
  }
  game.reflection.history = [];
  game.updateScore();
}
