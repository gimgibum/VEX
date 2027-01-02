'use strict';
// 캐릭터와 이펙트 시트를 읽고, 소품은 코드로 그려서 굽는다.

const Art = {};

/* 타격 순간의 뾰족한 섬광 */
function bakeBurst(size, points, pal, frames = 5) {
  const spikes = Array.from({ length: points }, (_, i) => ({ a: ((i + rand(-0.25, 0.25)) / points) * TAU, l: i % 2 ? rand(0.42, 0.65) : rand(0.8, 1) }));
  return Array.from({ length: frames }, (_, n) => {
    const p = n / (frames - 1), R = size * (0.72 + 0.28 * Math.sin(Math.min(1, p * 2) * 1.57)), fade = 1 - p * 0.85;
    return bake(size * 2, size * 2, (x, y) => {
      const dx = x + 0.5 - size, dy = y + 0.5 - size, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      let best = -1;
      for (const s of spikes) {
        let da = Math.abs(a - s.a) % TAU; if (da > Math.PI) da = TAU - da;
        const along = r / (R * s.l);
        if (along < 1) best = Math.max(best, 1 - (da * r) / (size * 0.17 * (1 - along) * fade + 0.4));
      }
      const core = 1 - r / (size * 0.34 * fade);
      const v = Math.max(best, core);
      if (v < 0) return null;
      return v > 0.55 ? pal[0] : v > 0.28 ? pal[1] : pal[2];
    });
  });
}

function bakeRing(R, thick, pal, frames = 8) {
  return Array.from({ length: frames }, (_, n) => {
    const p = n / (frames - 1), r1 = R * (0.3 + 0.7 * easeOut(p)), t = thick * (1 - p) + 1.2;
    return bake(R * 2 + 4, Math.ceil(R * 2 * DEPTH) + 4, (x, y) => {
      const d = Math.hypot(x + 0.5 - R - 2, (y + 0.5 - R * DEPTH - 2) / DEPTH);
      if (d > r1 || d < r1 - t) return null;
      if (bayer(x, y) < (p - 0.35) * 1.3) return null;
      return d > r1 - t * 0.45 ? pal[p < 0.4 ? 0 : 1] : pal[2];
    });
  });
}

function bakeDust(frames = 6) {
  const blobs = Array.from({ length: 6 }, () => ({ x: rand(-9, 9), y: rand(-4, 2), r: rand(3, 6) }));
  return Array.from({ length: frames }, (_, n) => {
    const p = n / (frames - 1);
    return bake(36, 26, (x, y) => {
      let v = 9;
      for (const b of blobs) v = Math.min(v, Math.hypot(x - 18 - b.x * (1 + p * 0.5), y - 17 - b.y + p * 6) - b.r * (1 - p * 0.75));
      if (v > 0 || bayer(x, y) < p * 0.7 - 0.15) return null;
      return y < 14 - p * 5 ? '#8d86a8' : v < -2 ? '#6d6689' : '#50496c';
    });
  });
}

/* 작은 붓: 도형 몇 개로 소품을 찍고 외곽선을 두른다. */
function paint(w, h, fn) {
  const [c, g] = makeCanvas(w, h);
  fn({
    rect(x, y, ww, hh, col) { g.fillStyle = col; g.fillRect(x, y, ww, hh); },
    ball(cx, cy, rx, ry, cols) { // cols: 밝은 색부터 어두운 색
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
        if (u * u + v * v > 1) continue;
        const k = (u * 0.6 + v * 0.8 + 1) / 2 + (bayer(x, y) - 0.5) * 0.12;
        g.fillStyle = cols[clamp((k * cols.length) | 0, 0, cols.length - 1)];
        g.fillRect(x, y, 1, 1);
      }
    },
  });
  return outlined(c, '#120c1c');
}

