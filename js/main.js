'use strict';
// 화면 크기, 게임 흐름, 그리기 순서

const Game = {
  mode: 'title', intro: 1, acc: 0, last: 0, later: 0, endT: 0, end: null, spot: { x: 0, y: 0 },

  go(mode) {
    this.mode = mode;
    for (const m of ['title', 'select', 'stage', 'online', 'room', 'play', 'result']) document.body.classList.toggle(m, m === mode);
    document.body.classList.toggle('training', World.training);
    Input.buffer.clear(); Cutin.stop(); Title.stop(); Music.scene(mode);
  },
  // 시작 화면
  title() { FX.clear(); World.clear(); World.player = null; World.training = false; this.end = null; if (Arena.map !== Title.maps[0]) Arena.load(Title.maps[0]); this.go('title'); Title.again(); },
  select() { FX.clear(); World.clear(); World.player = null; World.training = false; this.end = null; if (Arena.map !== MAPS[0]) Arena.load(MAPS[0]); this.mx = this.my = undefined; Cam.yaw = 0.5; Cam.refresh(); this.go('select'); Menu.stage(); }, // 캐릭터 시범은 늘 첫 맵에서 보여 준다

  start(training) {
    const { match } = Menu, map = mapFor(Menu.field(), training ? 1 : match.bots + 1), kits = Object.values(CHARS), mine = CHARS[Menu.pick], rest = shuffled(kits.filter((k) => k !== mine)); // 봇의 캐릭터는 판마다 섞는다
    Sound.unlock(); Sound.just(); FX.clear(); if (map !== Arena.map) Arena.load(map);
    World.clear(); Object.assign(World, { training, level: LEVELS[training ? 'normal' : match.level], lives: training ? RULES.lives : match.lives, combo: 0, comboDmg: 0, best: 0, total: 0 }); World.log.length = 0;
    Cam.yaw = Cam.yawTo = 0; Cam.refresh();
    const [mx, my] = map.center || [0, 0], at = (x, y) => Arena.place([mx + x, my + y]); Arena.reset();
    World.player = new Hero(mine, 0, new Human(), training ? at(-70, 20) : map.spawns[0]); World.heroes.push(World.player);
    if (training) World.dummies = [[40, 20], [96, -58], [120, 40, true], [20, -110], [-20, 120]].map(([x, y, armor]) => new Dummy(...at(x, y), armor));
    else for (let i = 1; i <= match.bots; i++) World.heroes.push(new Hero(rest[(i - 1) % rest.length], i, new Bot(), match.bots > 1 ? map.spawns[i] : this.across(map.spawns)));
    if (!training) this.arrive();
    this.intro = training ? 1 : 0; this.end = null; this.ready(World.player);
    if (training) toast('훈련장입니다. ' + (document.body.classList.contains('touch') ? '대련 버튼으로' : Keys.show('spar') + ' 키로') + ' 대련 상대를 부를 수 있습니다');
  },
  // 한 명씩 차례로 내려선다. 궁극기는 조금 지나야 쓸 수 있다
  arrive() { for (const h of World.heroes) { h.cd.ult = RULES.lock; h.to('drop'); h.st = -0.35 - h.slot * 0.18; FX.after(0.35 + h.slot * 0.18, () => { FX.play('drop', h.x, h.y + 1); FX.light(h.x, h.y, 160, SLOTS[h.slot], 0.5, 0.5); }); } },
  // 내 캐릭터 p 로 싸움 화면을 연다
  ready(p) {
    Sound.quiet = false; this.cx = this.cy = this.cz = undefined; this.spot = { x: p.x, y: p.y }; this.watch = null;
    prepare(World.heroes); Hud.init(p.kit); this.go('play'); Cutin.ready(p.kit); if (!World.training) toast(Arena.map.name);
  },
  across: ([a, ...rest]) => rest.slice(0, 3).sort((p, q) => Math.hypot(q[0] - a[0], q[1] - a[1]) - Math.hypot(p[0] - a[0], p[1] - a[1]))[0], // 둘이 싸울 때는 가장 먼 자리에서 마주 본다
  // 카메라가 따라가는 캐릭터. 온라인에서 탈락하면 남은 사람을 지켜본다
  get seen() { const p = World.player; if (!World.online || p.state !== 'out') return p; if (!this.watch || this.watch.state === 'out') this.follow(1); return this.watch || p; },
  follow(n) { const l = World.heroes.filter((h) => h.state !== 'out'); this.watch = l[(l.indexOf(this.watch) + n + l.length) % l.length] || null; },
  // 목숨을 모두 잃었을 때
  fighterOut(h) {
    const left = World.heroes.filter((o) => o.state !== 'out'), over = left.length === 1 || (World.online && !left.some((o) => o.human)); // 온라인에서는 사람이 모두 탈락할 때까지 이어진다
    h.place = left.length + 1; if (over && left.length > 1) left.sort((a, b) => b.lives - a.lives || b.hp - a.hp || a.slot - b.slot).forEach((o, i) => { o.place = i + 1; });
    if (left.length === 1) { const w = left[0]; w.place = 1; w.stopAct(); w.tell = null; w.vx = w.vy = 0; Arena.keepIn(w, 20); if (w.state === 'fall' || w.state === 'gone') { w.z = 0; w.base = Arena.floor(w.x, w.y); } w.to('win'); } // 떨어지던 중이어도 마지막까지 남았으면 이긴다
    if (!this.end && (over || (h.human && !World.online))) this.end = { t: 1.3, win: !h.human && left[0]?.human, place: World.player.place || left.length };
  },
};

