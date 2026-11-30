// hud.js: the glassy overlay — objective, shard pips, shatter clock, live score, the Reflection's
// danger meter and a hotbar whose icons are drawn block by block on small canvases.
import { BLOCKS, HOTBAR } from './config.js';

/** Scale a hex colour by `f`, clamped, for the lit and shaded faces of a drawn icon. */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

/** Paint one isometric block icon: top face bright, left dark, right darkest. */
function drawIcon(canvas, hex) {
  const c = canvas.getContext('2d');
  const s = canvas.width;
  c.clearRect(0, 0, s, s);
  const cx = s / 2, top = s * 0.18, half = s * 0.3, h = s * 0.26;
  const glow = c.createRadialGradient(cx, s * 0.45, s * 0.05, cx, s * 0.5, s * 0.5);
  glow.addColorStop(0, 'rgba(255,255,255,0.25)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, s, s);
  c.beginPath();
  c.moveTo(cx, top); c.lineTo(cx + half, top + h); c.lineTo(cx, top + h * 2); c.lineTo(cx - half, top + h);
  c.closePath();
  c.fillStyle = shade(hex, 1.3); c.fill();
  c.beginPath();
  c.moveTo(cx - half, top + h); c.lineTo(cx, top + h * 2); c.lineTo(cx, top + h * 3.2); c.lineTo(cx - half, top + h * 2.2);
  c.closePath();
  c.fillStyle = shade(hex, 0.78); c.fill();
  c.beginPath();
  c.moveTo(cx + half, top + h); c.lineTo(cx, top + h * 2); c.lineTo(cx, top + h * 3.2); c.lineTo(cx + half, top + h * 2.2);
  c.closePath();
  c.fillStyle = shade(hex, 0.55); c.fill();
  c.strokeStyle = 'rgba(255,250,235,0.5)';
  c.lineWidth = Math.max(1, s * 0.015);
  c.stroke();
}

/** The clock's mm:ss, counting a partial second as still remaining. */
function fmt(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function createHud(game) {
  const count = document.getElementById('shard-count');
  const pips = document.getElementById('pips');
  const timerEl = document.getElementById('timer');
  const clockFill = document.getElementById('clockfill');
  const clockPanel = document.querySelector('.clock');
  const scoreEl = document.getElementById('score');
  const dangerPanel = document.querySelector('.danger');
  const dangerFill = document.getElementById('dangerfill');
  const dangerLabel = document.getElementById('danger-label');
  const dangerSub = document.getElementById('danger-sub');
  const objectiveSub = document.getElementById('objective-sub');
  const toast = document.getElementById('toast');
  const hotbar = document.getElementById('hotbar');

  const pipEls = [];
  for (let i = 0; i < game.totalShards; i += 1) {
    const p = document.createElement('i');
    pips.appendChild(p);
    pipEls.push(p);
  }

  const slots = HOTBAR.map((kind, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    drawIcon(cv, BLOCKS[kind].icon);
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = String(i + 1);
    const n = document.createElement('span');
    n.className = 'n';
    slot.append(cv, key, n);
    hotbar.appendChild(slot);
    return { slot, n, kind };
  });

  let shownScore = 0;
  return {
    update() {
      count.textContent = String(game.shards);
      for (let i = 0; i < pipEls.length; i += 1) pipEls[i].classList.toggle('on', i < game.shards);
      timerEl.textContent = fmt(game.timer);
      const frac = Math.max(0, Math.min(1, game.timer / 260));
      clockFill.style.width = `${frac * 100}%`;
      clockPanel.classList.toggle('warning', game.timer < 45);

      // Ease the displayed score toward the real one so a claim reads as a roll-up.
      shownScore += (game.score - shownScore) * 0.18;
      if (Math.abs(game.score - shownScore) < 1) shownScore = game.score;
      scoreEl.textContent = Math.round(shownScore).toLocaleString('en-US');

      const danger = game.danger ?? 0;
      dangerFill.style.width = `${Math.max(6, danger * 100)}%`;
      dangerPanel.classList.toggle('risky', danger > 0.45);
      dangerLabel.textContent = danger > 0.7 ? 'VOID AHEAD' : danger > 0.45 ? 'UNSAFE' : 'SAFE';
      dangerSub.textContent = danger > 0.45
        ? 'Your Reflection has no ground — place blocks to bridge it'
        : 'Mirrored ground under your Reflection';

      objectiveSub.textContent = game.shards === 0
        ? 'Stand on your shard and wait for your Reflection'
        : `${game.totalShards - game.shards} twin pairs left · hold still at each shard`;

      for (let i = 0; i < slots.length; i += 1) {
        const { slot, n, kind } = slots[i];
        slot.classList.toggle('active', i === game.slot);
        const have = game.inventory[kind] || 0;
        n.textContent = String(have);
        slot.classList.toggle('empty', have <= 0);
      }

      const show = game.messageTimer > 0 && game.message;
      toast.textContent = game.message;
      toast.classList.toggle('show', Boolean(show));
    },
  };
}
