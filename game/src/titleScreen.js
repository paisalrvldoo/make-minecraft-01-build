// titleScreen.js: the title card. It explains the mirror rule in three short cards and holds the
// real game behind it, slowly orbiting the world so the wall and the twin islands fill the frame.
export function createTitleScreen(game) {
  const el = document.getElementById('title-screen');
  // The card is static: the game keeps running behind it, so the update hook is only a placeholder.
  el.innerHTML = `
    <div class="title-wrap">
      <h1 class="title-mark">MIRRORMASON</h1>
      <p class="title-sub">A floating voxel world, split by a living mirror. Every block you break or place
      happens on the other side too — and your Reflection is walking there, over ground you cannot see.</p>
      <div class="title-rules">
        <div class="rule-card"><b>TWIN SHARDS</b><span>Touch each shard while your Reflection touches its twin. Stand still and let it catch up.</span></div>
        <div class="rule-card"><b>MIRROR EDITS</b><span>Your breaks and places echo across the wall. Build a bridge on your side to save it on the other.</span></div>
        <div class="rule-card"><b>THE SHATTER</b><span>Beat the clock or the mirror breaks. Fall, find emberglass, or lose your Reflection and the run ends.</span></div>
      </div>
      <div class="title-cta">CLICK TO ENTER THE MIRROR</div>
      <div class="title-foot">DESKTOP · KEYBOARD + MOUSE · POINTER LOCK · R RESTARTS ANY TIME</div>
    </div>`;
  return { update() {} };
}