// 도트가 뭉개지지 않도록 항상 정수배로 키우고, 남는 만큼 더 넓게 보여 준다. 캔버스는 화면과 같은 해상도라 움직임이 부드럽다.
function resize() {
  const dpr = devicePixelRatio || 1, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  const scale = (View.scale = Math.max(1, Math.floor(Math.min(H / 290, W / 440) + 0.15)));
  View.w = W / scale; View.h = H / scale; View.unit = scale / dpr; // 게임 도트 하나의 화면 크기
  const c = View.canvas;
  c.width = W; c.height = H;
  [View.low, View.lowG] = makeCanvas(Math.ceil(View.w), Math.ceil(View.h)); // 그림자와 예고 범위는 도트 크기로 그려서 키운다
  document.body.style.setProperty('--u', Math.max(1, Math.round(scale / 2)) / dpr + 'px'); // 기술 칸은 게임 도트의 절반 크기로 그린다
  if (GL.gl) GL.resize(W, H);
  const vw = Math.ceil(View.w), vh = Math.ceil(View.h);
  View.vignette = bake(vw, vh, (x, y) => {
    const d = Math.hypot((x / vw - 0.5) * 1.7, (y / vh - 0.5) * 1.5);
    return (d - 0.78) * 1.3 > bayer(x, y) ? '#0a0612' : null; // 밝은 맵에서는 옅게 그린다
  });
}

let toastTimer = 0;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2000);
}

function toggleSpar() {
  const p = World.player, on = World.heroes.length > 1;
  if (on) World.heroes = [p];
  else { const kits = Object.values(CHARS), h = new Hero(pick(kits.filter((k) => k !== p.kit)), 1, new Bot(), Arena.map.center || [0, 0]); World.heroes.push(h); prepare(World.heroes); h.revive(); }
  toast(on ? '대련 종료' : '대련 시작. 붉은 범위가 다 차는 순간 회피하세요');
}

// 싸움에 영향을 주지 않는 키
function hotkeys() {
  if (Input.take('mute')) { Sound.setVolume({ muted: !Sound.muted }); Settings.save(); toast(Sound.muted ? '소리 끔' : '소리 켬'); }
  if (Input.take('full')) toggleFullscreen().catch(() => toast('이 화면에서는 전체 화면을 쓸 수 없습니다'));
  if (Game.mode !== 'play') return;
  if (Input.take('help')) document.body.classList.toggle('nohelp');
  if (Input.take('camL')) Cam.yawTo -= TAU / 8;
  if (Input.take('camR')) Cam.yawTo += TAU / 8;
}

