// 원본 시트에서 프레임을 골라 배경을 지우고, 게임용 도트로 줄여 한 장(assets/sprites/noir.png)에 모은다.
//   node tools/build_sprites.mjs
// noir_motion_sheet.png 서기, 걷기, 달리기, 대쉬, 점프, 공격, 스킬, 궁극기. 원본 도트 그대로 쓴다 (tools/lift.mjs)
// noir_run_sheet.png    앞, 뒤, 뒤쪽 대각선으로 걷고 달리기
// noir_action_sheet.png 피격
// 프레임 위치와 발밑 기준점은 js/sprites.js 로 함께 나온다.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';
import { cut } from './cut.mjs';
import { lift, split, turn, stack, mirror } from './lift.mjs';
import { PLACES, MOON, isPlain } from './motion.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url)), source = (name) => readPNG(at(`assets/source/noir_${name}_sheet.png`));
const RUN = source('run'), ACTION = source('action'), MOTION = source('motion');

/* ---------- 달리기 시트 ---------- */
const RUN_ROWS = [[24, 164], [194, 334], [367, 504], [533, 664], [684, 825], [856, 994]];
const RUN_COLS = [[50, 200], [205, 370], [380, 545], [550, 725], [730, 895], [896, 1070], [1071, 1230], [1231, 1390], [1391, 1536]];
const run = (id, o = {}) => {
  const [r, c] = id.replace('m', '').split('-').map((n) => n - 1);
  return cut(RUN, { y: RUN_ROWS[r], x: RUN_COLS[c], pitch: 1.92, flip: id.endsWith('m'), ...o });
};

/* ---------- 동작 시트: 행마다 도트 크기(pitch), 바닥선, 프레임별 [왼쪽, 오른쪽, 머리 가운데] ---------- */
const ROWS = {
  hit: { y: [928, 1001], ground: 1001, pitch: 1.27, x: [[186, 252, 219], [335, 386, 363], [457, 530, 507], [610, 679, 641], [747, 821, 775], [870, 944, 907], [1004, 1080, 1035], [1142, 1233, 1190], [1290, 1377, 1334]] },
};
const act = (row, n, o = {}) => {
  const { x, ...r } = ROWS[row], [a, b, head] = x[n - 1];
  return cut(ACTION, { ...r, x: [a, b], head, ...o });
};

/* ---------- 모션 시트: 자리는 tools/motion.mjs 에 있고, 원본 크기와 색 그대로 쓴다 ---------- */
const shots = {}, parts = {};
const shot = (name) => (shots[name] ??= (([x0, x1, y0, y1, x, y, ...without]) => lift(MOTION, { box: [x0, x1, y0, y1], foot: [x, y], without, plain: isPlain(name), full: name === 'u2' ? [MOON] : [] }))(PLACES[name]));
const part = (name) => (parts[name] ??= split(shot(name)));
/* 프레임 적는 법
   a17        시트의 그림 그대로        ~a17      좌우 뒤집기
   a17@D      그림의 베기만 그 방향으로 돌리고 몸은 그대로
   s16+a17@F  s16 의 몸에 a17 의 베기를 돌려서 겹치기. 뒤쪽으로 나가는 베기는 몸 뒤에 놓는다
   i23+a210   이펙트를 돌리지 않고 겹치기, a211^ 이면 뒤쪽(위)으로 옮겨서       run:2-1  달리기 시트 */
const TURN = { D: [40, 0.86], F: [90, 0.72], U: [-40, 0.86, 14], B: [-90, 0.72, 32] };
const made = {};
const frame = (key) => (made[key] ??= (() => {
  if (key.startsWith('run:')) return run(key.slice(4));
  const [body, fx] = key.split('+');
  if (fx) {
    const up = fx.endsWith('^'), [name, face] = fx.replace('^', '').split('@'), raw = part(name).fx, e = face ? turn(raw, ...TURN[face]) : up ? { ...raw, ay: raw.ay + 30 } : raw, b = frame(body);
    return !face || 'UB'.includes(face) ? stack(e, b) : stack(b, e);
  }
  if (key[0] === '~') return mirror(frame(key.slice(1)));
  const [name, face] = key.split('@');
  return face ? stack(part(name).body, turn(part(name).fx, ...TURN[face])) : shot(name);
})());

/* ---------- 게임에서 쓰는 프레임 ----------
   이름 뒤의 글자는 바라보는 방향이다. S 옆, D 앞쪽 대각선, F 앞, U 뒤쪽 대각선, B 뒤.
   모두 오른쪽을 보게 맞추고 왼쪽은 게임에서 뒤집어 그린다. */
