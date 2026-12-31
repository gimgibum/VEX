// 원본 시트에 없는 포즈를 같은 색과 외곽선 규칙으로 직접 찍는다.
// 뒷모습은 한 글자가 도트 하나인 그림으로, 단검과 팔은 짧은 선분으로 그린다.

const TONE = {
  '#': [0, 0, 0], k: [14, 12, 16], a: [24, 21, 28], b: [32, 28, 36], c: [41, 36, 44], d: [54, 48, 56], e: [78, 70, 80],
  s: [112, 106, 120], S: [172, 166, 182], w: [48, 16, 28], W: [84, 24, 40], r: [176, 36, 66], L: [232, 234, 250],
};

const BACK_X = 28, BACK_Y = 6;
const BACK = `
..............##............
..............#ba####.......
..........####abbccck#......
...........#abcdccbbca#.....
..........#bcddddcdcccc#....
.........#bbdddedcccccdb#...
..........#bddccdedddddek#..
.........#acdcbccceececdak#.
........##bbcbccccddccccc#..
........#abbabccdcccbdcac#..
.........#kabcacdbcbcdcbak..
.........#bbbbcbcbccbdbb##..
.........#abbacbbcbbcbaa##..
..........#kbbabbcbbabbk#...
..........##abbabbabbak#....
..........#kabkabbkabk#.....
..........#sS#kaka#Ss#......
.........##csSS##SSsa#......
........#bbcckkkbbaak#......
........#bed#ccbbka#dk#.....
.......kkdcc#ccbbkba#e#.....
.......#cccc#ccbbkbba##.....
......##cccc#cccbkbbac#.....
......#cSbad#cccbkbba##.....
......#abSda#bccbkbba##.....
.......#####bccbkbbba#k#....
.......kbba#bccbkbbba#a#....
.......#bca#bccbkbbba#b#....
.......#bcb#bccbkbbba#ak....
......#abcb#kkkkkkkkk#cb#...
......#ceda#esSrwWwwWw#b#...
......#bkak#kkkkkkkkk#ck#...
......##cSdkbccbkbbbabc##...
......a#ck#bcccbkbbbaa#ck#..
......#aab#bccc#k#bbba#bbbk#
.....#ab#bbcccS#w#sbbba#bkb#
....#abb#bbccS#wWw#sbbba#ab#
...#abbb#bbccS#wWWw#sbbba##.
..#accc#bbccS#wwWww#sbbaa#..
.#accc#bbbccS#ww#bb#sbbaa#..
#accca#bbccS#kww#bbb#sbbaa#.
#cccck#bccS#ccaw#bccb#sbbaa#
#ccc##.#cS#cccc##bbbb##sbbb#
#ab##...###ccca##bbbka##abb#
.#b#.....#bccb###bbb##.##bk#
.k#....##kkbba#k#bka#...##..
.##.....##ccb#..#bbk#.......
.........#kba#..#kk#........
.........#bb#...#ab#........
.........#aa#...#akb#.......
........#abb#...#abba##.....
........#baab#..#aabbbk#....
.......#bccb##..########....
.......######...............`.trim().split('\n');