function bakeDummy(armor) {
  const wood = ['#8a6a5e', '#6a4c4c', '#4a3440'], sack = armor
    ? ['#8f8bb0', '#6f6a94', '#524c78', '#3b3560']
    : ['#d6c0b4', '#b59d9b', '#917a86', '#6d5a72'];
  return paint(44, 60, (p) => {
    p.rect(11, 53, 23, 3, wood[2]); p.rect(9, 55, 27, 2, wood[1]);
    p.rect(20, 24, 4, 30, wood[1]); p.rect(20, 24, 1, 30, wood[0]); p.rect(23, 24, 1, 30, wood[2]);
    p.rect(4, 25, 36, 3, wood[1]); p.rect(4, 25, 36, 1, wood[0]);
    p.rect(5, 24, 4, 5, sack[0]); p.rect(35, 24, 4, 5, sack[1]);
    for (const x of [15, 18, 25, 28]) p.rect(x, 41, 1, 3 + (x % 3), COLOR.gold);
    p.ball(22, 32, 9, 11, sack);
    for (const x of [17, 20, 24, 26]) p.rect(x, 19 + (x % 2), 1, 3, COLOR.gold);
    p.rect(14, 37, 16, 1, wood[2]); p.rect(16, 22, 12, 1, wood[2]);
    p.ball(22, 12, 8, 8, sack);
    for (const [x, y] of [[17, 10], [19, 12], [19, 10], [17, 12], [18, 11], [24, 10], [26, 12], [26, 10], [24, 12], [25, 11]]) p.rect(x, y, 1, 1, '#2a1a30');
    p.rect(19, 16, 6, 1, '#2a1a30');
    for (const [x, y, w, h] of [[20, 27, 4, 1], [20, 34, 4, 1], [18, 29, 1, 4], [25, 29, 1, 4], [19, 28, 1, 1], [24, 28, 1, 1], [19, 33, 1, 1], [24, 33, 1, 1], [21, 30, 2, 2]]) p.rect(x, y, w, h, COLOR.crimson);
    if (armor) { p.rect(15, 22, 14, 3, sack[0]); p.rect(14, 4, 16, 2, sack[1]); p.rect(15, 3, 14, 1, sack[0]); }
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 읽지 못했습니다: ' + src));
    img.src = src + (Fresh.art && '?v=' + Fresh.art); // 그림이 바뀌면 새로 받는다
  });
}

// 이펙트 시트는 한 장씩 그대로 두고, 프레임마다 시트에서의 자리만 적어 둔다. 기준점(ax, ay)은 이펙트가 놓일 발밑 자리다.
async function loadEffects() {
  Art.fx = {};
  await Promise.all(Object.entries(EFFECTS).map(async ([name, e]) => {
    const sheet = { img: await loadImage(e.src), faces: {}, dur: e.n / e.fps, canvas: null, get src() { return (this.canvas ||= copied(this.img)); } };
    for (const face in e.faces) {
      const [top, w, h, ax, ay, cols] = e.faces[face];
      sheet.faces[face] = Array.from({ length: e.n }, (_, i) => ({ sheet, sx: (i % cols) * w, sy: top + Math.floor(i / cols) * h, width: w, height: h, ax, ay }));
    }
    Art.fx[name] = sheet;
  }));
}
const copied = (img) => { const [c, g] = makeCanvas(img.width, img.height); g.drawImage(img, 0, 0); return c; };
// 이펙트 한 프레임이나 구워 둔 그림을 기준점이 (x, y)에 오도록 그린다
function drawPart(g, c, x, y) {
  const ax = c.ax ?? c.width >> 1, ay = c.ay ?? c.height >> 1;
  if (c.sheet) g.drawImage(c.sheet.src, c.sx, c.sy, c.width, c.height, x - ax, y - ay, c.width, c.height); else g.drawImage(c, x - ax, y - ay);
}

