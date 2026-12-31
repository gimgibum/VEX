'use strict';
// 키보드, 마우스, 터치 입력을 하나의 동작 목록으로 모은다.
// 한글 입력 상태에서도 동작하도록 글자가 아니라 키 위치(e.code)로 읽는다.

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', KeyC: 'crouch', ShiftLeft: 'dodge', ShiftRight: 'dodge',
  KeyJ: 'attack', KeyZ: 'attack', KeyK: 'skill1', KeyX: 'skill1', KeyL: 'skill2',
  KeyT: 'spar', KeyR: 'reset', KeyM: 'mute', KeyH: 'help', KeyF: 'full',
};

const Input = {
  held: new Set(), buffer: new Map(), clock: 0, stick: { x: 0, y: 0 }, aimX: null, onAny: null,

  press(action) {
    this.held.add(action);
    this.buffer.set(action, this.clock);
  },
  release(action) { this.held.delete(action); },
  // 조금 일찍 누른 입력도 받아 준다.
  take(action, window = 0.18) {
    const t = this.buffer.get(action);
    if (t === undefined || this.clock - t > window) return false;
    this.buffer.delete(action);
    return true;
  },
  move() {
    let x = this.held.has('right') - this.held.has('left') + this.stick.x;
    let y = this.held.has('down') - this.held.has('up') + this.stick.y;
    const len = Math.hypot(x, y);
    if (len < 0.2) return { x: 0, y: 0, on: false };
    return { x: x / Math.max(1, len), y: y / Math.max(1, len), on: true };
  },
  clear() { this.held.clear(); this.stick.x = this.stick.y = 0; },
};

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // 브라우저 단축키는 그대로 둔다
  const action = KEYMAP[e.code];
  if (action) e.preventDefault();
  if (e.repeat) return;
  if (Input.onAny && Input.onAny()) return;
  if (action) Input.press(action);
});
addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) Input.release(a); });
addEventListener('blur', () => Input.clear());

async function toggleFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
}

function bindPointer(canvas) {
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (Input.onAny && Input.onAny()) return;
    if (e.pointerType !== 'mouse') return;
    if (e.button === 2) { Input.press('dodge'); Input.release('dodge'); }
    if (e.button !== 0) return;
    Input.aimX = e.clientX / innerWidth;
    Input.press('attack');
  });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) { Input.release('attack'); Input.aimX = null; } });

  addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

  for (const b of document.querySelectorAll('[data-act]')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); Input.press(b.dataset.act); });
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => Input.release(b.dataset.act));
  }
  const pad = document.getElementById('stick'), knob = pad.firstElementChild;
  const track = (e) => {
    const r = pad.getBoundingClientRect();
    let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1;
    const l = Math.max(1, Math.hypot(x, y));
    Input.stick.x = x /= l; Input.stick.y = y /= l;
    knob.style.transform = `translate(${x * 32}px, ${y * 32}px)`;
  };
  const stop = () => { Input.stick.x = Input.stick.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); track(e); });
  pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) track(e); });
  pad.addEventListener('pointerup', stop);
  pad.addEventListener('pointercancel', stop);
}
