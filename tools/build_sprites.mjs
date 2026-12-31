// 원본 시트 두 장에서 프레임을 골라 배경을 지우고, 게임용 도트로 줄여 한 장(assets/sprites/noir.png)에 모은다.
//   node tools/build_sprites.mjs
// noir_run_sheet.png    달리기와 뒷모습 (9열 6행, 검은 배경)
// noir_action_sheet.png 서기, 걷기, 대쉬, 공격, 스킬, 피격과 이펙트 (행마다 이름표, 검은 배경)
// 프레임 위치와 발밑 기준점은 js/sprites.js 로 함께 나온다.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';
import { cut } from './cut.mjs';

const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
const RUN = readPNG(at('assets/source/noir_run_sheet.png')), ACTION = readPNG(at('assets/source/noir_action_sheet.png')), ULT = readPNG(at('assets/source/noir_ultimate.png'));

/* ---------- 달리기 시트 ---------- */
const RUN_ROWS = [[24, 164], [194, 334], [367, 504], [533, 664], [684, 825], [856, 994]];
const RUN_COLS = [[50, 200], [205, 370], [380, 545], [550, 725], [730, 895], [896, 1070], [1071, 1230], [1231, 1390], [1391, 1536]];
const run = (id, o = {}) => {
  const [r, c] = id.replace('m', '').split('-').map((n) => n - 1);
  return cut(RUN, { y: RUN_ROWS[r], x: RUN_COLS[c], pitch: 2.3, flip: id.endsWith('m'), ...o });
};

/* ---------- 동작 시트: 행마다 도트 크기(pitch), 바닥선, 프레임별 [왼쪽, 오른쪽, 머리 가운데] ---------- */
const ROWS = {
  idle: { y: [22, 119], ground: 118, pitch: 1.89, x: [[188, 250, 221], [332, 390, 363], [473, 539, 513], [621, 682, 657], [749, 818, 790], [874, 944, 918], [988, 1072, 1047], [1114, 1191, 1166], [1230, 1312, 1288], [1355, 1435, 1410]] },
  walk: { y: [148, 243], ground: 243, pitch: 1.8, x: [[180, 255, 221], [323, 399, 363], [464, 544, 511], [608, 689, 661], [751, 821, 796], [878, 954, 929], [994, 1080, 1056], [1117, 1196, 1171], [1234, 1333, 1308], [1371, 1455, 1430]] },
  jog: { y: [273, 362], ground: 361, pitch: 1.76, x: [[173, 257, 222], [322, 396, 364], [468, 540, 515], [614, 685, 660], [758, 826, 802], [872, 953, 929], [999, 1083, 1058], [1117, 1206, 1181], [1238, 1338, 1314], [1374, 1458, 1433]] },
  dash: { y: [393, 471], ground: 471, pitch: 1.71, fx: true, x: [[161, 262, 239], [303, 404, 376], [448, 548, 524], [592, 689, 661], [734, 832, 807], [868, 968, 941], [994, 1116, 1089], [1139, 1285, 1256], [1297, 1476, 1452]] },
  slash: { y: [503, 594], ground: 594, pitch: 1.71, fx: true, x: [[173, 273, 220], [308, 439, 359], [470, 563, 512], [606, 724, 651], [747, 859, 796], [883, 992, 930], [1036, 1140, 1079], [1174, 1361, 1265], [1379, 1490, 1426]] },
  spin: { y: [622, 703], ground: 703, pitch: 1.67, fx: true, x: [[156, 273, 220], [307, 421, 345], [448, 579, 514], [596, 720, 656], [742, 869, 793], [882, 993, 942], [1011, 1136, 1079], [1181, 1309, 1258], [1352, 1494, 1425]] },
  rush: { y: [731, 796], ground: 796, pitch: 1.58, fx: true, x: [[177, 265, 242], [314, 410, 387], [474, 565, 513], [599, 698, 675], [760, 889, 867], [944, 1191, 1058], [1221, 1508, 1406]] },
  aerial: { y: [809, 910], ground: 0, pitch: 1.62, fx: true, x: [[192, 257, 221], [329, 402, 368], [463, 534, 511], [610, 673, 649], [745, 816, 792], [878, 974, 917], [1010, 1072, 1048], [1158, 1242, 1189], [1288, 1349, 1324], [1399, 1485, 1446]] },
  hit: { y: [928, 1001], ground: 1001, pitch: 1.53, x: [[186, 252, 219], [335, 386, 363], [457, 530, 507], [610, 679, 641], [747, 821, 775], [870, 944, 907], [1004, 1080, 1035], [1142, 1233, 1190], [1290, 1377, 1334]] },
};
const act = (row, n, o = {}) => {
  const { x, ...r } = ROWS[row], [a, b, head] = x[n - 1];
  return cut(ACTION, { ...r, x: [a, b], head, ...o });
};

/* ---------- 궁극기 혈월: 화면을 찍은 그림이라 글자가 겹친 11번째와 15번째 프레임은 쓰지 않는다. [왼쪽, 오른쪽, 위, 바닥, 머리 가운데] ---------- */
const ult = ([x0, x1, y0, ground, head], y1) => cut(ULT, { x: [x0, x1], y: [y0, y1], ground, head, pitch: 2.1, fx: true });
const ULT_FRAMES = [
  [90, 195, 10, 137, 147], [258, 396, 30, 135, 341], [404, 558, 30, 140, 519], [590, 798, 0, 138, 708], [812, 1002, 0, 139, 903],
  [50, 232, 185, 327, 167], [238, 424, 185, 338, 348], [428, 612, 166, 343, 541], [614, 812, 166, 345, 727], [818, 1004, 166, 343, 917],
  null, [252, 450, 395, 540, 379], [495, 592, 415, 537, 548], [670, 772, 415, 536, 730],
];

