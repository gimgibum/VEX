'use strict';
// 공용 도구: 수학, 도트 캔버스, 디더링, 도트 글꼴

const STEP = 1 / 60; // 싸움의 한 순간(초)
const TAU = Math.PI * 2;
const DEPTH = 2 / 3; // 바닥에 누운 그림의 세로 비율. 위치와 판정은 바닥의 실제 거리로 계산한다.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
// 싸움에 쓰는 무작위(온라인에서는 모두 같은 수가 나온다, js/exact.js)와, 화면에만 쓰는 무작위
const rand = (a = 1, b) => (b === undefined ? roll() * a : a + roll() * (b - a));
const pick = (list) => list[(roll() * list.length) | 0];
const fuzz = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const some = (list) => list[(Math.random() * list.length) | 0];
const shuffled = (list) => list.map((v) => [roll(), v]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const groundDist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// 흐른 시간을 싸움의 순간(STEP)으로 나눈다. 화면이 1초에 60번쯤 바뀌면 한 장에 꼭 한 순간씩 주고, 쌓인 차이가 한 순간을 넘을 때만 고친다.
// 시간이 쌓일 때마다 그냥 나누면 0번과 2번이 번갈아 나올 때가 있어, 느리지 않은데도 뚝뚝 끊겨 보인다
class Pace {
  constructor() { this.left = 0; }
  take(dt) {
    const q = dt / STEP, near = Math.round(q); this.left += q; const n = near && Math.abs(q - near) < 0.18 && Math.abs(this.left - near) < 1 ? near : Math.max(0, Math.round(this.left)); this.left -= n; return n;
  }
}

const COLOR = {
  ink: '#0b0812', white: '#ffffff', moon: '#e6e8ff', silver: '#aeb2dc', slate: '#6a65a0', dusk: '#40366a',
  crimson: '#dc2a50', wine: '#7a1636', blood: '#3d0c20', ember: '#ff8c7a', violet: '#8b78e8', gold: '#e8c878',
};

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}

const rgbCache = new Map();
function rgb(hex) {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    rgbCache.set(hex, (v = [n >> 16, (n >> 8) & 255, n & 255]));
  }
  return v;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

// 픽셀마다 fn(x, y) 를 불러 색(#rrggbb)이나 null 을 받아 캔버스로 굽는다.
// bake.later 가 목록이면 바로 굽지 않고 거기에 일거리로 넣는다. step(끝낼 시각) 을 불러 나누어 굽는다(다 구우면 true)
function bake(w, h, fn) {
  const [c, g] = makeCanvas(w, h), img = g.createImageData(w, h); let y = 0, done = false;
  const step = (until) => {
    for (; y < h && !done; y++) {
      if (performance.now() > until) return false;
      for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
        const col = fn(x, y); if (!col) continue;
        const [r, gg, b] = rgb(col); img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
      }
    }
    if (!done) { done = true; g.putImageData(img, 0, 0); } return true;
  };
  if (bake.later) { bake.later.push(step); c.getContext = (...a) => { step(Infinity); delete c.getContext; return c.getContext(...a); }; } else step(Infinity); // 누가 먼저 읽으려 하면 그때 마저 굽는다
  return c;
}

// 그림의 실루엣만 남기고 단색으로 채운다.
function silhouette(src, color) {
  const [c, g] = makeCanvas(src.width, src.height);
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function outlined(src, color) {
  const [c, g] = makeCanvas(src.width, src.height);
  const s = silhouette(src, color);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(s, dx, dy);
  g.drawImage(src, 0, 0);
  return c;
}

/* ---------- 5x7 도트 글꼴 ---------- */
const GLYPHS = {
  ' ': '0000000000', '!': '00005F0000', '%': '2313086462', '+': '08083E0808', '-': '0808080808', '.': '0000606000',
  '/': '2010080402', ':': '0000140000', '0': '3E4141413E', '1': '00427F4000', '2': '7249494946', '3': '2141494D33',
  '4': '1814127F10', '5': '2745454539', '6': '3C4A494931', '7': '4121110907', '8': '3649494936', '9': '464949291E',
  A: '7C1211127C', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901',
  G: '3E41415173', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040',
  M: '7F021C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946',
  S: '2649494932', T: '03017F0103', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463',
  Y: '0304780403', Z: '6159494D43',
  ';': '0056360000', ',': '0050300000', '[': '007F414100', ']': '0041417F00', '=': '1414141414', "'": '0005030000', '\\': '0204081020', '`': '0001020400',
  '↑': '04027F0204', '↓': '10207F2010', '←': '081C2A0808', '→': '08082A1C08',
};
const textCache = new Map();
function textImage(str, color, outline) {
  const key = str + color + outline;
  let c = textCache.get(key);
  if (c) return c;
  if (textCache.size > 500) textCache.clear();
  let g;
  [c, g] = makeCanvas(str.length * 6 + 1, 9);
  g.fillStyle = color;
  [...str].forEach((ch, n) => {
    const hex = GLYPHS[ch] || GLYPHS[' '];
    for (let x = 0; x < 5; x++) {
      const bits = parseInt(hex.substr(x * 2, 2), 16);
      for (let y = 0; y < 7; y++) if (bits & (1 << y)) g.fillRect(1 + n * 6 + x, 1 + y, 1, 1);
    }
  });
  if (outline) c = outlined(c, outline);
  textCache.set(key, c);
  return c;
}
function drawText(g, str, x, y, color, { scale = 1, align = 0, outline = COLOR.ink } = {}) {
  const c = textImage(String(str), color, outline);
  g.drawImage(c, Math.round(x - c.width * scale * align), Math.round(y), c.width * scale, c.height * scale);
}
