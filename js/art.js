'use strict';
// 캐릭터 시트를 읽고, 이펙트와 소품은 코드로 그려서 굽는다.

const Art = {};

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
  return paint(44, 70, (p) => {
    p.rect(11, 63, 23, 3, wood[2]); p.rect(9, 65, 27, 2, wood[1]);
    p.rect(20, 24, 4, 40, wood[1]); p.rect(20, 24, 1, 40, wood[0]); p.rect(23, 24, 1, 40, wood[2]);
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

// 한 프레임: 시트에서의 자리와 크기, 발밑 기준점(ax, ay)
const cell = (img, x, y, w, h, ax, ay) => ({ img, x, y, w, h, ax, ay });

// 이펙트 시트를 방향별 프레임 목록으로 읽는다.
async function loadEffects() {
  Art.fx = {};
  await Promise.all(Object.entries(EFFECTS).map(async ([name, e]) => {
    const img = await loadImage(e.src), [sheet, g] = makeCanvas(img.width, img.height), faces = {};
    g.drawImage(img, 0, 0);
    for (const face in e.faces) {
      const [top, w, h, ax, ay, cols] = e.faces[face];
      faces[face] = Array.from({ length: e.n }, (_, i) => cell(sheet, (i % cols) * w, top + Math.floor(i / cols) * h, w, h, ax, ay));
    }
    Art.fx[name] = { faces, fps: e.fps };
  }));
}

async function loadArt(src) {
  const img = await loadImage(src);
  await loadEffects();
  Art.sheet = img;
  Art.spike = cell(img, ...SPRITES.spike);
  Art.flash = silhouette(img, COLOR.white);
  Art.ghost = silhouette(img, '#6d5cc4');
  Art.ghostRed = silhouette(img, COLOR.crimson);
  // 대련 상대: 같은 캐릭터를 붉은 그림자로 물들인다.
  const [shade, g] = makeCanvas(img.width, img.height);
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.62; g.fillStyle = '#5c1030'; g.fillRect(0, 0, shade.width, shade.height);
  Art.shade = outlined(shade, '#e0385c');

  Art.dust = [0, 1, 2].map(() => bakeDust().map((c) => cell(c, 0, 0, c.width, c.height, c.width >> 1, c.height >> 1)));
  Art.dummy = bakeDummy(false);
  Art.dummyArmor = bakeDummy(true);
  Art.dummyFlash = silhouette(Art.dummy, COLOR.white);
  Art.lamp = bakeLamp();
  Art.logo = bakeLogo();
}

// 캐릭터 한 프레임. (x, y)는 발밑 자리, 프레임 위치는 js/sprites.js 에 있다.
// bob: 다리(발밑에서 14도트)는 두고 그 위만 아래로 내릴 도트 수. 그림을 늘이거나 줄이지 않는다.
function drawFrame(g, sheet, pose, x, y, dir, { bob = 0, alpha = 1 } = {}) {
  const [sx, sy, w, h, ax, ay] = SPRITES[pose], top = ay - 14;
  g.save();
  g.globalAlpha = alpha;
  g.translate(Math.round(x), Math.round(y));
  if (dir < 0) g.scale(-1, 1);
  if (bob) { g.drawImage(sheet, sx, sy + top, w, h - top, -ax, -14, w, h - top); g.drawImage(sheet, sx, sy, w, top, -ax, bob - ay, w, top); }
  else g.drawImage(sheet, sx, sy, w, h, -ax, -ay, w, h);
  g.restore();
}
