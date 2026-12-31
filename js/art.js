'use strict';
// 캐릭터 시트를 읽고, 이펙트와 소품은 코드로 그려서 굽는다.

const FRAME = { w: 80, h: 64, ax: 46, ay: 60 };
// 앞의 8개는 원본 시트, 나머지는 tools/poses.mjs 에서 직접 찍은 포즈, run 으로 시작하는 달리기는 tools/run_poses.mjs 에서 고른 프레임. 순서는 build_sprites.mjs 의 출력과 같다.
const POSE = Object.fromEntries(('idle0 idle1 walk0 walk1 run0 run1 crouch stance back0 back1 backL backR frontL frontR ' +
  'guard lunge low stab rise cut diagF diagFA diagFB diagB diagBA diagBB leap fall airguard backAir frontAir sneak0 sneak1 squatB squatBL squatBR squatF squatFL squatFR ' +
  'runS0 runS1 runS2 runS3 runS4 runS5 runF0 runF1 runF2 runF3 runF4 runF5 runB0 runB1 runB2 runB3 runB4 runB5 runD0 runD1 runD2 runD3 runD4 runD5 runU0 runU1 runU2 runU3').split(' ').map((name, i) => [name, i]));

const PAL_MOON = [COLOR.white, COLOR.moon, COLOR.silver, COLOR.slate, COLOR.crimson];
const PAL_BLOOD = ['#ffe3de', COLOR.ember, COLOR.crimson, COLOR.wine, COLOR.blood];

const Art = {};

/* 초승달 모양 베기. a0 에서 a1 로 휩쓸고 꼬리부터 디더링으로 사라진다. */
function bakeArc({ rx, ry, a0, a1, thick, tilt = 0, frames = 7, pal = PAL_MOON }) {
  const w = rx * 2 + 12, h = ry * 2 + 12, cx = w / 2, cy = h / 2;
  const ct = Math.cos(-tilt), st = Math.sin(-tilt), span = a1 - a0, sgn = Math.sign(span);
  const list = [];
  for (let n = 0; n < frames; n++) {
    const p = n / (frames - 1);
    const head = Math.min(1, 0.55 + p * 1.6), tail = clamp((p - 0.12) * 1.02, 0, 0.9);
    list.push(bake(w, h, (px, py) => {
      const dx = px + 0.5 - cx, dy = py + 0.5 - cy;
      const u = (dx * ct - dy * st) / rx, v = (dx * st + dy * ct) / ry;
      const r = Math.hypot(u, v);
      if (r > 1 || r < 1 - thick) return null;
      let a = (Math.atan2(v, u) - a0) * sgn;
      a = ((a % TAU) + TAU) % TAU;
      const s = a / Math.abs(span);
      if (s < tail || s > head) return null;
      const q = (s - tail) / (head - tail);
      const t = thick * Math.pow(q, 0.9) * Math.min(1, (1 - q) * 7) * (1 - p * 0.72);
      if (r < 1 - t) return null;
      const d = (r - (1 - t)) / t;
      const heat = d * 0.75 + q * 0.45 - p * 0.75 + (bayer(px, py) - 0.5) * 0.22;
      if (p > 0.45 && bayer(px, py) < (p - 0.45) * 1.5 * (1 - q * 0.6)) return null;
      if (d < 0.2 && q < 0.92) return pal[4];
      return heat > 0.62 ? pal[0] : heat > 0.36 ? pal[1] : heat > 0.08 ? pal[2] : pal[3];
    }));
  }
  return list;
}

/* 양끝이 뾰족한 직선 베기 */
function bakeLine({ len, thick, angle = 0, frames = 7, pal = PAL_MOON }) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const w = Math.ceil(Math.abs(c) * len + Math.abs(s) * thick) + 6, h = Math.ceil(Math.abs(s) * len + Math.abs(c) * thick) + 6;
  const list = [];
  for (let n = 0; n < frames; n++) {
    const p = n / (frames - 1), grow = Math.min(1, 0.6 + p * 2), t = thick * (1 - p) ** 1.3 + 0.7;
    list.push(bake(w, h, (px, py) => {
      const dx = px + 0.5 - w / 2, dy = py + 0.5 - h / 2;
      const u = (dx * c + dy * s) / (len / 2), v = Math.abs(-dx * s + dy * c);
      if (Math.abs(u) > grow) return null;
      const half = (t / 2) * (1 - Math.abs(u / grow) ** 1.6);
      if (v > half) return null;
      if (p > 0.5 && bayer(px, py) < (p - 0.5) * 1.6) return null;
      const d = v / half;
      return d < 0.45 ? pal[0] : d < 0.7 ? pal[1] : d < 0.86 ? pal[2] : pal[4];
    }));
  }
  return list;
}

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

