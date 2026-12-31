'use strict';
// 화면 크기, 게임 흐름, 그리기 순서

const View = { canvas: null, g: null, w: 480, h: 270, cam: { x: 0, y: 0 }, unit: 1, fx: 0, fy: 0, vignette: null };
const Game = { mode: 'title', wipe: -1, acc: 0, last: 0 };
const STEP = 1 / 60, WIPE = { hold: 0.5 }; // hold: 시작할 때 칼날이 화면을 덮는 순간. 이때 훈련장으로 넘어간다

// 도트가 뭉개지지 않도록 항상 정수배로 키우고, 남는 만큼 더 넓게 보여 준다.
function resize() {
  const dpr = devicePixelRatio || 1, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  const scale = Math.max(1, Math.round(Math.min(H / 262, W / 400)));
  View.w = Math.ceil(W / scale); View.h = Math.ceil(H / scale); View.unit = scale / dpr; // 게임 도트 하나의 화면 크기
  const c = View.canvas;
  c.width = View.w; c.height = View.h;
  c.style.width = (View.w * scale) / dpr + 'px'; c.style.height = (View.h * scale) / dpr + 'px';
  View.g.imageSmoothingEnabled = false;
  document.body.style.setProperty('--u', Math.max(1, Math.round(scale / 2)) / dpr + 'px'); // 기술 칸은 게임 도트의 절반 크기로 그린다
  Arena.resize(View.w, View.h);
  View.vignette = bake(View.w, View.h, (x, y) => {
    const d = Math.hypot((x / View.w - 0.5) * 1.75, (y / View.h - 0.5) * 1.6);
    return (d - 0.72) * 1.5 > bayer(x, y) ? '#0d0916' : null;
  });
}

function resetArena() {
  FX.clear();
  World.foes = [new Dummy(96, 0), new Dummy(230, -56), new Dummy(262, 6, true), new Dummy(230, 68), new Dummy(-190, 34)];
  World.sparring = false; World.combo = World.comboDmg = World.best = World.total = 0; World.log.length = 0; World.slow = World.stop = 0;
  const p = World.player;
  if (p) { p.x = p.y = p.z = p.vx = p.vy = p.vz = 0; p.act = null; p.air = false; p.turnTo(DIRS[0]); p.hp = p.maxHp; p.mp = p.maxMp; for (const k in p.cd) p.cd[k] = 0; p.downT = p.hurtT = 0; }
}

let toastTimer = 0;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 1600);
}

function toggleSpar() {
  World.sparring = !World.sparring;
  const p = World.player;
  if (World.sparring) World.foes.push(new Shade(clamp(p.x + p.dir * 130, -400, 400), clamp(p.y - 40, -200, 200)));
  else World.foes = World.foes.filter((f) => !(f instanceof Shade));
  toast(World.sparring ? '대련 시작. 붉은 범위가 차오르면 회피하세요' : '대련 종료');
}

function update(dt) {
  World.time += dt;
  Input.clock += dt;
  if (Game.wipe >= 0 && (Game.wipe += dt) > WIPE.hold && Game.mode === 'title') { Game.mode = 'play'; document.body.classList.add('play'); }
  if (Game.mode === 'title') { World.player.pause(dt); FX.update(dt); return; }

  if (Input.take('mute')) { Sound.setVolume({ muted: !Sound.muted }); Settings.save(); toast(Sound.muted ? '소리 끔' : '소리 켬'); }
  if (Input.take('help')) document.body.classList.toggle('nohelp');
  if (Input.take('reset')) { resetArena(); toast('훈련장을 초기화했습니다'); }
  if (Input.take('spar')) toggleSpar();
  if (Input.take('full')) toggleFullscreen().catch(() => toast('이 화면에서는 전체 화면을 쓸 수 없습니다'));

  FX.shake = Math.max(0, FX.shake - dt * 22);
  if (World.stop > 0) { World.stop -= dt; dt *= 0.2; } // 맞는 순간에는 멈추지 않고 느려진다
  if ((World.comboT -= dt) <= 0) World.combo = World.comboDmg = 0;
  World.slow = Math.max(0, World.slow - dt);

  const p = World.player, foeDt = World.slow > 0 ? dt * 0.22 : dt;
  p.update(dt);
  for (const f of World.foes) f.update(foeDt, p);
  if (World.sparring && World.foes.some((f) => f instanceof Shade && f.dead && f.gone <= 0)) {
    World.foes = World.foes.filter((f) => !(f instanceof Shade));
    World.foes.push(new Shade(clamp(p.x - p.dir * 140, -400, 400), clamp(p.y + rand(-60, 60), -200, 200)));
  }
  FX.update(dt);
}

function camera(dt) {
  const p = World.player, k = 1 - Math.exp(-dt * 5.5);
  const lx = Math.round(Arena.hw + 40 - View.w / 2), ly = Math.round(Arena.hh + 46 - View.h / 2);
  const title = Game.mode === 'title', tx = clamp(p.x + (title ? 0 : p.look.x * 26), -Math.max(0, lx), Math.max(0, lx)), ty = clamp(p.y - (title ? 44 : 28) + p.look.y * 12, -Math.max(0, ly), Math.max(0, ly));
  View.fx = lerp(View.fx, tx, k); View.fy = lerp(View.fy, ty, k);
  const s = FX.shake;
  // 캐릭터의 도트 자리를 기준으로 맞춘다. 따로 반올림하면 걸을 때 캐릭터가 한 도트씩 떨린다
  View.cam.x = Math.round(p.x) - Math.round(p.x - View.fx) - (View.w >> 1) + (s ? Math.round(rand(-s, s)) : 0);
  View.cam.y = Math.round(p.y) - Math.round(p.y - View.fy) - (View.h >> 1) + (s ? Math.round(rand(-s, s) * 0.7) : 0);
}