const frames = {};
const add = (name, list) => list.forEach((f, n) => { frames[name + n] = typeof f === 'string' ? frame(f) : f; });
add('idleF', ['i12', 'i13', 'i14', 'i18']); add('idleD', ['i15']); add('idleS', ['i25']); add('idleU', ['~i27']); add('idleB', ['i23', 'i24']);
add('walkS', ['w14', 'w15', 'w17', 'w18']); add('walkD', ['w12', 'w13', 'w22', 'w23']);
add('walkF', ['1-1m', '1-3', '1-1', '1-3m'].map((id) => run(id))); add('walkB', ['2-1', '2-3', '2-1m', '2-3m'].map((id) => run(id))); add('walkU', ['2-9', '2-6', '2-9', '2-7'].map((id) => run(id)));
add('runS', ['w24', 'w25', 'w26', 'w27', 'w28', 'w29']); add('runD', ['w24', 'w25', 'w26', 'w27', 'w28', 'w29']);
// 앞과 뒤 달리기는 두 걸음이 한 바퀴다. lift 는 두 발이 뜬 높이.
add('runF', ['1-1m', '1-3', '1-2', '1-1', '1-3m', '1-2m'].map((id) => run(id)));
add('runB', ['2-1', '2-3', '2-4', '2-1m', '2-3m', '2-2'].map((id) => run(id)));
add('runU', ['2-9', '2-6', '2-7', '2-8'].map((id, n) => run(id, { dx: 2, lift: n === 3 ? 2 : 0 })));
for (const n of [3, 4, 8, 9]) frames['hit' + n] = act('hit', n);

// 공격, 스킬, 회피, 점프. 옆은 시트에 그려진 순서 그대로이고, 나머지 방향은 같은 시트의 몸에 같은 베기를 돌려 붙인다.
// 넘기는 시각은 js/actors.js 의 ACTIONS 에 있다.
const MOTIONS = {
  atk1: { S: ['a11', 'a12', 'a13', 'a19'], D: ['a11', 'a12', 'a12+a13@D', 'a19'], F: ['i21', 'j2', 's16+a13@F', 'i28'], U: ['i22', 'i27', '~i27+a13@U', '~i27'], B: ['i22', 'i27', '~i27+a13@B', 'i24'] },
  atk2: { S: ['a14', 'a15', 'a16', 'a19'], D: ['a14', 'a15@D', 'a16', 'a19'], F: ['~i21', '~s16+a15@F', '~j2+a16', '~i28'], U: ['~i27', 'i27+a15@U', 'i22+a16', '~i27'], B: ['~i27', 'i27+a15@B', 'i22+a16', 'i24'] },
  atk3: { S: ['a12', 'a17', 'a18', 'a19'], D: ['a12', 'a17@D', 'a18@D', 'a19'], F: ['j2', 's16+a17@F', 's16+a18@F', 'i28'], U: ['i27', '~i27+a17@U', '~i27+a18@U', '~i27'], B: ['i27', '~i27+a17@B', 'i27+a18@B', 'i24'] },
  atk4: { S: ['a110', 'a111', 'a112', 'a19'], D: ['a110@D', 'a111', 'a112', 'a19'], F: ['s16+a110@F', 'w21', 'w11+a112', 'i28'], U: ['~i27+a110@U', 'i22', '~i27+a112@U', '~i27'], B: ['i23+a110@B', 'i22', 'i27+a112@B', 'i24'] },
  atk5: { S: ['a21', 'a22', 'a23', 'a24', 'a19'], D: ['a21', 'a22@D', 'a23@D', 'a24@D', 'a19'], F: ['w21', 'i21+a22@F', 's16+a23@F', 's16+a24@F', 'i28'], U: ['i27', '~i27+a22@U', '~i27+a23@U', 'i27+a24@U', '~i27'], B: ['i27', '~i27+a22@B', '~i27+a23@B', 'i27+a24@B', 'i24'] },
  atk6: {
    S: ['a25', 'a26', 'a27', 'a28', 'a29', 'a210', 'a211', 'a19'], D: ['a25', 'a26@D', 'a27@D', 'a28', 'a29', 'a210', 'a211', 'a19'], F: ['s16', 's16+a26@F', '~s16+a27@F', 'j2', 'a29', 'a210', 'a211', 'i28'],
    U: ['i27', '~i27+a26@U', 'i27+a27@U', '~i27', 'i22+a29', 'i23+a210', 'i23+a211^', '~i27'], B: ['i27', '~i27+a26@B', 'i27+a27@B', '~i27', 'i22+a29', 'i23+a210', 'i23+a211^', 'i24'],
  },
  skill1: {
    S: ['a111', 's11', 's12', 'd4', 's13', 's18', 's110', 's111', 'a19'], D: ['a111', 's11@D', 's12@D', 'd2', 's13', 's18@D', 's110@D', 's16', 'a19'], F: ['w21', 'j2+s11@F', 'run:1-3', 'run:1-1', 's13', 's16+s18@F', '~s16+s110@F', 's16', 'i28'],
    U: ['i22', '~i27+s11@U', 'run:2-6', 'run:2-8', '~i27+s13', '~i27+s18@U', 'i27+s110@U', '~i27', '~i27'], B: ['i23', 'i22+s11@B', 'run:2-3', 'run:2-4', 'i23+s13', '~i27+s18@B', 'i27+s110@B', 'i22', 'i24'],
  },
  skill2: { S: ['s21', 's22', 's24', 's210', 'a19'], D: ['s21', 's22', 's24', 's210', 'a19'], F: ['s21', 's22', 'a210', 's210', 'i28'], U: ['i27', 'i22+s22', 'i23+a210', '~i27+s210', '~i27'], B: ['i27', 'i22+s22', 'i23+a210', 'i22+s210', 'i24'] },
  ult: {
    S: ['u1', 'u2', 'd4', 'u3', 'u4', 'u5', 'u6', 'u7', 's19', 'i15'], D: ['u1', 'u2', 'd2', 'u3', 'u4', 'u5', 'u6', 'u7', 's19', 'i15'], F: ['u1', 'u2', 'run:1-3', 'u3', 'u4', 'u5', 'u6', 'u7', 's19', 'i12'],
    U: ['u1', 'u2', 'run:2-6', 'u3', 'u4', 'u5', 'u6', 'u7', 's19', '~i27'], B: ['u1', 'u2', 'run:2-3', 'u3', 'u4', 'u5', 'u6', 'u7', 's19', 'i23'],
  },
  dodge: { S: ['d1', 'd2', 'd3', 'd4', 'd5'], D: ['d1', 'd2', 'd3', 'd4', 'd5'], F: ['w21', 'run:1-3', 'run:1-1', 'run:1-3m', 'i28'], U: ['i22', 'run:2-6', 'run:2-8', 'run:2-6', '~i27'], B: ['i23', 'run:2-3', 'run:2-4', 'run:2-3m', 'i24'] },
  airAtk: { S: ['j4', 'j3', 'j1', 'j5'], D: ['j4', 'j3@D', 'j1', 'j5'], F: ['i21', 's16+j3@F', 'j2', 'i21'], U: ['i27', '~i27+j3@U', '~i27', 'i22'], B: ['i27', '~i27+j3@B', '~i27', 'i22'] },
  air: { S: ['j1', 'j5'], D: ['j1', 'j5'], F: ['j2', 'i21'], U: ['~i27', 'i22'], B: ['i27', 'i22'] },
  turn: { '': ['s22', 's23', 's14', 's25', 's26', 's27', 's28', 's29'] }, // 흑야. 스킬 둘째 줄의 순서
  storm: { '': ['u4', 's14', 's26', 's22', 's28', 's29', 'u1', 's26'] }, // 혈월의 회전
};
for (const [name, faces] of Object.entries(MOTIONS)) for (const [face, list] of Object.entries(faces)) add(name + face, list);
frames.land = shot('j6'); frames.spike = shot('s17');

