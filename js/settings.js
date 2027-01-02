'use strict';
// Esc 로 여는 설정 창: 소리 크기와 키를 바꾸고 이 브라우저에 저장한다. 열려 있는 동안 게임은 멈추지만, 온라인 대전은 이어진다.

const Settings = {
  STORE: 'noir.settings',
  box: null, waiting: null, swallow: null,

  load() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(this.STORE)) || {}; } catch { /* 저장소를 쓸 수 없으면 기본값으로 시작한다 */ }
    const vol = (v, d) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
    Sound.setVolume({ master: vol(s.master, Sound.DEFAULT.master), music: vol(s.music, Sound.DEFAULT.music), sfx: vol(s.sfx, Sound.DEFAULT.sfx), muted: s.muted === true });
    Quality.set(s.quality);
    const keys = s.keys || {};
    if (!keys.run && keys.dodge === 'ShiftLeft') delete keys.dodge; // 회피가 Shift 였을 때 저장된 설정
    Keys.restore(keys);
  },
  save() {
    const { master, music, sfx, muted } = Sound;
    try { localStorage.setItem(this.STORE, JSON.stringify({ master, music, sfx, muted, quality: Quality.mode, keys: Object.fromEntries(Keys.bound) })); } catch { /* 저장하지 못해도 이번 판에는 적용된다 */ }
  },

  get open() { return this.box.open; },
  show() {
    if (this.open) return;
    Input.clear(); Input.buffer.clear();
    this.say('');
    this.refresh();
    const leave = document.getElementById('leave'); leave.hidden = Game.mode === 'title'; leave.textContent = Room.live ? '방 나가기' : ['select', 'online'].includes(Game.mode) ? '처음 화면으로' : '캐릭터 선택으로';
    this.box.showModal();
  },
  hide() { this.box.close(); },

  say(msg) { document.getElementById('keymsg').textContent = msg; },
  wait(action) { this.waiting = action; this.refresh(); },

  capture(e) {
    if (this.swallow === e.code && e.type === 'keyup') { this.swallow = null; e.preventDefault(); return; }
    if (!this.waiting || e.type !== 'keydown') return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') { this.wait(null); this.say('키 변경을 취소했습니다'); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) { this.say('Ctrl, Alt, Windows 키는 브라우저 단축키와 겹쳐서 쓸 수 없습니다'); return; }
    const code = Keys.tidy(e.code);
    if (!Keys.label(code)) { this.say('이 키는 쓸 수 없습니다. 다른 키를 눌러 주세요'); return; }
    const action = this.waiting, other = Keys.assign(action, code);
    this.swallow = e.code;
    this.wait(null);
    this.save();
    this.say(other ? `${Keys.name(action)}: ${Keys.show(action)}. 이미 쓰던 키라서 서로 맞바꿨습니다 (${Keys.name(other)}: ${Keys.show(other)})` : `${Keys.name(action)}: ${Keys.show(action)}`);
  },

  // 화면에 보이는 값과 키 이름을 지금 설정에 맞춘다.
  refresh() {
    for (const k of ['master', 'music', 'sfx']) {
      const v = Math.round(Sound[k] * 100);
      const el = document.getElementById('vol-' + k);
      el.value = v; el.style.setProperty('--v', v + '%');
      document.getElementById('out-' + k).textContent = v;
    }
    document.getElementById('muted').checked = Sound.muted;
    for (const b of this.box.querySelectorAll('[data-quality]')) b.setAttribute('aria-pressed', b.dataset.quality === Quality.mode);
    for (const b of this.box.querySelectorAll('[data-key]')) {
      const on = b.dataset.key === this.waiting;
      b.textContent = on ? '키를 누르세요' : Keys.show(b.dataset.key);
      b.classList.toggle('on', on);
      b.setAttribute('aria-label', `${Keys.name(b.dataset.key)} 키 변경, 지금은 ${Keys.show(b.dataset.key)}`);
    }
    for (const el of document.querySelectorAll('#slots kbd')) el.textContent = Keys.show(el.dataset.for) + ({ attack: ' / 클릭', dodge: ' / 우클릭' }[el.dataset.for] || '');
    const move = ['up', 'left', 'down', 'right'].map((a) => Keys.show(a));
    const rows = [['이동', move.join(move.every((m) => m.length === 1) ? '' : ' ')], ['점프', Keys.show('jump')], ['달리기', Keys.show('run') + ' 누르고 이동'], ['화면 돌리기', Keys.show('camL') + ' ' + Keys.show('camR')],
      ...(World.online ? [] : World.training ? ['spar', 'reset'] : ['reset']).concat('full', 'mute', 'help').map((a) => [Keys.name(a), Keys.show(a)]), ['설정', 'Esc']];
    document.getElementById('help').replaceChildren(...rows.map(([name, key]) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = name; dd.textContent = key; row.append(dt, dd);
      return row;
    }));
  },

  init() {
    this.box = document.getElementById('settings');
    document.getElementById('keys').replaceChildren(...Keys.LIST.map(([action, name]) => {
      const row = document.createElement('div'), label = document.createElement('span'), b = document.createElement('button');
      label.textContent = name; b.type = 'button'; b.dataset.key = action;
      b.addEventListener('click', () => { this.say(''); this.wait(this.waiting === action ? null : action); });
      row.append(label, b);
      return row;
    }));
    for (const k of ['master', 'music', 'sfx']) {
      const el = document.getElementById('vol-' + k);
      el.addEventListener('input', () => { Sound.setVolume({ [k]: el.value / 100, muted: false }); this.refresh(); });
      el.addEventListener('change', () => { Sound.unlock(); if (k !== 'music') Sound.hit(false); this.save(); }); // 바꾼 크기를 바로 들려준다. 음악은 이미 나오고 있다
    }
    document.getElementById('muted').addEventListener('change', (e) => { Sound.setVolume({ muted: e.target.checked }); this.save(); });
    document.getElementById('quality').append(...Object.entries(Quality.MODES).map(([mode, name]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.quality = mode; b.textContent = name; b.addEventListener('click', () => { Quality.set(mode); this.save(); this.refresh(); }); return b; }));
    document.getElementById('defaults').addEventListener('click', () => {
      this.waiting = null;
      Sound.setVolume({ ...Sound.DEFAULT, muted: false }); Quality.set('auto'); Keys.restore({});
      this.save(); this.refresh(); this.say('소리와 화질과 키를 기본값으로 되돌렸습니다');
    });
    document.getElementById('resume').addEventListener('click', () => this.hide());
    document.getElementById('leave').addEventListener('click', () => { this.hide(); if (Room.live) Room.leave(); else if (['select', 'online'].includes(Game.mode)) Game.title(); else Game.select(); });
    document.getElementById('gear').addEventListener('click', () => this.show());
    this.box.addEventListener('keydown', (e) => this.capture(e));
    this.box.addEventListener('keyup', (e) => this.capture(e));
    this.box.addEventListener('cancel', (e) => { if (this.waiting) { e.preventDefault(); this.wait(null); } });
    this.box.addEventListener('close', () => { this.waiting = null; this.swallow = null; this.refresh(); Input.clear(); });
    this.box.addEventListener('pointerdown', (e) => { if (e.target === this.box) this.hide(); }); // 창 바깥을 누르면 닫는다
    this.load();
    this.refresh();
  },
};
