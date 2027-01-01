'use strict';
// 캐릭터 선택 화면과 결과 화면

// 고른 캐릭터가 허수아비를 상대로 공격과 스킬을 차례로 보여 준다. only: 누른 스킬 하나만 되풀이한다(kit.demo 에 적힌 준비 동작이 있으면 함께)
class Demo {
  constructor(kit, only) { Object.assign(this, { mv: { x: 0, y: 0, on: false }, run: false, only, list: only ? kit.demo?.[only] || [only] : [...kit.show, 'skill1', 'skill2', 'skill3', 'ult'].filter((a, i, l) => l.indexOf(a) === i && kit.actions[a]), n: 0, wait: only ? 0.3 : 0.9, want: null, walk: 0 }); }
  get facing() { return this.mv.on ? this.mv : null; }
  aim() { return null; }
  held() { return false; }
  take(a) { if (this.want !== a) return false; this.want = null; return true; }
  update(dt, h) {
    this.mv = { x: 0, y: 0, on: false }; const d = World.dummies[0];
    if (h.act?.steer) { const s = Math.sin(World.time * 2.6); this.mv = { ...Cam.toWorld(s, 0), on: true }; return; } // 움직이며 쓰는 기술
    if (h.more && h.state === 'free' && (!h.act || h.t > h.act.chain)) { if ((this.hold = (this.hold ?? 0.45) - dt) < 0) { this.hold = undefined; this.face(h, d); this.want = h.more.name; } return; } // 이어서 한 번 더 누르는 기술
    if (h.act || h.state !== 'free' || (this.wait -= dt) > 0) return;
    const a = this.list[this.n % this.list.length], first = a !== this.list[(this.n + this.list.length - 1) % this.list.length] && !(/^atk[234]$/.test(a)); this.walk += dt;
    if (this.only && !this.n === false && a === this.list[0] && World.shots.length + World.zones.length && this.walk < 6) return; // 하나만 보일 때는 남은 것이 사라진 뒤에 다시 쓴다
    if (first && this.walk < 8) { // 기술에 알맞은 거리까지 걸어간다
      if (d.state !== 'free' || d.z > 0 || Math.hypot(d.x - d.home[0], d.y - d.home[1]) > 10) return;
      const r = h.kit.reach[a.startsWith('atk') ? 'attack' : a], gap = h.kit.gap?.[a] ?? (!r ? 70 : r.at ? r.at : r.r ? Math.min(62, r.r * 0.7) : clamp(r.x1 * 0.6, 40, 96)), side = Cam.toView({ x: h.x - d.x, y: h.y - d.y }).x < 0 ? -1 : 1, at = Cam.toWorld(side * gap, 0), dx = d.x + at.x - h.x, dy = d.y + at.y - h.y, far = Math.hypot(dx, dy);
      if (far > 9) { this.mv = { x: dx / far, y: dy / far, on: true }; return; }
    }
    this.n++; this.walk = 0; this.wait = this.only && this.n % this.list.length === 0 ? 1.2 : a.startsWith('atk') && a !== 'atk4' ? 0 : 0.7;
    if (!a.startsWith('atk') || a === 'atk1') this.face(h, d);
    h.mp = RULES.mp; h.hp = RULES.hp * 0.6; h.dodgeCd = h.tired = 0; for (const k in h.cd) h.cd[k] = 0;
    if (a.startsWith('atk')) { h.step = a.slice(-1) - 1; h.stepT = 1; this.want = 'attack'; } else this.want = a;
    if (h.kit.actions[a].parry) FX.after(0.45, () => { if (h.act?.parry) h.hurt(0, { x: 1, y: 0 }, {}, d); }); // 받아치는 기술은 맞아야 보인다
  }
  face(h, d) { h.turnTo({ x: d.x - h.x, y: d.y - h.y }); }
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
    FX.clear(); const kit = this.cards[this.pick].kit, a = Cam.toWorld(-44, 0), b = Cam.toWorld(44, 0), h = new Hero(kit, 0, new Demo(kit, this.tip), [a.x, a.y]), d = new Dummy(b.x, b.y); d.hp = d.max = 1e9;
    World.clear(); World.heroes = [h]; World.dummies = [d]; h.turnTo(Cam.toWorld(1, 0)); prepare([h]);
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
