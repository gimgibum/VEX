'use strict';
// 캐릭터 선택 화면과 결과 화면

const Menu = {
  pick: 'noir', cards: {}, t: 0, show: 0,

  init() {
    const box = document.getElementById('cards');
    for (const kit of Object.values(CHARS)) {
      const b = document.createElement('button'), view = document.createElement('canvas'), name = document.createElement('strong'), job = document.createElement('small'), about = document.createElement('p'), list = document.createElement('ul');
      b.type = 'button'; b.dataset.char = kit.id; b.className = 'char'; view.width = 132; view.height = 92;
      name.textContent = kit.name; job.textContent = kit.job; about.textContent = kit.about;
      for (const k of SKILL_KEYS) { const li = document.createElement('li'); li.append(Hud.icon(kit, k), kit.names[k]); list.append(li); }
      b.append(view, name, job, about, list); box.append(b);
      b.addEventListener('click', () => this.choose(kit.id));
      b.addEventListener('dblclick', () => Game.start(false));
      this.cards[kit.id] = { b, kit, g: view.getContext('2d') };
    }
    document.getElementById('go-brawl').addEventListener('click', () => Game.start(false));
    document.getElementById('go-train').addEventListener('click', () => Game.start(true));
    document.getElementById('again').addEventListener('click', () => Game.start(World.training));
    document.getElementById('change').addEventListener('click', () => Game.select());
    this.choose(this.pick, true);
  },

  choose(id, quiet) {
    if (!quiet) { Sound.unlock(); if (id !== this.pick) Sound.swing(1); }
    this.pick = id; this.t = 0;
    for (const k in this.cards) { this.cards[k].b.classList.toggle('on', k === id); this.cards[k].b.setAttribute('aria-pressed', k === id); }
  },
  step(n) { const ids = Object.keys(this.cards); this.choose(ids[(ids.indexOf(this.pick) + n + ids.length) % ids.length]); },

  // 고른 캐릭터는 기본 공격과 스킬을 차례로 보여 준다
  SHOW: [['idle', 1.1], ['atk1'], ['atk2'], ['atk3'], ['atk4'], ['idle', 0.8], ['skill1'], ['idle', 0.8], ['skill2'], ['idle', 0.9]],
  tick(dt) {
    this.t += dt;
    for (const { kit, g, b } of Object.values(this.cards)) {
      const on = kit.id === this.pick, h = { face: DIRS[on ? 0 : 1], turn: 1, t: 0 };
      let left = on ? this.t % this.SHOW.reduce((s, [n, d]) => s + (d || kit.actions[n].chain + 0.04), 0) : 0, pose = kit.pose('idle', h, World.time);
      if (on) for (const [n, d] of this.SHOW) {
        const len = d || kit.actions[n].chain + 0.04;
        if (left < len) { if (!d) { h.t = left; pose = kit.frame(kit.actions[n], h); } break; }
        left -= len;
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 132, 92); g.imageSmoothingEnabled = false;
      g.fillStyle = '#0b081299'; g.beginPath(); g.ellipse(62, 82, 20, 6, 0, 0, TAU); g.fill();
      const [sx, sy, sw, sh, ax, ay] = kit.sprites[pose]; g.translate(62, 82); if (h.turn < 0) g.scale(-1, 1);
      g.drawImage(kit.tone('base'), sx, sy, sw, sh, -ax, -ay, sw, sh);
      b.classList.toggle('live', on);
    }
  },

  key(e) { // 선택 화면과 결과 화면의 키
    const a = Keys.action(e.code);
    if (Game.mode === 'select') {
      if (a === 'left') this.step(-1); else if (a === 'right') this.step(1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || a === 'attack' || a === 'jump') Game.start(false);
      else if (a === 'spar') Game.start(true); else return false;
      return true;
    }
    if (e.code === 'Enter' || e.code === 'NumpadEnter' || a === 'reset') { Game.start(World.training); return true; }
    return false;
  },

  result(win, place, kos) {
    document.getElementById('result-title').textContent = win ? '승리' : place + '위';
    document.getElementById('result-text').textContent = (win ? '마지막까지 투기장에 남았습니다.' : '목숨을 모두 잃었습니다.') + (kos ? ` 쓰러뜨린 횟수 ${kos}번` : '');
    document.body.classList.toggle('won', win);
  },
};