class Frame {
  constructor(w, h, data) { this.w = w; this.h = h; this.data = data || Buffer.alloc(w * h * 4); }
  copy() { return new Frame(this.w, this.h, Buffer.from(this.data)); }
  at(x, y) { return (y * this.w + x) * 4; }
  solid(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.data[this.at(x, y) + 3] > 0; }
  put(x, y, tone) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const c = TONE[tone], j = 'abcd'.includes(tone) ? ((x * 7 + y * 13 + x * y) % 5) - 2 : 0; // 원본처럼 살짝 고르지 않게
    this.data.set([c[0] + j, c[1] + j, c[2] + j, 255], this.at(x, y));
  }
  erase(x0, y0, x1, y1) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.data.fill(0, this.at(x, y), this.at(x, y) + 4); return this; }

  // 칠한 점들 둘레에 검은 외곽선을 두른다.
  ink(points) {
    const own = new Set(points.map((p) => p[0] + ',' + p[1]));
    for (const [x, y] of points) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!own.has(x + dx + ',' + (y + dy))) this.put(x + dx, y + dy, '#');
    for (const [x, y, t] of points) this.put(x, y, t);
    return this;
  }
  arm(...path) { // 어깨, 팔꿈치, 손: 위쪽은 밝고 아래쪽은 어둡게
    const pts = new Map();
    for (let i = 1; i < path.length; i++) {
      const [x0, y0] = path[i - 1], [x1, y1] = path[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
      const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
      for (let k = 0; k <= n; k++) {
        const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n);
        'dcba'.split('').forEach((t, j) => pts.set(steep ? `${x + j - 1},${y}` : `${x},${y + j - 1}`, t));
      }
    }
    const [hx, hy] = path[path.length - 1];
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) < 4) pts.set(`${hx + x},${hy + y}`, y < 0 ? 'c' : y < 1 ? 'b' : 'a');
    return this.ink([...pts].map(([k, t]) => [...k.split(',').map(Number), t]));
  }
  dagger(hx, hy, tx, ty) { // 손에서 칼끝까지
    const pts = [], n = Math.max(Math.abs(tx - hx), Math.abs(ty - hy)), steep = Math.abs(ty - hy) > Math.abs(tx - hx);
    for (let k = 0; k <= n; k++) {
      const x = Math.round(hx + ((tx - hx) * k) / n), y = Math.round(hy + ((ty - hy) * k) / n);
      if (k < 2) { pts.push([x, y, 'r']); continue; }
      pts.push([x, y, 'L']);
      if (k < n - 1) pts.push(steep ? [x + 1, y, 'S'] : [x, y + 1, 'S']);
    }
    return this.ink(pts);
  }
  // 한쪽 발을 들어 걷는 모습: 다리 열만 위로 당긴다.
  step(x0, x1, top, lift) {
    const src = this.copy();
    this.erase(x0, top, x1, this.h - 1);
    for (let y = top; y < this.h; y++) for (let x = x0; x <= x1; x++) if (y - lift >= top && src.solid(x, y)) src.data.copy(this.data, this.at(x, y - lift), src.at(x, y), src.at(x, y) + 4);
    return this;
  }
  // 상체를 한 칸 낮춰 숨 쉬는 모습
  breathe(row) {
    const src = this.copy();
    this.erase(0, 0, this.w - 1, row);
    for (let y = 0; y < row; y++) src.data.copy(this.data, this.at(0, y + 1), src.at(0, y), src.at(0, y) + this.w * 4);
    return this;
  }
}

export function extraPoses(base, w, h) {
  const f = (name) => new Frame(w, h, Buffer.from(base[name]));
  const back = new Frame(w, h);
  BACK.forEach((row, y) => {
    if (row.length !== 28) throw new Error(`뒷모습 ${y}번째 줄 길이가 ${row.length}입니다`);
    [...row].forEach((t, x) => { if (t !== '.') back.put(BACK_X + x, BACK_Y + y, t); });
  });
  return {
    back0: back,
    back1: back.copy().breathe(38),
    backL: back.copy().step(35, 43, 50, 4),
    backR: back.copy().step(44, 52, 50, 4),
    frontL: f('idle0').step(35, 42, 50, 4),
    frontR: f('idle0').step(43, 52, 50, 4),
    // 쌍단검 포즈
    guard: f('stance').dagger(36, 38, 28, 44).dagger(55, 38, 63, 44),
    lunge: f('run0').dagger(31, 25, 22, 30).dagger(60, 31, 70, 28),
    low: f('crouch').dagger(65, 56, 75, 53),
    stab: f('walk1').erase(51, 28, 59, 37).dagger(31, 35, 22, 39).dagger(65, 31, 76, 31).arm([49, 30], [57, 31], [63, 31]),
    rise: f('stance').erase(52, 24, 58, 38).dagger(36, 38, 28, 44).dagger(62, 14, 67, 4).arm([50, 27], [57, 24], [61, 16]),
    cut: f('walk1').erase(51, 28, 59, 37).dagger(31, 35, 23, 30).dagger(62, 41, 71, 47).arm([49, 30], [55, 35], [60, 40]),
  };
}
