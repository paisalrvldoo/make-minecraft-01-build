// input.js: keyboard, mouse and pointer lock. It only records what the player is doing; the
// player body and the mason's tool read it each frame.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.dx = 0; this.dy = 0;
    this.breakDown = false; this.placeDown = false;
    this.wheel = 0;
    this.slotKeys = [];
    this.locked = false;
    this.onLockChange = null;
    this.onClick = null;

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      // Digit presses are queued rather than applied here, so a quick 1–5 still lands in order.
      if (e.code.startsWith('Digit')) {
        const n = Number(e.code.slice(5));
        if (n >= 1 && n <= 9) this.slotKeys.push(n);
      }
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    // A window that loses focus should not keep a key stuck down.
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousedown', (e) => {
      if (!this.locked) {
        this.canvas.requestPointerLock?.();
        this.onClick?.();
        return;
      }
      if (e.button === 0) this.breakDown = true;
      if (e.button === 2) this.placeDown = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.breakDown = false;
      if (e.button === 2) this.placeDown = false;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.dx += e.movementX;
      this.dy += e.movementY;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      // Losing the lock mid-dig must not hold the button for the next frame.
      if (!this.locked) { this.breakDown = false; this.placeDown = false; }
      this.onLockChange?.(this.locked);
    });
    canvas.addEventListener('wheel', (e) => {
      this.wheel += Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });
  }

  /** Consume the mouse movement gathered since the last frame. */
  takeMouse() {
    const d = { dx: this.dx, dy: this.dy };
    this.dx = 0; this.dy = 0;
    return d;
  }

  /** The next queued hotbar key as a zero-based slot, or null. */
  takeSlot() {
    const n = this.slotKeys.shift();
    return n === undefined ? null : n - 1;
  }

  /** Consume the wheel direction gathered since the last frame. */
  takeWheel() {
    const w = this.wheel;
    this.wheel = 0;
    return w;
  }
}
