// endScreen.js: the fail and win cards, with the run's real numbers and the restart prompt.
function timeText(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createEndScreen(game) {
  const el = document.getElementById('end-screen');
  let built = null;

  function build(mode) {
    const won = mode === 'win';
    const shards = game.shards;
    const reason = won
      ? 'Every twin shard answered. The mirror holds — for now.'
      : game.failReason || 'The run ended.';
    el.innerHTML = `
      <div class="end-wrap">
        <div class="end-kicker">${won ? 'THE MIRROR HOLDS' : 'THE MIRROR IS DARK'}</div>
        <h2 class="end-title">${won ? 'TWIN SYNC' : 'SHATTERED'}</h2>
        <p class="end-reason">${reason}</p>
        <div class="end-stats">
          <div class="end-stat"><b>${shards}<span style="font-size:0.6em;opacity:.5">/8</span></b><span>SHARDS</span></div>
          <div class="end-stat"><b>${timeText(260 - game.timer)}</b><span>TIME</span></div>
          <div class="end-stat"><b>${game.blocksSaved}</b><span>BLOCKS SAVED</span></div>
          <div class="end-stat"><b>${game.score.toLocaleString('en-US')}</b><span>SCORE</span></div>
        </div>
        <div class="end-cta">PRESS R OR CLICK TO MASON AGAIN</div>
      </div>`;
  }

  return {
    update() {
      if ((game.mode === 'fail' || game.mode === 'win') && built !== game.mode) {
        built = game.mode;
        build(game.mode);
      }
      if (game.mode === 'play') built = null;
    },
  };
}
