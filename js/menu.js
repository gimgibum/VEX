'use strict';
// 시작 화면의 버튼, 캐릭터 선택, 맵 선택과 봇전의 조건, 결과 화면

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
    if (h.act?.lead) this.mv = { ...h.act.lead(h, d), on: true };
    if (h.more && h.state === 'free' && (!h.act || h.t > h.act.chain)) { if ((this.hold = (this.hold ?? h.more.wait ?? 0.45) - dt) < 0) { this.hold = undefined; this.face(h, d); this.want = h.more.name; } return; } // 이어서 한 번 더 누르는 기술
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
    h.mp = RULES.mp; h.hp = h.max * 0.6; h.dodgeCd = h.tired = 0; for (const k in h.cd) h.cd[k] = 0;
    if (a.startsWith('atk')) { h.step = a.slice(-1) - 1; h.stepT = 1; this.want = 'attack'; } else this.want = a;
    const { parry, guards } = h.kit.actions[a]; // 받아치거나 막는 기술은 맞아야 보인다
    if (parry) FX.after(0.45, () => { if (h.act?.parry) h.hurt(0, { x: 1, y: 0 }, {}, d); });
    if (guards) for (const t of [1, 1.5]) FX.after(t, () => { h.shielded(d); });
  }
  face(h, d) { h.turnTo({ x: d.x - h.x, y: d.y - h.y }); }
}

// 여럿 가운데 하나를 고르는 줄. list: [값, 이름] 목록. off: 보기만 한다
function options(label, list, value, set, off = false) {
  const box = document.createElement('div'), name = document.createElement('span'), all = list.map(([v, text]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.disabled = off; b.setAttribute('aria-pressed', v === value);
    b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') === 'true') return; Sound.unlock(); Sound.swing(1); for (const q of all) q.setAttribute('aria-pressed', q === b); set(v); }); return b;
  });
  box.className = 'opt'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', label); name.textContent = label; box.append(name, ...all); return box;
}
const LIVES = [[1, '1개'], [3, '3개'], [5, '5개']], BOTS = [1, 2, 3, 5, 7];

