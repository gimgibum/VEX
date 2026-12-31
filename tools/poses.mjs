// 원본 시트에 없는 포즈를 같은 색과 외곽선 규칙으로 직접 찍는다.
// 뒷모습은 한 글자가 도트 하나인 그림으로, 단검과 팔은 짧은 선분으로 그린다.

const TONE = {
  '#': [0, 0, 0], k: [14, 12, 16], a: [24, 21, 28], b: [32, 28, 36], c: [41, 36, 44], d: [54, 48, 56], e: [78, 70, 80],
  s: [112, 106, 120], S: [172, 166, 182], w: [48, 16, 28], W: [84, 24, 40], r: [176, 36, 66], L: [232, 234, 250], P: [236, 214, 214],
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
  // 일부 열만 세로로 옮긴다 (날리는 옷자락, 접은 다리)
  shift(x0, y0, x1, y1, dy) {
    const src = this.copy();
    this.erase(x0, y0, x1, y1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (src.solid(x, y) && y + dy >= 0 && y + dy < this.h) src.data.copy(this.data, this.at(x, y + dy), src.at(x, y), src.at(x, y) + 4);
    return this;
  }
  // 가로로 옮기고 빈자리는 왼쪽 이웃 색으로 메운다 (고개와 몸통 돌리기)
  slide(x0, y0, x1, y1, dx) {
    const src = this.copy();
    for (let y = y0; y <= y1; y++) {
      if (!src.solid(x0 - 1, y)) continue;
      for (let x = x1; x >= x0; x--) {
        const from = x - dx >= x0 ? x - dx : x0 - 1 - ((x0 - x) & 1);
        if (src.solid(x, y) && src.solid(from, y)) src.data.copy(this.data, this.at(x, y), src.at(from, y), src.at(from, y) + 4);
      }
    }
    return this;
  }
  // 대각선 보폭: 허벅지부터 발까지 점점 더 벌리고, 화면 안쪽으로 디딘 발은 들어 올린다. 먼저 적은 다리가 뒤에 그려진다.
  stride(top, ...legs) {
    const src = this.copy();
    for (const [x0, x1] of legs) this.erase(x0, top, x1, this.h - 1);
    for (const [x0, x1, reach, lift] of legs) for (let y = this.h - 1; y >= top; y--) for (let x = x0; x <= x1; x++) {
      if (!src.solid(x, y)) continue;
      const u = (y - top) / (59 - top), X = x + Math.round(reach * u), Y = y - Math.round(lift * u);
      src.data.copy(this.data, this.at(X, Y), src.at(x, y), src.at(x, y) + 4);
      if (X > 0 && !this.solid(X, Y - 1) && Y - 1 >= top) src.data.copy(this.data, this.at(X, Y - 1), src.at(x, y), src.at(x, y) + 4);
    }
    return this;
  }
  // 무릎을 굽혀 앉은 앞뒤 모습: 상체를 내려 다리를 덮고, 양옆으로 무릎을 그린다.
  sink(row, dy) {
    const src = this.copy();
    this.erase(0, 0, this.w - 1, row + dy);
    this.arm([40, 47], [33, 50], [36, 57]).arm([48, 47], [55, 50], [52, 57]);
    for (let y = 0; y <= row; y++) for (let x = 0; x < this.w; x++) if (src.solid(x, y)) src.data.copy(this.data, this.at(x, y + dy), src.at(x, y), src.at(x, y) + 4);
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
  // 대각선: 고개와 몸통을 진행 방향으로 돌린 모습. 왼쪽 두 방향은 게임에서 좌우로 뒤집어 쓴다.
  const diagF = f('idle0').slide(42, 14, 51, 21, 2), swayF = f('idle1').slide(43, 14, 52, 21, 2);
  const diagB = back.copy().slide(41, 24, 50, 49, 2);
  [[51, 17], [51, 18], [52, 18], [51, 19], [52, 19], [51, 20]].forEach(([x, y]) => diagB.put(x, y, 'P'));
  const squatB = back.copy().sink(44, 13), squatF = f('idle0').sink(44, 13);
  const fall = f('stance').shift(22, 38, 26, 51, -4).step(27, 43, 46, 5).step(50, 64, 46, 5);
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
    // 대각선 걷기 (오른쪽 아래, 오른쪽 위)
    diagF, diagFA: swayF.copy().stride(46, [43, 52, 6, 0], [35, 42, -5, 4]), diagFB: diagF.copy().stride(46, [43, 52, -8, 4], [35, 42, 10, 0]),
    diagB, diagBA: diagB.copy().stride(50, [43, 52, 5, 4], [35, 42, -4, 0]), diagBB: diagB.copy().stride(50, [35, 42, 11, 4], [43, 52, -7, 0]),
    // 점프와 앉기
    leap: f('walk1').step(47, 58, 44, 6).step(26, 46, 50, 4),
    fall,
    airguard: fall.copy().dagger(36, 38, 27, 34).dagger(55, 38, 64, 34),
    backAir: back.copy().step(35, 43, 48, 6).step(44, 52, 48, 4),
    frontAir: f('idle0').step(35, 42, 48, 6).step(43, 52, 48, 4),
    sneak0: f('crouch').step(28, 39, 51, 2),
    sneak1: f('crouch').breathe(50).step(56, 70, 52, 3),
    squatB, squatBL: squatB.copy().step(30, 43, 52, 2), squatBR: squatB.copy().step(44, 58, 52, 2),
    squatF, squatFL: squatF.copy().step(30, 43, 52, 2), squatFR: squatF.copy().step(44, 58, 52, 2),
  };
}
