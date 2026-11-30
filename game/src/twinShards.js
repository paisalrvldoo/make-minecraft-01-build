// twinShards.js: eight mirrored pairs of shards. A pair is only claimed when you stand in one
// shard's light while your Reflection stands in its twin's, at the same moment.
import * as THREE from '../vendor/three.module.min.js';
import { RULES } from './config.js';

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(230,255,255,0.95)');
  grad.addColorStop(0.25, 'rgba(150,245,255,0.55)');
  grad.addColorStop(1, 'rgba(120,220,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createTwinShards(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const geo = new THREE.OctahedronGeometry(0.3, 0);
  // Slightly under clipping, so a shard read up close is a crystal, not a white sprite.
  const mat = new THREE.MeshBasicMaterial({ color: 0xa9e6f4, toneMapped: false });
  const haloGeo = new THREE.OctahedronGeometry(0.5, 0);
  const     haloMat = new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const tex = glowTexture();
  const beamGeo = new THREE.CylinderGeometry(0.1, 0.22, 7, 8, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0.04, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

  const pairs = [];

  function clear() {
    for (const p of pairs) {
      for (const m of p.meshes) group.remove(m);
    }
    pairs.length = 0;
  }

  function build(shards) {
    clear();
    for (let i = 0; i < shards.length; i += 1) {
      const s = shards[i];
      const meshes = [];
      for (const side of ['a', 'b']) {
        const x = side === 'a' ? s.ax : s.bx;
        const y = side === 'a' ? s.ay : s.by;
        const z = side === 'a' ? s.az : s.bz;
        const core = new THREE.Mesh(geo, mat);
        core.position.set(x, y, z);
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.copy(core.position);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xbffaff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
        sprite.position.copy(core.position);
        sprite.scale.setScalar(1.05);
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(x, y + 4, z);
        for (const m of [core, halo, sprite, beam]) m.userData.baseY = m.position.y;
        group.add(core, halo, sprite, beam);
        meshes.push(core, halo, sprite, beam);
      }
      pairs.push({ index: i, shard: s, meshes });
    }
  }

  function claim(p, game) {
    p.shard.got = true;
    game.shards += 1;
    for (const m of p.meshes) {
      if (m.isSprite || m.geometry === beamGeo) m.visible = false;
      else {
        m.material = m.material.clone();
        m.material.transparent = true;
        m.material.opacity = 0.22;
      }
    }
    game.emit('sync', { index: p.index, x: p.shard.bx, y: p.shard.by, z: p.shard.bz });
    game.note(`Twin ${game.shards} of ${game.totalShards} — both sides touched`);
    game.updateScore();
    if (game.shards >= game.totalShards) game.win();
  }

  return {
    group,
    build,
    update(game) {
      const t = game.time;
      for (const p of pairs) {
        if (p.shard.got) continue;
        const s = p.shard;
        for (let k = 0; k < p.meshes.length; k += 1) {
          const m = p.meshes[k];
          m.rotation.y = t * (k < 4 ? 0.9 : -0.9) + k;
          if (!m.isSprite) m.position.y = m.userData.baseY + Math.sin(t * 2 + k) * 0.12;
        }
        const ref = game.reflection;
        if (!ref) continue;
        const pd = Math.hypot(game.player.pos.x - s.ax, game.player.pos.y + 1 - s.ay, game.player.pos.z - s.az);
        const rd = Math.hypot(ref.pos.x - s.bx, ref.pos.y + 1 - s.by, ref.pos.z - s.bz);
        if (pd < RULES.syncRadius && rd < RULES.syncRadius + 0.4) claim(p, game);
      }
    },
  };
}