// 기술 칸 그림. 같은 동작을 칸 높이에 맞춰 작게 줄인다.
const icon = (x, y, pitch) => cut(MOTION, { x, y, pitch, head: (x[0] + x[1]) / 2, fx: true });
frames.icon_attack = icon([780, 912], [365, 462], 2.7); frames.icon_skill1 = icon([600, 742], [236, 322], 2.7); frames.icon_skill2 = icon([626, 788], [712, 800], 2.7);
frames.icon_dodge = icon([60, 159], [238, 322], 2.3); frames.icon_ult = icon([240, 392], [834, 960], 3.7);

/* ---------- 한 장으로 모으기. 같은 그림은 한 번만 넣고, 게임에서 외곽선을 두를 자리를 프레임마다 1도트씩 남긴다. ---------- */
const W = 2048, place = new Map(), unique = [...new Set(Object.values(frames))].sort((a, b) => b.h - a.h);
let x = 0, y = 0, rowH = 0;
for (const f of unique) {
  if (x + f.w + 2 > W) { x = 0; y += rowH; rowH = 0; }
  place.set(f, [x, y, f.w + 2, f.h + 2, f.ax + 1, f.ay + 1]); x += f.w + 2; rowH = Math.max(rowH, f.h + 2);
}
const sheet = { w: W, h: y + rowH, data: Buffer.alloc(W * (y + rowH) * 4) };
for (const f of unique) {
  const [px, py] = place.get(f);
  for (let j = 0; j < f.h; j++) f.data.copy(sheet.data, ((py + 1 + j) * W + px + 1) * 4, j * f.w * 4, (j + 1) * f.w * 4);
}
writePNG(at('assets/sprites/noir.png'), sheet);
writeFileSync(at('js/sprites.js'), `'use strict';\n// tools/build_sprites.mjs 가 만든 파일입니다. 이름: [x, y, 너비, 높이, 발밑 기준점 x, y]\nconst SPRITES = {\n${Object.entries(frames).map(([n, f]) => `  ${n}: [${place.get(f).join(', ')}],`).join('\n')}\n};\n`);
console.log(sheet.w + 'x' + sheet.h, unique.length + '장', Object.keys(frames).length + '프레임');