function update(dt) {
  World.time += dt; Input.clock += dt;
  const play = Game.mode === 'play'; hotkeys();
  if (['title', 'select', 'stage', 'online', 'room'].includes(Game.mode)) {
    Sound.quiet = Game.mode !== 'title'; if (Sound.quiet) World.update(dt); // 선택 화면의 시범은 소리 없이 보여 준다
    FX.update(dt); Sound.quiet = false; return;
  }

  if (play) {
    Game.intro = Math.min(1, Game.intro + dt / 1.9);
    if (Input.take('reset')) { Game.start(World.training); return; }
    if (Input.take('spar')) { if (World.training) toggleSpar(); else toast('대련 상대는 훈련장에서 부를 수 있습니다'); }
  }
  if (Cutin.on) { Cutin.update(dt); return; } // 궁극기 컷인이 떠 있는 동안은 멈춘다
  FX.shake = Math.max(0, FX.shake - dt * 22);
  if (World.stop > 0) { World.stop -= dt; return; }
  World.update(dt);
  FX.update(dt);
  if (play && Game.end && (Game.end.t -= dt) <= 0) { const { win, place } = Game.end; Menu.result(win, place, World.player.kos); Music.finish(win); Game.go('result'); }
}

function camera(dt) {
  Cam.roll = 0;
  if (['title', 'stage', 'online', 'room'].includes(Game.mode)) { // 맵을 천천히 돌며 비춘다
    const pick = Game.mode !== 'title', side = pick && View.w > View.h * 1.5 && innerHeight < 560, yaw = World.time * 0.07 + 0.3, off = side ? 0.3 : !pick && View.w > View.h ? 0.16 : 0, x = Math.cos(yaw) * View.w * off, y = Math.sin(yaw) * View.w * off; // 메뉴나 캐릭터가 없는 쪽에 맵이 오게 한다
    Object.assign(Cam, { yaw, pitch: pick ? 0.55 : 0.5, zoom: (Math.max(pick ? 0.6 : 0.74, Math.min(1, View.w / 900)) * (pick ? 0.92 : 1)) / (Arena.map.size || 1), x, y, z: 36, lift: View.h * (!pick ? 0.06 : side ? 0 : View.h > View.w ? -0.2 : -0.19) });
    Cam.refresh(); return;
  }
  if (Game.mode === 'select') { // 시범을 보이는 캐릭터를 메뉴에 가리지 않는 자리에 비춘다
    const h = World.heroes[0], side = View.w > View.h * 1.5 && innerHeight < 560, at = side ? Cam.toWorld(View.w * 0.25, 0) : { x: 0, y: 0 }, q = 1 - Math.exp(-dt * 4);
    const [cx, cy] = Arena.map.center || [0, 0]; Game.mx = lerp(Game.mx ?? cx, lerp(cx, h.x, 0.6), q); Game.my = lerp(Game.my ?? cy, lerp(cy, h.y, 0.6), q);
    Object.assign(Cam, { pitch: 0.5, zoom: 1, x: Game.mx + at.x, y: Game.my + at.y, z: 24, lift: View.h * (side ? 0.08 : View.h > View.w ? -0.25 : -0.2) });
    Cam.refresh(); return;
  }
  const p = Game.seen, k = 1 - Math.exp(-dt * 5), s = FX.shake, tall = View.h > View.w;
  if (!p.dead) Game.spot = p.eye && p.name === 'ult' ? { x: p.eye.x, y: p.eye.y } : { x: p.x + p.look.x * 18, y: p.y + p.look.y * 18 }; // eye: 캐릭터가 이리저리 튀어 다니는 동안 화면이 볼 자리
  const [nx, ny] = (Arena.map.near || [0.6, 0.6]).map((v) => (tall ? Math.max(v, 0.9) : v)), [ox, oy] = Arena.map.center || [0, 0]; // 가운데 쪽으로 조금 당겨서 벼랑 둘레가 함께 보이게 한다
  if (Math.abs(Cam.yaw - Cam.yawTo) > 1e-4) { Cam.yaw = lerp(Cam.yaw, Cam.yawTo, 1 - Math.exp(-dt * 7)); Cam.refresh(); for (const h of World.heroes) if (h.state !== 'win') h.aspect(); } // 화면을 돌리면 서 있는 캐릭터도 함께 돌아 보인다
  const shakeW = s ? Cam.toWorld(rand(-s, s), rand(-s, s)) : { x: 0, y: 0 };
  Game.cx = lerp(Game.cx ?? ox, lerp(ox, Game.spot.x, nx), k); Game.cy = lerp(Game.cy ?? oy, lerp(oy, Game.spot.y, ny), k); Game.cz = lerp(Game.cz ?? 0, p.dead ? 0 : (p.base || 0) * 0.7, k);
  const tip = Arena.map.tilt ? Cam.toView(Arena.map.tilt(World.time, Arena.run)) : null; Cam.roll = tip ? tip.x : 0; // 기우는 맵: 낮아지는 쪽과 기운 정도
  Object.assign(Cam, { pitch: 0.66 + (tip ? tip.y : 0), zoom: 1, lift: 0, x: Game.cx + shakeW.x, y: Game.cy + shakeW.y, z: 14 + Game.cz });
  Cam.refresh();
}