const Menu = {
  STORE: 'noir.match', match: { bots: 3, level: 'normal', lives: 3 }, // 봇전의 조건. 이 브라우저에 저장한다
  pick: 'noir', cards: {}, tip: null, // tip: 설명을 보고 있는 스킬
  map: MAPS[0].id, tiles: {}, way: 'bots', wait: 0, // 고른 맵('any' 는 무작위), 무엇을 하러 가는 길인지(bots 봇전, train 훈련장, room 온라인 대전의 방)

  // 캐릭터 한 명의 얼굴과 이름이 있는 버튼
  card(kit) {
    const b = document.createElement('button'), face = document.createElement('canvas'), name = document.createElement('b'), g = face.getContext('2d'), [pose, cx, cy] = kit.face;
    b.type = 'button'; b.dataset.char = kit.id; b.className = 'char'; face.width = 44; face.height = 36; name.textContent = kit.name;
    g.imageSmoothingEnabled = false; drawFrame(g, kit, 'base', pose, 22 - cx, 18 + cy, 1); b.append(face, name); return b;
  },
  init() {
    for (const kit of Object.values(CHARS)) {
      const b = this.card(kit); document.getElementById('cards').append(b); this.cards[kit.id] = { b, kit };
      b.addEventListener('click', () => this.choose(kit.id)); b.addEventListener('dblclick', () => this.next());
    }
    for (const m of [...MAPS, { id: 'any', name: '무작위' }]) {
      const b = document.createElement('button'), name = document.createElement('b'); b.type = 'button'; b.className = 'map'; b.dataset.map = m.id; name.textContent = m.name;
      if (m.id === 'any') { const q = document.createElement('i'); q.textContent = '?'; b.append(q, name); } else { const img = new Image(208, 117); img.src = `assets/maps/${m.id}.webp`; img.alt = ''; b.append(img, name); }
      b.addEventListener('click', () => this.chart(m.id)); b.addEventListener('dblclick', () => this.fight()); document.getElementById('maps').append(b); this.tiles[m.id] = b;
    }
    for (const [id, go] of Object.entries({ 'go-fight': () => this.fight(), 'go-back': () => this.back(), 'go-map': () => this.next(), 'go-title': () => this.back(), 'change-map': () => this.maps(), home: () => Game.title(), 'mode-bots': () => this.begin('bots'), 'mode-train': () => this.begin('train') })) document.getElementById(id).addEventListener('click', go);
    document.getElementById('again').addEventListener('click', () => Game.start(World.training));
    document.getElementById('change').addEventListener('click', () => Game.select());
    this.load(); this.choose(this.pick, true);
  },
  load() {
    try { const s = JSON.parse(localStorage.getItem(this.STORE)) || {}, { match } = this; if (BOTS.includes(s.bots)) match.bots = s.bots; if (Object.hasOwn(LEVELS, s.level)) match.level = s.level; if (LIVES.some(([n]) => n === s.lives)) match.lives = s.lives; } catch { /* 저장소를 쓸 수 없으면 기본값으로 시작한다 */ }
    const set = (k) => (v) => { this.match[k] = v; try { localStorage.setItem(this.STORE, JSON.stringify(this.match)); } catch { /* 저장하지 못해도 이번에는 적용된다 */ } if (k === 'bots' && Game.mode === 'stage') this.chart(this.map, true); };
    document.getElementById('match').replaceChildren(options('봇', BOTS.map((n) => [n, n + '명']), this.match.bots, set('bots')), options('난이도', Object.entries(LEVELS).map(([k, l]) => [k, l.name]), this.match.level, set('level')), options('목숨', LIVES, this.match.lives, set('lives')));
  },
  // 시작 화면에서 고른 쪽으로 간다. 얼굴을 눌러 머물게 한 캐릭터가 있으면 그 캐릭터부터 보여 준다
  begin(way) { Sound.unlock(); Sound.just(); this.take(); this.enter(way); },
  take() { if (Title.held) this.choose(Title.list[Title.shown].id, true); },
  enter(way) { // 캐릭터 선택 화면. 온라인 대전의 방에서 기술을 보러 올 때도 쓴다
    this.way = way; const room = way === 'room'; document.querySelector('#go-map span').textContent = room ? '이 캐릭터로 하기' : '맵 고르기'; document.getElementById('go-title').textContent = room ? '방으로 돌아가기' : '처음 화면으로'; Game.select();
  },
  // 다음 화면으로, 싸우러, 앞 화면으로
  next() { if (this.way !== 'room') { this.maps(); return; } Room.me({ char: this.pick }); Room.show(); },
  fight() { if (this.way !== 'room') { Game.start(this.way === 'train'); return; } clearTimeout(this.wait); Room.set('map', this.map); Room.show(); },
  back() { if (this.way === 'room') Room.show(); else if (Game.mode === 'stage') Game.select(); else Game.title(); },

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
    const [sum, ...parts] = kit.hits[k || 'attack'], tag = (name, text) => { const el = document.createElement(name); el.textContent = text; return el; };
    document.getElementById('pick-hits').replaceChildren(tag('b', (k ? '피해 ' : '평타 ') + sum), ...parts.map((q) => tag('span', q)));
    for (const s of document.querySelectorAll('#pick-skills button')) s.setAttribute('aria-pressed', s.dataset.tip === k);
    if (Game.mode === 'select') this.stage();
  },
  stage() {
    FX.clear(); const kit = this.cards[this.pick].kit, a = Cam.toWorld(-44, 0), b = Cam.toWorld(44, 0), h = new Hero(kit, 0, new Demo(kit, this.tip), [a.x, a.y]), d = new Dummy(b.x, b.y); d.hp = d.max = 1e9;
    World.clear(); World.heroes = [h]; World.dummies = [d]; h.turnTo(Cam.toWorld(1, 0)); prepare([h]);
  },
  step(n) { const ids = Object.keys(this.cards); this.choose(ids[(ids.indexOf(this.pick) + n + ids.length) % ids.length]); },
  row(list) { const all = list.map((b) => b.offsetTop); return all.filter((y) => y === all[0]).length; }, // 한 줄에 놓인 수

  // 맵 선택 화면
  maps(way = this.way) {
    this.way = way; const room = way === 'room'; document.getElementById('go-back').textContent = room ? '방으로 돌아가기' : '캐릭터 선택으로'; Sound.unlock(); Sound.swing(1); FX.clear(); World.clear(); World.player = null; World.training = false; Game.end = null;
    document.querySelector('#go-fight span').textContent = { bots: '봇전 시작', train: '훈련 시작', room: '이 맵으로 하기' }[way]; document.getElementById('match').hidden = way !== 'bots'; Game.go('stage'); this.chart(this.map, true);
  },
  chart(id, quiet) {
    if (!quiet && id !== this.map) Sound.swing(1); this.map = id; const m = MAPS.find((q) => q.id === id), put = (at, text) => { document.getElementById(at).textContent = text; };
    for (const k in this.tiles) { this.tiles[k].classList.toggle('on', k === id); this.tiles[k].setAttribute('aria-pressed', k === id); }
    put('map-name', m ? m.name : '무작위'); const big = m && mapFor(m, this.heads); put('map-about', m ? m.about + (big !== m ? ' 여럿이 싸우므로 맵이 넓어집니다.' : '') : '여덟 맵 가운데 하나가 시작할 때마다 새로 정해집니다.'.replace('여덟', ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][MAPS.length] || MAPS.length + '개'));
    clearTimeout(this.wait); if (m && big !== Arena.map) this.wait = setTimeout(() => { if (Game.mode === 'stage' && this.map === id) { FX.clear(); Arena.load(big); } }, quiet ? 0 : 130); // 빠르게 넘기는 동안에는 불러오지 않는다
  },
  get heads() { return this.way === 'bots' ? this.match.bots + 1 : this.way === 'room' ? Room.heads : 1; }, // 몇 명이 싸울지. 많으면 맵이 넓어진다
  // 싸울 맵. 무작위면 지금 맵이 아닌 것으로 고른다
  field() { clearTimeout(this.wait); return MAPS.find((m) => m.id === this.map) || pick(MAPS.filter((m) => m.id !== Arena.map?.id)); },

  key(e) { // 메뉴 화면들의 키
    if (Game.mode === 'online' || Game.mode === 'room') return Room.key(e);
    const a = Keys.action(e.code), enter = e.code === 'Enter' || e.code === 'NumpadEnter', at = document.activeElement;
    if ((enter || e.code === 'Space') && at.matches('.go button:not(.main), .opt button')) { at.click(); return true; } // Tab 으로 고른 버튼
    if (Game.mode === 'title') {
      if (a === 'left') Title.step(-1); else if (a === 'right') Title.step(1); else if ((enter || e.code === 'Space') && at.matches('#modes button')) at.click(); else if (enter || a === 'attack' || a === 'jump') this.begin('bots'); else return false;
      return true;
    }
    if (Game.mode === 'stage') {
      const ids = Object.keys(this.tiles), n = this.row(Object.values(this.tiles)), go = { left: -1, right: 1, up: -n, down: n }[a];
      if (go) { if (Math.abs(go) < ids.length) this.chart(ids[(ids.indexOf(this.map) + go + ids.length) % ids.length]); }
      else if (enter || a === 'attack' || a === 'jump') this.fight(); else if (e.code === 'Backspace') this.back(); else return false;
      return true;
    }
    if (Game.mode === 'select') {
      if (['Enter', 'NumpadEnter', 'Space'].includes(e.code) && at.matches('#pick-skills button')) { at.click(); return true; } // Tab 으로 고른 스킬
      if (a === 'left') this.step(-1); else if (a === 'right') this.step(1);
      else if (a === 'up' || a === 'down') { const n = this.row(Object.values(this.cards).map((c) => c.b)); if (n < Object.keys(this.cards).length) this.step(a === 'up' ? -n : n); }
      else if (enter || a === 'attack' || a === 'jump') this.next(); else if (e.code === 'Backspace') this.back(); else return false;
      return true;
    }
    if (Room.live) { if (enter) Room.show(); return enter; }
    if (enter || a === 'reset') { Game.start(World.training); return true; }
    return false;
  },

  result(win, place, kos, list = []) { // list: 온라인 대전의 순위대로 늘어놓은 캐릭터
    for (const id of ['again', 'change-map', 'change', 'home']) document.getElementById(id).hidden = !!list.length; document.getElementById('to-room').hidden = !list.length;
    document.getElementById('ranks').replaceChildren(...list.map((h) => {
      const li = document.createElement('li'), put = (tag, text) => { const e = document.createElement(tag); e.textContent = text; li.append(e); }; li.style.setProperty('--c', SLOTS[h.slot]); li.classList.toggle('mine', h.mine);
      put('i', h.place); put('b', h.who); put('span', h.kit.name); put('small', `쓰러뜨림 ${h.kos}`); return li;
    }));
    document.getElementById('result-title').textContent = win ? '승리' : place + '위';
    document.getElementById('result-text').textContent = (win ? `마지막까지 ${Arena.map.name}에 남았습니다.` : '목숨을 모두 잃었습니다.') + (kos ? ` 쓰러뜨린 횟수 ${kos}번` : '');
    document.body.classList.toggle('won', win);
  },
};