/* 디더링된 타원 빛 웅덩이. 반지름 8 단위로 구워 두고 색을 입혀 쓴다. */
const discCache = new Map();
function disc(radius, color = COLOR.white) {
  const r = clamp(Math.round(radius / 8), 1, 40) * 8, key = r + color;
  let c = discCache.get(key);
  if (!c) {
    const h = Math.ceil((r * DEPTH) / 4) * 4;
    c = bake(r * 2, h * 2, (x, y) => {
      const v = 1 - Math.hypot((x + 0.5 - r) / r, (y + 0.5 - h) / h);
      return v * 1.75 > bayer(x, y) ? color : null;
    });
    discCache.set(key, c);
  }
  return c;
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

function bakeLamp() {
  const iron = ['#6b6288', '#4a4268', '#332c4c'];
  return paint(20, 58, (p) => {
    p.rect(5, 53, 10, 3, iron[2]); p.rect(6, 52, 8, 1, iron[1]);
    p.rect(9, 20, 2, 32, iron[1]); p.rect(9, 20, 1, 32, iron[0]);
    p.rect(5, 18, 10, 2, iron[1]); p.rect(4, 5, 12, 1, iron[0]); p.rect(6, 3, 8, 2, iron[1]); p.rect(9, 1, 2, 2, iron[1]);
    p.rect(5, 6, 1, 12, iron[1]); p.rect(14, 6, 1, 12, iron[2]);
    p.rect(6, 6, 8, 12, '#2b2348');
  });
}

const LOGO = [
  '####......####..................###..................',
  '.####......##...................###..................',
  '.####......##........................................',
  '.##.##.....##........................................',
  '.##.###....##......######.....#####...#####.###......',
  '.##..###...##....###....###.....###.....#####.##.....',
  '.##...##...##....##......##.....###.....####..##.....',
  '.##...###..##...###......###....###.....###..........',
  '.##....###.##...###......###....###.....###..........',
  '.##.....##.##...###......###....###.....###..........',
  '.##.....#####...###......###....###.....###..........',
  '.##......####...###......###....###.....###..........',
  '.##......####....##......##.....###.....###.......###',
  '.##.......###....###....###.....###.....###.......###',
  '####.......##......######.....######..#######.....###',
];
function bakeLogo() {
  return bake(LOGO[0].length, LOGO.length, (x, y) => (LOGO[y][x] !== '#' ? null : x > 49 ? COLOR.crimson : y > 10 && bayer(x, y) < (y - 10) * 0.16 ? COLOR.silver : COLOR.moon));
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('이미지를 읽지 못했습니다: ' + src));
    img.src = src;
  });
}

// 이펙트 시트를 프레임별 캔버스로 나눈다. 기준점(ax, ay)은 이펙트가 놓일 발밑 자리다.
async function loadEffects() {
  Art.fx = {};
  await Promise.all(Object.entries(EFFECTS).map(async ([name, e]) => {
    const img = await loadImage(e.src);
    const frames = Array.from({ length: e.n }, (_, i) => {
      const [c, g] = makeCanvas(e.w, e.h);
      g.drawImage(img, -(i % e.cols) * e.w, -Math.floor(i / e.cols) * e.h);
      c.ax = e.ax; c.ay = e.ay;
      return c;
    });
    Art.fx[name] = { frames, dur: e.n / e.fps };
  }));
}

async function loadArt(src) {
  const img = await loadImage(src);
  await loadEffects();
  Art.noir = outlined(img, '#61558f');
  Art.flash = silhouette(img, COLOR.white);
  Art.ghost = silhouette(img, '#6d5cc4');
  Art.ghostRed = silhouette(img, COLOR.crimson);
  // 대련 상대: 같은 캐릭터를 붉은 그림자로 물들인다.
  const [shade, g] = makeCanvas(img.width, img.height);
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.62; g.fillStyle = '#5c1030'; g.fillRect(0, 0, shade.width, shade.height);
  Art.shade = outlined(shade, '#e0385c');

  Art.thrust = bakeLine({ len: 120, thick: 9 });
  Art.redcut = bakeArc({ rx: 52, ry: 34, a0: -2.5, a1: 0.95, thick: 0.5, pal: PAL_BLOOD });
  Art.redline = bakeLine({ len: 190, thick: 13, pal: PAL_BLOOD });
  Art.bursts = [0, 1, 2].map(() => bakeBurst(20, 9, [COLOR.white, COLOR.moon, COLOR.violet]));
  Art.bigBurst = bakeBurst(34, 12, [COLOR.white, COLOR.moon, COLOR.crimson], 6);
  Art.redBurst = bakeBurst(22, 9, ['#ffe3de', COLOR.ember, COLOR.crimson]);
  Art.shock = bakeRing(72, 15, [COLOR.white, COLOR.silver, COLOR.crimson]);
  Art.puffRing = bakeRing(30, 6, [COLOR.silver, COLOR.slate, COLOR.dusk], 6);
  Art.dust = [0, 1, 2].map(() => bakeDust());
  Art.dummy = bakeDummy(false);
  Art.dummyArmor = bakeDummy(true);
  Art.dummyFlash = silhouette(Art.dummy, COLOR.white);
  Art.lamp = bakeLamp();
  Art.logo = bakeLogo();
}

// 캐릭터 한 프레임. lean 은 발을 고정한 채 상체를 기울이는 도트 단위 값이다.
function drawFrame(g, sheet, pose, x, y, dir, { lean = 0, squash = 1, alpha = 1 } = {}) {
  const sx = POSE[pose] * FRAME.w;
  g.save();
  g.globalAlpha = alpha;
  g.translate(Math.round(x), Math.round(y));
  if (dir < 0) g.scale(-1, 1);
  if (lean) {
    const step = 3;
    for (let r = 0; r < FRAME.h; r += step) {
      const off = Math.round((lean * (FRAME.ay - r)) / 50);
      g.drawImage(sheet, sx, r, FRAME.w, step, off - FRAME.ax, r - FRAME.ay, FRAME.w, step);
    }
  } else {
    const w = Math.round(FRAME.w * (2 - squash)), h = Math.round(FRAME.h * squash);
    g.drawImage(sheet, sx, 0, FRAME.w, FRAME.h, -Math.round((FRAME.ax * w) / FRAME.w), -Math.round((FRAME.ay * h) / FRAME.h), w, h);
  }
  g.restore();
}
