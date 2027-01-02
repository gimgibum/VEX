'use strict';
// 키보드, 마우스, 터치 입력을 하나의 동작 목록으로 모은다.
// 한글 입력 상태에서도 동작하도록 글자가 아니라 키 위치(e.code)로 읽는다.

const Keys = {
  // 동작, 설정 창에 보이는 이름, 기본 키
  LIST: [
    ['up', '위로 이동', 'KeyW'], ['left', '왼쪽으로 이동', 'KeyA'], ['down', '아래로 이동', 'KeyS'], ['right', '오른쪽으로 이동', 'KeyD'],
    ['jump', '점프', 'Space'], ['run', '달리기', 'ShiftLeft'], ['dodge', '회피', 'KeyQ'],
    ['attack', '공격', 'KeyJ'], ['skill1', '스킬 1', 'KeyK'], ['skill2', '스킬 2', 'KeyL'], ['skill3', '스킬 3', 'KeyO'], ['ult', '궁극기', 'KeyI'],
    ['camL', '화면 왼쪽으로 돌리기', 'Comma'], ['camR', '화면 오른쪽으로 돌리기', 'Period'],
    ['spar', '대련 상대', 'KeyT'], ['reset', '처음부터 다시', 'KeyR'], ['full', '전체 화면', 'KeyF'], ['mute', '음소거', 'KeyM'], ['help', '도움말 숨기기', 'KeyH'],
  ],
  // 보조 키. 다른 동작에 지정하면 그쪽이 우선한다.
  EXTRA: { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyZ: 'attack', KeyX: 'skill1' },
  NAMES: {
    Space: 'Space', ShiftLeft: 'Shift', Enter: 'Enter', Tab: 'Tab', Backspace: 'Back', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`',
  },
  bound: new Map(), // 동작 → 키

  tidy: (code) => (code === 'ShiftRight' ? 'ShiftLeft' : code === 'NumpadEnter' ? 'Enter' : code),
  label(code) {
    if (Object.hasOwn(this.NAMES, code)) return this.NAMES[code];
    const m = /^(Key|Digit|Numpad)([A-Z0-9])$/.exec(code);
    return m ? (m[1] === 'Numpad' ? 'Num' : '') + m[2] : '';
  },
  name(action) { return this.LIST.find((k) => k[0] === action)[1]; },
  show(action) { return this.label(this.bound.get(action)); },
  action(raw) {
    const code = this.tidy(raw);
    for (const [action, key] of this.bound) if (key === code) return action;
    return Object.hasOwn(this.EXTRA, code) ? this.EXTRA[code] : undefined;
  },
  // 이미 쓰는 키를 고르면 두 동작의 키를 맞바꾸고, 밀려난 동작을 돌려준다.
  assign(action, code) {
    const old = this.bound.get(action), other = [...this.bound].find(([a, key]) => key === code && a !== action)?.[0];
    this.bound.set(action, code);
    if (other) this.bound.set(other, old);
    return other;
  },
  // 저장된 키를 되살린다. 저장된 적이 없거나 겹치는 동작에는 기본 키를, 그 키를 이미 쓰면 남는 기본 키를 준다.
  restore(saved) {
    const got = new Map(), used = new Set(), give = (action, key) => { got.set(action, key); used.add(key); };
    for (const [action] of this.LIST) if (typeof saved[action] === 'string' && this.label(saved[action]) && !used.has(saved[action])) give(action, saved[action]);
    for (const [action, , key] of this.LIST) if (!got.has(action) && !used.has(key)) give(action, key);
    for (const [action] of this.LIST) if (!got.has(action)) give(action, this.LIST.find((k) => !used.has(k[2]))[2]);
    this.bound = new Map(this.LIST.map(([action]) => [action, got.get(action)]));
  },
};
Keys.restore({});

const Input = {
  held: new Set(), buffer: new Map(), clock: 0, stick: { x: 0, y: 0 }, aim: null, mouse: false,

  // aim: 마우스로 공격할 때 커서의 화면 위치. 키나 버튼으로 공격하면 지운다.
  press(action, aim = null) {
    if (action === 'attack') this.aim = aim;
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
  clear() { this.held.clear(); this.aim = null; this.mouse = false; this.stick.x = this.stick.y = 0; },
};

addEventListener('keydown', (e) => {
  if (!Settings.box || Settings.open || e.ctrlKey || e.metaKey || e.altKey || (e.target.matches?.('#online input') && e.code !== 'Escape')) return; // 그림을 불러오는 동안에는 받지 않고, 설정 창과 브라우저 단축키는 그대로 둔다
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) Settings.show(); return; }
  const action = Keys.action(e.code);
  if (action) e.preventDefault();
  if (e.repeat) return;
  if (Game.mode !== 'play' && Menu.key(e)) { e.preventDefault(); return; }
  if (action) Input.press(action);
});
addEventListener('keyup', (e) => { const a = Keys.action(e.code); if (a) Input.release(a); });
addEventListener('blur', () => Input.clear());

async function toggleFullscreen() {
  if (document.fullscreenElement) { await document.exitFullscreen(); return; }
  await document.documentElement.requestFullscreen();
  navigator.keyboard?.lock?.(['Escape']).catch(() => {}); // 전체 화면에서도 Esc 로 설정을 연다 (Chrome, Edge). 길게 누르면 전체 화면이 꺼진다
}

function bindPointer(canvas) {
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (Game.mode === 'title') { const i = Title.at(e.clientX, e.clientY); if (i >= 0 && !e.button) Title.pick(i); return; } // 시작 화면의 얼굴
    if (e.pointerType !== 'mouse') return;
    if (e.button === 2) { Input.press('dodge'); Input.release('dodge'); }
    if (e.button !== 0) return;
    Input.mouse = true;
    Input.press('attack', { x: e.clientX, y: e.clientY });
  });
  canvas.addEventListener('pointermove', (e) => { if (Game.mode === 'title' && e.pointerType === 'mouse') Title.hover(e.clientX, e.clientY); });
  canvas.addEventListener('pointerleave', () => { Title.hot = -1; });
  addEventListener('pointermove', (e) => { if (Input.mouse && Input.aim) Input.aim = { x: e.clientX, y: e.clientY }; }); // 누른 채 움직이면 다음 공격이 커서를 따라간다
  addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) { Input.release('attack'); Input.mouse = false; } });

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
    const tilt = Math.hypot(x, y), l = Math.max(1, tilt);
    if (tilt > 0.95) Input.held.add('run'); else Input.held.delete('run'); // 끝까지 밀면 달린다
    Input.stick.x = x /= l; Input.stick.y = y /= l;
    knob.style.transform = `translate(${x * 32}px, ${y * 32}px)`;
  };
  const stop = () => { Input.stick.x = Input.stick.y = 0; Input.held.delete('run'); knob.style.transform = ''; };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.setPointerCapture(e.pointerId); track(e); });
  pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) track(e); });
  pad.addEventListener('pointerup', stop);
  pad.addEventListener('pointercancel', stop);
}