// 봇이 때릴 자리. 다 차면 공격이 나온다
function drawTell(g, h) {
  if (!h.tell.reach) return; // 범위가 없는 기술
  const { reach: r, t, dur } = h.tell, k = clamp(t / dur, 0, 1), v = h.look, o = h.ahead(r.at || 0), at = (a, b) => Cam.project(h.x + v.x * a - v.y * b, h.y + v.y * a + v.x * b);
  const shape = (q) => {
    const pts = [];
    if (r.r) for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; pts.push(Cam.project(o.x + Math.cos(a) * r.r * q, o.y + Math.sin(a) * r.r * q)); }
    else if (r.fan) { pts.push(at(0, 0)); for (let i = -6; i <= 6; i++) { const u = tilted(v, (i / 6) * r.fan); pts.push(Cam.project(h.x + u.x * r.x1 * q, h.y + u.y * r.x1 * q)); } }
    else { const x1 = lerp(r.x0, r.x1, q), c = Math.min(r.w, (x1 - r.x0) / 2); pts.push(at(r.x0, -r.w), at(x1 - c * 0.6, -r.w), at(x1, -r.w * 0.4), at(x1, r.w * 0.4), at(x1 - c * 0.6, r.w), at(r.x0, r.w)); }
    g.beginPath(); for (const p of pts) g.lineTo(p.x, p.y); g.closePath();
  };
  g.globalAlpha = h.ctl.target?.mine ? 1 : 0.4; // 나를 노리는 공격은 또렷하게, 봇끼리의 공격은 옅게
  g.fillStyle = '#dc2a5030'; shape(1); g.fill(); g.fillStyle = '#dc2a5098'; shape(k); g.fill();
  g.strokeStyle = '#ff5a70'; g.lineWidth = 1.2; shape(1); g.stroke(); g.globalAlpha = 1;
}

function shadow(g, o) {
  if (o.z < 0 || Arena.edge(o.x, o.y) < 0) return;
  g.globalAlpha = o.cover?.some((c) => c[0] < 1) ? 0.25 : 1; // 벽 뒤에 있을 때는 옅게
  const p = Cam.project(o.x, o.y), r = 13 - Math.min(6, o.z / 14);
  g.fillStyle = '#0a061288'; g.beginPath(); g.ellipse(p.x, p.y, r, r * 0.5, 0, 0, TAU); g.fill();
  if (o.kit && !o.mine && (o.slot || World.player)) { g.strokeStyle = SLOTS[o.slot] + 'b0'; g.lineWidth = 1; g.stroke(); }
  g.globalAlpha = 1;
}

// 쌓인 표시: 칼금은 비스듬한 붉은 선, 냉기는 얼음 조각
function drawTags(g, f) {
  if (f.dead || f.state === 'drop') return;
  const { cut, cold } = f.tags, over = f.kit?.over, p = cut || cold || over ? Cam.project(f.x, f.y, f.z) : null; if (!p) return;
  const x = Math.round(p.x), y = Math.round(p.y) - (f.kit ? 62 : 72); if (over) f.kit.over(g, f, x, y);
  if (cut) for (let i = 0; i < cut.n; i++) { const q = x - (cut.n - 1) * 3 + i * 6; dotLine(g, q - 3, y + 4, q + 4, y - 3, COLOR.ink, 4); dotLine(g, q - 2, y + 3, q + 3, y - 2, '#ff3c3c', 2); dotLine(g, q - 1, y + 2, q + 2, y - 1, '#ffffff', 1); }
  if (cold) for (let i = 0; i < cold.n; i++) { const q = x - (cold.n - 1) * 4 + i * 8, v = y - (cut ? 10 : 0); for (const [c, r] of [[COLOR.ink, 4], ['#88d0ff', 3], ['#ffffff', 1]]) { g.fillStyle = c; for (let j = -r; j <= r; j++) { const w = r - Math.abs(j); g.fillRect(q - w, v + j, w * 2 + 1, 1); } } }
}