// 캐릭터 시트를 읽어 색을 바꾼 사본을 만든다. tone: base 본래 색, flash 흰 실루엣, ghost 와 ghostRed 잔상
async function loadKit(kit) {
  const img = await loadImage(kit.src);
  kit.img = img; kit.tones = new Map();
  kit.tone = (name) => {
    let c = kit.tones.get(name);
    if (!c) {
      if (name === 'flash') c = silhouette(img, COLOR.white);
      else if (name === 'ghost') c = silhouette(img, kit.ghost);
      else if (name === 'ghostRed') c = silhouette(img, COLOR.crimson);
      else if (name === 'base') c = outlined(img, kit.edge);
      else { // #rrggbb: 봇끼리 헷갈리지 않도록 자리마다 다른 색을 옅게 입히고 테두리를 두른다
        const [dyed, g] = makeCanvas(img.width, img.height);
        g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.13; g.fillStyle = name; g.fillRect(0, 0, dyed.width, dyed.height);
        c = outlined(dyed, name);
      }
      kit.tones.set(name, c);
    }
    return c;
  };
  kit.tone('base');
}
// 이번 판에 나오는 캐릭터의 그림만 미리 만들어 두고, 나머지는 메모리에서 내린다
function prepare(heroes) {
  const ids = new Set(heroes.map((h) => h.kit.id));
  for (const kit of Object.values(CHARS)) if (!ids.has(kit.id)) for (const t of [...kit.tones.keys()]) if (t !== 'base') kit.tones.delete(t);
  for (const h of heroes) for (const t of ['flash', 'ghost', h.tone, ...(h.human ? [] : ['#ff2a48'])]) h.kit.tone(t);
  for (const [name, e] of Object.entries(Art.fx)) { const who = name.split('_'); if (who.length < 2 || ids.has(who[0])) e.src; else e.canvas = null; }
}

async function loadArt() {
  await Promise.all([loadEffects(), ...Object.values(CHARS).map(loadKit)]);
  Art.bursts = [0, 1, 2].map(() => bakeBurst(20, 9, [COLOR.white, COLOR.moon, COLOR.violet]));
  Art.bigBurst = bakeBurst(34, 12, [COLOR.white, COLOR.moon, COLOR.crimson], 6);
  Art.shock = bakeRing(72, 15, [COLOR.white, COLOR.silver, COLOR.crimson]);
  Art.dust = [0, 1, 2].map(() => bakeDust());
  Art.dummy = bakeDummy(false);
  Art.dummyArmor = bakeDummy(true);
  Art.dummyFlash = silhouette(Art.dummy, COLOR.white);
  for (const kit of Object.values(CHARS)) kit.art?.(); // 캐릭터가 직접 그려 쓰는 그림
  await Promise.all(Object.values(CHARS).map(async (kit) => { kit.cut = await loadImage(`assets/cutin/${kit.id}.webp`).catch(() => null); })); // 궁극기 컷인의 그림
  Art.logo = await loadImage('assets/logo.png'); Art.icons = await loadImage('assets/sprites/icons.png');
}

// 캐릭터 한 프레임. (x, y)는 화면에서 발이 닿는 도트 자리. 프레임 위치는 js/sprites.js 와 js/cast.js 에 있다.
// bend: 몸을 도트 단위로 기울이고 낮춘다. lean 머리가 옆으로 가는 도트 수, drop 윗몸이 내려앉는 도트 수, x 와 up 은 몸 전체를 옮길 거리
function drawFrame(g, kit, tone, pose, x, y, dir, { alpha = 1, bend = null, roll = 0 } = {}) {
  const [sx, sy, sw, sh, ax, ay] = kit.sprites[pose], img = kit.tone(tone);
  g.save();
  g.globalAlpha = alpha;
  g.translate(snap(x + (bend ? bend.x : 0)), snap(y - (bend ? bend.up : 0)));
  if (roll) { g.translate(0, -24); g.rotate((roll * Math.PI) / 2); g.translate(0, 24); } // roll: 몸 가운데를 축으로 화면에서 90도씩 돌린 횟수(구르기)
  if (dir < 0 && !kit.sided) g.scale(-1, 1); // sided: 왼쪽을 보는 그림이 따로 있다
  if (!bend || (!bend.lean && !bend.drop)) g.drawImage(img, sx, sy, sw, sh, -ax, -ay, sw, sh);
  else {
    const knee = Math.max(0, ay - 15), part = (from, to, down) => { // 같은 만큼 밀리는 줄끼리 묶어서 그린다
      for (let a = from; a < to;) {
        const move = (r) => Math.round((bend.lean * clamp(ay - r, 0, 56)) / 46), m = move(a); let b = a + 1;
        while (b < to && move(b) === m) b++;
        g.drawImage(img, sx, sy + a, sw, b - a, m - ax, a - ay + down, sw, b - a); a = b;
      }
    };
    part(knee, sh, 0); part(0, knee, snap(bend.drop));
  }
  g.restore();
}