/* ---------- 게임에서 쓰는 프레임 ----------
   S 옆, F 앞, B 뒤, D 앞쪽 대각선, U 뒤쪽 대각선. 모두 오른쪽을 보게 맞추고 왼쪽은 게임에서 뒤집어 그린다.
   달리기 시트의 id 는 '행-열', 뒤에 m 이 붙으면 좌우로 뒤집는다. */
const frames = {
  idleF: act('idle', 1), idleS0: act('idle', 9), idleS1: act('idle', 10), idleD: act('idle', 4), idleB: run('2-3'), idleU: run('2-9'),
};
const add = (name, list) => list.forEach((f, n) => { frames[name + n] = f; });
add('walkS', [act('walk', 6), act('walk', 8), act('walk', 10), act('walk', 7)]);
add('walkD', [act('jog', 1), act('walk', 3), act('jog', 5), act('walk', 4)]);
add('walkF', [run('1-1m', { pitch: 2.42 }), run('1-3', { pitch: 2.28 }), run('1-1', { pitch: 2.42 }), run('1-3m', { pitch: 2.28 })]);
add('walkB', [run('2-1'), run('2-3'), run('2-1m'), run('2-3m')]);
add('walkU', [run('2-9'), run('2-6'), run('2-9'), run('2-7')]);
// 옆과 대각선 달리기는 한 걸음, 앞과 뒤는 두 걸음이 한 바퀴다. lift 는 두 발이 뜬 높이.
add('runS', ['4-6m', '4-4m', '3-7m', '3-6m', '3-5m', '5-4m'].map((id, n) => run(id, { dx: 5, lift: n === 5 ? 3 : 0 })));
add('runD', ['6-7', '6-8', '6-3m', '6-4m', '6-5m', '6-6m'].map((id, n) => run(id, { dx: 3, lift: n === 5 ? 2 : 0 })));
add('runF', ['1-1m', '1-3', '1-2', '1-1', '1-3m', '1-2m'].map((id) => run(id)));
add('runB', ['2-1', '2-3', '2-4', '2-1m', '2-3m', '2-2'].map((id) => run(id)));
add('runU', ['2-9', '2-6', '2-7', '2-8'].map((id, n) => run(id, { dx: 2, lift: n === 3 ? 2 : 0 })));
const use = { dash: [2, 7, 8, 9], slash: [1, 2, 3, 4, 5, 6, 7, 8, 9], spin: [1, 2, 3, 4, 5, 6, 7, 8, 9], rush: [1, 2, 3, 4, 5, 6, 7], aerial: [1, 4, 5, 6, 8, 9, 10], hit: [3, 4, 8, 9] };
for (const [row, list] of Object.entries(use)) for (const n of list) frames[row + n] = act(row, n, row === 'dash' || row === 'rush' ? { dx: 8 } : {});
ULT_FRAMES.forEach((f, n) => { if (f) frames['ult' + (n + 1)] = ult(f, n < 5 ? 150 : n < 10 ? 372 : 548); });

// 기술 칸 그림. 같은 동작을 칸 높이에 맞춰 작게 줄인다.
const icon = (row, a, b, pitch) => cut(ACTION, { ...ROWS[row], x: [a, b], pitch, head: (a + b) / 2, ground: 0, fx: true });
frames.icon_attack = icon('slash', 883, 992, 3.05); frames.icon_skill1 = icon('rush', 1098, 1191, 2.5); frames.icon_skill2 = icon('spin', 1011, 1136, 2.8);
frames.icon_dodge = icon('dash', 1168, 1285, 2.6);
frames.icon_ult = cut(ULT, { x: [614, 812], y: [215, 355], pitch: 4.6, head: 713, fx: true });

/* ---------- 한 장으로 모으기. 게임에서 외곽선을 두를 자리를 프레임마다 1도트씩 남긴다. ---------- */
const W = 1024;
let x = 0, y = 0, rowH = 0;
const place = {};
for (const [name, f] of Object.entries(frames).sort((a, b) => b[1].h - a[1].h)) {
  if (x + f.w + 2 > W) { x = 0; y += rowH; rowH = 0; }
  place[name] = [x, y, f.w + 2, f.h + 2, f.ax + 1, f.ay + 1]; x += f.w + 2; rowH = Math.max(rowH, f.h + 2);
}
const sheet = { w: W, h: y + rowH, data: Buffer.alloc(W * (y + rowH) * 4) };
for (const [name, f] of Object.entries(frames)) {
  const [px, py] = place[name];
  for (let j = 0; j < f.h; j++) f.data.copy(sheet.data, ((py + 1 + j) * W + px + 1) * 4, j * f.w * 4, (j + 1) * f.w * 4);
}
writePNG(at('assets/sprites/noir.png'), sheet);
writeFileSync(at('js/sprites.js'), `'use strict';\n// tools/build_sprites.mjs 가 만든 파일입니다. 이름: [x, y, 너비, 높이, 발밑 기준점 x, y]\nconst SPRITES = {\n${Object.keys(frames).map((n) => `  ${n}: [${place[n].join(', ')}],`).join('\n')}\n};\n`);
console.log(sheet.w + 'x' + sheet.h, Object.keys(frames).length + '프레임');
