// 여덟 방향 동작 시트 묶음(128×128 칸, 8열 8행)을 캐릭터마다 한 장(assets/sprites/이름.png)으로 모은다.
//   node tools/build_cast.mjs <여덟 방향 시트 폴더> <옆모습 원화 폴더> <방향별 원화 폴더> <Yuri의 걷기, 뛰기 시트.png>
// 캐릭터마다 첫 폴더에는 idle_8directions.png, atlases/walk_8directions.png 가(밝기와 선 자리를 재는 데만 쓴다), 둘째 폴더에는 original_part1.png, original_part2.png 가,
// 셋째 폴더에는 directions/S, SE, NE, N 의 original_8x5.png 가 있어야 한다.
// 평타, 스킬, 궁극기는 원화를 tools/motions.mjs 로 손질해서 방향마다 제 그림을 쓴다.
// 걷기, 뛰기, 대시는 tools/steps.mjs 가 만든다: Yuri는 받은 시트, 다른 캐릭터는 평타 그림의 몸에 다리를 새로 그린 것. 서 있는 그림은 평타의 선 자세다.
// 왼쪽을 보는 세 방향은 오른쪽을 뒤집은 것이다. 이펙트는 게임에서 얹는다.
// 날아가고 눕는 그림은 묶음에 없어서 서 있는 그림을 돌려서 만든다. 프레임 위치는 js/cast.js 로 나온다.
import path from 'node:path';
import { readPNG } from './png.mjs';
import { AX, AY, C, ROW, cell, mirror, pack, saveCast, trim, turned } from './sheet.mjs';
import { motions, views } from './motions.mjs';
import { drawn, steps } from './steps.mjs';

const [, , src, art, eight, sheet] = process.argv;
if (!sheet) { console.error('사용법: node tools/build_cast.mjs <여덟 방향 시트 폴더> <옆모습 원화 폴더> <방향별 원화 폴더> <Yuri의 걷기, 뛰기 시트.png>'); process.exit(1); }
const NAMES = ['YURI', 'NIX', 'ALICE', 'ZERO', 'EVA', 'FROST', 'THORN'];
const VIEWS = [null, 'SE', 'S', null, null, null, 'N', 'NE'], FLIP = { 3: 1, 4: 0, 5: 7 }; // 방향마다 원화 폴더의 이름, 왼쪽은 뒤집어 쓸 방향
const ACTS = [['idle', 1], ['walk', 8], ['run', 8], ['dash', 4], ['basic', 8], ['skill1', 8], ['skill2', 8], ['skill3', 8], ['ult', 8]]; // 동작과 장 수

const meta = {};
for (const NAME of NAMES) {
  const id = NAME.toLowerCase(), index = {}, put = (key, f) => (index[key] ||= []).push(f);
  const still = {}, moves = {}, stand = readPNG(path.join(src, NAME, 'idle_8directions.png')), old = readPNG(path.join(src, NAME, 'atlases/walk_8directions.png'));
  const walk = (d) => { const l = []; for (let k = 0; k < 8; k++) for (const v of cell(old, k, ROW[d])) if (v) l.push([v & 255, (v >> 8) & 255, (v >> 16) & 255]); return l; };
  for (const d of [0, 1, 2, 6, 7]) moves[d] = VIEWS[d] ? views(eight, NAME, VIEWS[d], walk(d), cell(stand, ROW[d], 0)) : motions(art, NAME, walk(d));
  if (NAME === 'YURI') { // 받은 시트는 여덟 방향이 모두 따로 그려져 있다
    const colours = [0, 1, 2, 6, 7].flatMap((d) => [0, 1, 6, 7].flatMap((k) => [...moves[d]['basic' + k]].filter(Boolean).map((v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255])));
    drawn(sheet, colours).forEach((l, d) => { moves[d] = { ...(moves[d] || Object.fromEntries(Object.entries(moves[FLIP[d]]).map(([k, f]) => [k, mirror(f)]))), ...l }; moves[d].idle0 = moves[d].basic7; });
  } else for (const d of [0, 1, 2, 6, 7]) Object.assign(moves[d], steps(NAME, moves[d], d));
  for (const d in FLIP) moves[d] ||= Object.fromEntries(Object.entries(moves[FLIP[d]]).map(([k, f]) => [k, mirror(f)]));
  for (const [act, n] of ACTS) for (let d = 0; d < 8; d++) for (let k = 0; k < n; k++) { const f = trim(moves[d][act + k], C, C, AX, AY); if (act === 'idle') still[d] = f; put(act, f); }
  // 도는 그림 열두 장씩(30도마다 시계 반대 방향), 오른쪽을 볼 때와 왼쪽을 볼 때. 기준점은 몸 한가운데에서 26도트 아래
  for (const [d, way] of [[0, -1], [4, 1]]) for (let k = 0; k < 12; k++) { const f = still[d], r = turned(f, way * k * 30, f.ax, f.ay - 25); put('rot', trim(r.px, r.R * 2, r.R * 2, r.R, r.R + 26)); }
  for (const k of [3, 15]) { const f = index.rot[k]; put('down', { ...f, ay: f.h - 3 }); } // 누운 그림은 등이 바닥에 닿는다
  meta[id] = pack(id, index);
}
saveCast(meta);