const motes = Array.from({ length: 46 }, () => ({ x: rand(-560, 560), y: rand(-340, 340), z: rand(0.6, 1.3), s: rand(TAU) }));

function render(dt) {
  const { g, w, h, cam } = View, p = World.player, t = World.time;
  g.fillStyle = COLOR.ink; g.fillRect(0, 0, w, h);

  const lights = [{ x: p.x + p.look.x * 10, y: p.y + p.look.y * 6, r: 92, color: COLOR.violet, glow: 0.07 }];
  for (const l of Arena.lamps) lights.push({ x: l.x, y: l.y, r: 88 + (Math.sin(t * 7 + l.seed) > 0.6 ? 8 : 0), color: COLOR.violet, glow: 0.16 });
  for (const l of FX.lights) { const k = 1 - l.t / l.dur; lights.push({ x: l.x, y: l.y, r: l.r * (0.45 + 0.55 * k), color: l.color, glow: l.glow * k }); }
  Arena.draw(g, cam, lights, t);

  if (FX.dark > 0.02) { g.globalAlpha = FX.dark * 0.6; g.fillStyle = '#07040f'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }

  FX.drawSprites(g, cam, 'ground');
  for (const f of World.foes) if (f.drawGround) f.drawGround(g, cam);
  for (const f of World.foes) if (!f.dead) shadow(g, f.x - cam.x, f.y - cam.y, 13 - Math.min(6, f.z / 20));
  shadow(g, p.x - cam.x, p.y - cam.y, 14 - Math.min(6, p.z / 10));
  FX.drawGhosts(g, cam);
  FX.drawSprites(g, cam, 'under');

  const items = [p, ...World.foes, ...FX.sprites.filter((s) => s.layer instanceof Actor).map((s) => ({ y: s.layer.y - 0.5, draw: () => FX.drawSprite(g, cam, s) })), ...FX.streaks.flatMap((s) => [0, 1].map((front) => ({ y: s.o.y + (front ? 0.4 : -0.4), draw: () => s.draw(g, cam, front) }))), ...Arena.lamps.map((l) => ({ y: l.y, draw: () => Arena.drawLamp(g, l, cam, t) }))];
  items.sort((a, b) => a.y - b.y || (a === p) - (b === p)); // 같은 줄이면 플레이어가 앞
  for (const it of items) it.draw(g, cam);

  FX.drawSprites(g, cam, 'over');
  FX.drawParts(g, cam);
  for (const m of motes) {
    const x = m.x + Math.sin(t * 0.3 + m.s) * 20 - cam.x * m.z, y = (((m.y - t * 7 * m.z + 340) % 680) + 680) % 680 - 340 - cam.y * m.z;
    g.fillStyle = Math.sin(t * 1.7 + m.s) > 0.2 ? '#8b78c8' : '#4a3d74';
    g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  g.drawImage(View.vignette, 0, 0);
  if (FX.flash > 0) { g.globalAlpha = FX.flash * 0.5; g.fillStyle = COLOR.moon; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
  FX.drawSprites(g, cam, 'top');
  FX.drawTexts(g, cam);

  if (Game.mode === 'play') Hud.draw(g, w, h, cam, dt);
  if (Game.wipe >= 0) { // pixelfx.io 의 화면 전환. 화면을 다 덮을 만큼 정수배로 키운다
    const { faces, fps } = Art.fx.wipe, c = faces.S[(Game.wipe * fps) | 0], k = Math.ceil(Math.max(w / 320, h / 180));
    if (c) g.drawImage(c.img, c.x, c.y, c.w, c.h, (w - c.w * k) >> 1, (h - c.h * k) >> 1, c.w * k, c.h * k); else Game.wipe = -1;
  }
  if (Game.mode === 'title' && Game.wipe < 0) {
    const L = Art.logo, s = w > 420 ? 4 : 3, head = p.y - cam.y - 76; // 글자가 머리를 가리지 않게 그 위에 놓는다
    g.drawImage(L, Math.round(w / 2 - (L.width * s) / 2), Math.round(clamp(h * 0.15, 4, Math.max(4, head - L.height * s))), L.width * s, L.height * s);
  }
}

function frame(now) {
  let dt = Math.min(0.1, (now - Game.last) / 1000 || 0);
  if (Math.abs(dt - STEP) < 0.003) dt = STEP; // 60Hz 화면에서는 화면 한 장에 꼭 한 번씩 움직인다
  Game.last = now;
  Game.acc = Settings.open ? 0 : Game.acc + dt;
  while (Game.acc >= STEP) { Game.acc -= STEP; update(STEP); }
  if (!Settings.open) camera(dt);
  render(Settings.open ? 0 : dt);
  requestAnimationFrame(frame);
}

async function boot() {
  View.canvas = document.getElementById('game');
  View.g = View.canvas.getContext('2d');
  await loadArt(document.getElementById('sheet').getAttribute('src'));
  Hud.init();
  Arena.bake();
  resize();
  addEventListener('resize', resize);
  resetArena();
  World.player = new Player(0, 0);
  Settings.init();
  bindPointer(View.canvas);
  Input.onAny = () => {
    Input.onAny = null;
    Sound.unlock(); Sound.just();
    Game.wipe = 0; document.body.classList.add('start');
    return true;
  };
  document.body.classList.add('ready');
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  document.getElementById('prompt').textContent = err.message;
  document.body.classList.add('ready');
  throw err;
});
