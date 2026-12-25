// Keyboard, mouse and touch, unified into one small state object.
// Touch: left half is a virtual joystick, right side buttons are drawn by ui.js
// and hit-tested here through the same pointer events.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 640, y: 360, down: false, rightDown: false, clicked: false, rightClicked: false };
    this.joy = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
    this.touchButtons = new Set();
    this.anyKey = false;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      this.anyKey = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; this.mouse.rightDown = false; });

    const toGame = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width * canvas.width,
        y: (e.clientY - r.top) / r.height * canvas.height,
      };
    };
    canvas.addEventListener('mousemove', (e) => { const p = toGame(e); this.mouse.x = p.x; this.mouse.y = p.y; });
    canvas.addEventListener('mousedown', (e) => {
      const p = toGame(e); this.mouse.x = p.x; this.mouse.y = p.y;
      if (e.button === 0) { this.mouse.down = true; this.mouse.clicked = true; }
      if (e.button === 2) { this.mouse.rightDown = true; this.mouse.rightClicked = true; }
      this.anyKey = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rightDown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.anyKey = true;
      for (const t of e.changedTouches) {
        const p = toGame(t);
        if (p.x < 560 && !this.joy.active) {
          this.joy = { active: true, id: t.identifier, ox: p.x, oy: p.y, dx: 0, dy: 0 };
        } else {
          this.mouse.x = p.x; this.mouse.y = p.y; this.mouse.clicked = true; this.mouse.down = true;
          this.touchPoint = p;
        }
      }
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (this.joy.active && t.identifier === this.joy.id) {
          const p = toGame(t);
          let dx = p.x - this.joy.ox, dy = p.y - this.joy.oy;
          const len = Math.hypot(dx, dy);
          if (len > 70) { dx = dx / len * 70; dy = dy / len * 70; }
          this.joy.dx = dx / 70; this.joy.dy = dy / 70;
        }
      }
    }, { passive: false });
    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (this.joy.active && t.identifier === this.joy.id) this.joy.active = false, this.joy.dx = 0, this.joy.dy = 0;
      }
      if (e.touches.length === 0) { this.mouse.down = false; this.touchPoint = null; }
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
  }

  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (this.joy.active) { x += this.joy.dx; y += this.joy.dy; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y, moving: len > 0.12 };
  }

  wasPressed(...keys) { return keys.some((k) => this.pressed.has(k)); }
  held(...keys) { return keys.some((k) => this.keys.has(k)); }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.mouse.rightClicked = false;
  }
}
