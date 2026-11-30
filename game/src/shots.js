// shots.js: stages ?shot=start|play|build|end from the real game code, so each screenshot is a
// genuine frame of the running rules rather than a painted mock.
import { MODE_PLAY, MODE_TITLE } from './game.js';

export function stageShot(name, game, seed) {
  game.seed = seed;
  game.reset(seed);
  game.start();
  if (name === 'start') {
    game.setMode(MODE_TITLE);
    game.time = 12;
    return;
  }
  game.setMode(MODE_PLAY);
  game.time = 30;
  if (name === 'end') {
    game.timer = 38;
    game.shards = 5;
    game.fail('The mirror shattered while you reached for the last pair');
  }
}