// 떠다니는 것. 맵의 air 가 고른다: ember 아래에서 올라오는 불티(적지 않으면 이것), snow 내리는 눈, wind 옆으로 날리는 먼지, glint 천천히 떠다니는 빛
const motes = Array.from({ length: 64 }, () => { const a = rand(TAU), r = rand(60, 340); return { x: Math.cos(a) * r, y: Math.sin(a) * r, h: rand(440), v: rand(14, 40), s: rand(TAU), hot: rand() < 0.6 }; });
function drawAir(g, t) {
  const { kind = 'ember', colors = ['#ff9a4a', '#dc2a50', '#6a4468'] } = Arena.map.air || {}, wrap = (v, n) => ((v % n) + n) % n, mx = Cam.x, my = Cam.y, wide = Arena.map.size || 1;
  for (const m of motes) {
    let x = m.x * wide, y = m.y * wide, z;
    if (kind === 'ember') {
      z = ((m.h + t * m.v) % 440) - 260; x += Math.sin(t * 0.6 + m.s) * 14; y += Math.cos(t * 0.5 + m.s) * 14;
      if ((z < 0 && (Arena.edge(x, y) > -6 || Cam.toView({ x, y }).y < 0)) || Math.sin(t * 3 + m.s) < -0.5) continue;
    } else { // 카메라 둘레에서 되풀이된다
      const [u, v, w] = kind === 'snow' ? [14, 8, -46] : kind === 'wind' ? [-430, 0, -6] : [6, 4, 5], k = kind === 'wind' ? 0.7 + m.v / 60 : m.v / 30;
      x = mx + wrap(m.x * 2 + t * u * k + Math.sin(t * 0.8 + m.s) * 9 - mx, 760) - 380; y = my + wrap(m.y * 2 + t * v * k - my, 620) - 340; z = wrap(m.h + t * w * k, 190) + 2;
      if (kind === 'glint' && Math.sin(t * 2 + m.s) < 0) continue;
    }
    const p = Cam.raw(x, y, z); g.fillStyle = kind === 'ember' ? (z > 60 ? colors[2] : m.hot ? colors[0] : colors[1]) : m.hot ? colors[0] : colors[1];
    if (kind === 'wind') g.fillRect(snap(p.x), snap(p.y), 7 + ((m.v / 4) | 0), 1); else g.fillRect(snap(p.x), snap(p.y), kind === 'snow' && m.hot ? 2 : 1, kind === 'snow' && m.hot ? 2 : 1);
  }
}

