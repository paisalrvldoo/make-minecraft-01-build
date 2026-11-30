// main.js: boots the renderer and camera, wires input to the game, runs the frame loop and stages
// the ?shot= screenshot scenes from the real game code.
import * as THREE from '../vendor/three.module.min.js';
import { MirrorMason } from './game.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';
import { createHud } from './hud.js';
import { createTitleScreen } from './titleScreen.js';
import { createEndScreen } from './endScreen.js';
import { GlowComposer } from './glow.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 400);
const game = new MirrorMason(canvas, renderer, scene, camera);
const composer = new GlowComposer(renderer, scene, camera);

const hud = createHud(game);
const title = createTitleScreen(game);
const end = createEndScreen(game);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);
game.seed = Number.isFinite(seed) && seed > 0 ? seed : 7;

const input = new Input(canvas);
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') game.start();
});
input.onClick = () => {
  game.audio.resume();
  if (game.mode === 'title') game.start();
  else if (game.mode === 'fail' || game.mode === 'win') game.start();
};

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize();
});

if (shot) {
  stageShot(shot, game, seed);
  // The screenshot scenes render a few warm-up frames, then announce readiness.
  let frames = 0;
  const settle = () => {
    frames += 1;
    game.update(1 / 60, input);
    composer.render();
    hud.update();
    title.update();
    end.update();
    if (frames > 4) window.__shotReady = true;
    requestAnimationFrame(settle);
  };
  settle();
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.update(dt, input);
    composer.render();
    hud.update();
    title.update();
    end.update();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
