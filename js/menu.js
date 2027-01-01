'use strict';
// 캐릭터 선택 화면과 결과 화면

// 고른 캐릭터가 투기장 한가운데에서 공격과 스킬을 차례로 보여 준다. only: 누른 스킬 하나만 되풀이한다
class Demo {
  constructor(list, only) { Object.assign(this, { mv: { x: 0, y: 0, on: false }, run: false, only, list: only ? [only] : [...list, 'skill3', 'ult'].filter((a, i, l) => l.indexOf(a) === i), n: 0, wait: only ? 0.3 : 0.9, want: null }); }
  get facing() { return null; }
  aim() { return null; }
  held() { return false; }
  take(a) { if (this.want !== a) return false; this.want = null; return true; }
  update(dt, h) {
    if (h.act || h.state !== 'free' || (this.only && World.shots.length + World.zones.length) || (this.wait -= dt) > 0) return; // 하나만 보일 때는 남은 것이 사라진 뒤에 다시 쓴다
    const a = this.list[this.n++ % this.list.length], side = Cam.toView(h).x; this.wait = this.only ? 1.2 : a.startsWith('atk') && a !== 'atk4' ? 0 : 0.7;
    if (!h.kit.actions[a]) return;
    if (!a.startsWith('atk') || a === 'atk1') h.turnTo(Cam.toWorld((side > 24 ? -1 : side < -24 ? 1 : h.dir) * (h.kit.actions[a].back && Math.abs(side) > 24 ? -1 : 1), 0)); // 가운데로 돌아오는 쪽을 본다. back: 쓰면 뒤로 물러나는 기술
    h.mp = RULES.mp; for (const k in h.cd) h.cd[k] = 0;
    if (a.startsWith('atk')) { h.step = a.slice(-1) - 1; h.stepT = 1; this.want = 'attack'; } else this.want = a;
  }
}

const Menu = {
  pick: 'noir', cards: {}, tip: null, // tip: 설명을 보고 있는 스킬

  init() {
    const box = document.getElementById('cards');
    for (const kit of Object.values(CHARS)) {
      const b = document.createElement('button'), face = document.createElement('canvas'), name = document.createElement('b'), g = face.getContext('2d'), [pose, cx, cy] = kit.face;
      b.type = 'button'; b.dataset.char = kit.id; b.className = 'char'; face.width = 44; face.height = 36; name.textContent = kit.name;
      g.imageSmoothingEnabled = false; drawFrame(g, kit, 'base', pose, 22 - cx, 18 + cy, 1);
      b.append(face, name); box.append(b);
      b.addEventListener('click', () => this.choose(kit.id));
      b.addEventListener('dblclick', () => Game.start(false));
      this.cards[kit.id] = { b, kit };
    }
    document.getElementById('go-brawl').addEventListener('click', () => Game.start(false));
    document.getElementById('go-train').addEventListener('click', () => Game.start(true));
    document.getElementById('again').addEventListener('click', () => Game.start(World.training));
    document.getElementById('change').addEventListener('click', () => Game.select());
    this.choose(this.pick, true);
  },

  choose(id, quiet) {
    if (!quiet) { Sound.unlock(); if (id !== this.pick) Sound.swing(1); }
    this.pick = id; this.tip = null;
    for (const k in this.cards) { this.cards[k].b.classList.toggle('on', k === id); this.cards[k].b.setAttribute('aria-pressed', k === id); }
    const { kit } = this.cards[id];
    document.getElementById('pick-skills').replaceChildren(...SKILL_KEYS.filter((k) => kit.names[k]).map((k) => {
      const li = document.createElement('li'), s = document.createElement('button'); s.type = 'button'; s.dataset.tip = k; s.append(Hud.icon(kit, k), kit.names[k]); li.append(s);
      s.addEventListener('click', (e) => { if (e.detail) s.blur(); this.explain(this.tip === k ? null : k); }); // 마우스로 누른 뒤의 Enter 는 난투 시작이어야 한다
      return li;
    }));
    this.explain(null);
  },
  // 스킬 하나의 설명을 보여 준다. 같은 스킬을 다시 누르면 캐릭터 설명으로 돌아간다
  explain(k) {
    const { kit } = this.cards[this.pick], put = (at, text) => { document.getElementById(at).textContent = text; }, cost = kit.skills[k]; this.tip = k;
    put('pick-name', k ? kit.names[k] : kit.name); put('pick-about', k ? kit.tips?.[k] || '' : kit.about);
    put('pick-job', k ? `${Keys.name(k)} · 마나 ${cost.mp} · 재사용 ${cost.cd}초` : kit.job);
    for (const s of document.querySelectorAll('#pick-skills button')) s.setAttribute('aria-pressed', s.dataset.tip === k);
    if (Game.mode === 'select') this.stage();
  },
  stage() {
    FX.clear(); const kit = this.cards[this.pick].kit, h = new Hero(kit, 0, new Demo(kit.show, this.tip), [0, 0]);
    Object.assign(World, { heroes: [h], shots: [], zones: [] }); h.turnTo(Cam.toWorld(1, 0)); prepare([h]);
  },
  step(n) { const ids = Object.keys(this.cards); this.choose(ids[(ids.indexOf(this.pick) + n + ids.length) % ids.length]); },
  row() { const all = Object.values(this.cards).map((c) => c.b.offsetTop); return all.filter((y) => y === all[0]).length; }, // 한 줄에 놓인 수

  key(e) { // 선택 화면과 결과 화면의 키
    const a = Keys.action(e.code);
    if (Game.mode === 'select') {
      const at = document.activeElement;
      if (['Enter', 'NumpadEnter', 'Space'].includes(e.code) && at.matches('#pick-skills button')) { at.click(); return true; } // Tab 으로 고른 스킬
      if (a === 'left') this.step(-1); else if (a === 'right') this.step(1);
      else if (a === 'up' || a === 'down') { if (this.row() < 8) this.step(a === 'up' ? -this.row() : this.row()); }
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