function render() {
  const { g, w, h } = View, t = World.time, menu = ['title', 'stage', 'online', 'room'].includes(Game.mode), heroes = menu ? [] : World.heroes;
  g.setTransform(View.scale, 0, 0, View.scale, 0, 0); g.imageSmoothingEnabled = false;
  if (Cutin.on?.full && Game.mode === 'play') { Cutin.draw(); return; } // 컷인 뒤의 흐린 그림이 화면을 다 덮은 동안에는 가려진 싸움을 그리지 않는다
  g.clearRect(0, 0, w, h);
  Arena.draw(g, t, FX.dark);

  // 벼랑 너머로 떨어진 캐릭터는 바닥판에 가린다
  const behind = [], all = [...heroes, ...World.dummies];
  for (const o of heroes) { if (o.state !== 'fall') continue; const hide = Arena.cliffs(o); if (!hide.length) continue; behind.push(o); Arena.masked(g, Cam.raw(o.x, o.y, o.z), [...hide, ...Arena.covers(o.x, o.y)], (c) => o.draw(c)); }
  for (const o of all) o.cover = o.dead || (o.z || 0) + (o.base || 0) > 90 ? [] : Arena.covers(o.x, o.y).map((c) => (o.mine && c[0] < 1 ? [c[0] * 0.6, c[1]] : c)); // 내 캐릭터는 가려져도 더 잘 보이게 한다

  const low = View.lowG;
  low.clearRect(0, 0, View.low.width, View.low.height); low.save(); Arena.clipFloor(low);
  for (const o of heroes) if (o.tell) drawTell(low, o);
  for (const o of heroes) if (o.exposed || ['down', 'getup', 'win'].includes(o.state) || (o.state === 'drop' && o.st > 0.25)) shadow(low, o);
  for (const o of World.dummies) if (!o.dead) shadow(low, o);
  low.restore(); g.drawImage(View.low, 0, 0);
  if ([...FX.brushes, ...FX.sprites].some((o) => o.layer === 'ground')) Arena.onFloor(g, (c) => { FX.drawBrushes(c, 'ground'); FX.drawSprites(c, 'ground'); });
  FX.drawGhosts(g);
  FX.drawSprites(g, 'under');
  FX.drawBrushes(g, 'under');

  const items = [], add = (x, y, draw, back = 0, mask = [], size) => { const at = Cam.project(x, y); items.push({ d: at.d + back, at, draw, mask, size }); };
  for (const o of all) if (!behind.includes(o)) add(o.x, o.y, (c) => o.draw(c), 0, o.cover);
  if (!menu) for (const s of World.shots) add(s.x, s.y, (c) => s.draw(c), 0, Arena.covers(s.x, s.y));
  for (const s of FX.sprites) if (s.layer instanceof Actor) add(s.layer.x, s.layer.y, (c) => FX.drawSprite(c, s), 0.5, Arena.blocks.length && !s.follow ? Arena.covers(s.layer.x, s.layer.y, 90) : s.layer.cover, [420, 380]);
  for (const o of new Set(FX.brushes.map((b) => b.layer))) if (o instanceof Actor) add(o.x, o.y, (c) => FX.drawBrushes(c, o), 0.5, o.cover, [420, 380]);
  const fire = Art.fx.flame.faces.S;
  for (const f of Arena.map.flames || []) add(f.x, f.y, () => { const p = Cam.raw(f.x, f.y, f.z), c = fire[((t / Art.fx.flame.dur + f.seed) % 1 * fire.length) | 0]; drawPart(g, c, snap(p.x), snap(p.y)); });
  items.sort((a, b) => b.d - a.d); // 먼 것부터
  for (const it of items) Arena.masked(g, it.at, it.mask || [], it.draw, it.size);

  FX.drawBrushes(g, 'over');
  FX.drawSprites(g, 'over');
  FX.drawParts(g);
  for (const f of World.targets) drawTags(g, f);
  drawAir(g, t);
  g.globalAlpha = Arena.map.look.edge ?? 1; g.drawImage(View.vignette, 0, 0); g.globalAlpha = 1;
  if (FX.flash > 0) { g.globalAlpha = FX.flash * 0.5; g.fillStyle = COLOR.moon; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
  FX.drawBrushes(g, 'top'); FX.drawSplit(g, GL.canvas);
  FX.drawTexts(g);

  if (Game.mode === 'play') {
    Hud.draw(g, w, h); Cutin.draw();
    if (Game.intro < 1) {
      const k = Game.intro, go = k > 0.55, s = go ? 6 : 4;
      if (!go || k < 0.8 || ((t * 30) | 0) & 1) drawText(g, go ? 'FIGHT!' : 'READY', w / 2, h * 0.3, go ? COLOR.ember : COLOR.white, { scale: s, align: 0.5 });
    }
  }
}

// 흐른 시간만큼 싸움을 진행한다. 온라인 대전은 설정 창을 열어도 멈추지 않는다
function advance(now) {
  const real = Math.max(0, (now - Game.last) / 1000 || 0), dt = Math.min(0.1, real); Game.last = now; Room.pump(Math.min(0.5, real));
  if (World.online) { Input.clock += dt; hotkeys(); if (Cutin.on) Cutin.update(dt); return dt; }
  Game.acc = Settings.open ? 0 : Game.acc + dt;
  while (Game.acc >= STEP) { Game.acc -= STEP; update(STEP); }
  return Settings.open ? 0 : dt;
}
function frame(now) {
  const dt = advance(now); if (dt || !Settings.open) camera(dt);
  render(); if (Game.mode === 'title') Title.draw(dt);
  requestAnimationFrame(frame);
}

async function boot() {
  View.canvas = document.getElementById('game');
  View.g = View.canvas.getContext('2d');
  if (!GL.init(document.getElementById('scene'))) toast('이 브라우저에서는 3D 맵을 쓸 수 없어 간단한 바닥으로 보여 줍니다');
  await loadArt();
  Arena.load(Title.first());
  resize();
  addEventListener('resize', resize);
  Settings.init();
  Menu.init();
  Room.init();
  bindPointer(View.canvas);
  document.body.classList.add('ready', 'title');
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  document.getElementById('prompt').textContent = err.message;
  document.body.classList.add('ready', 'title');
  throw err;
});
