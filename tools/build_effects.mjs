// 이펙트 원본을 게임용 시트로 바꾼다.
//   node tools/build_effects.mjs <pixelfx 저장소 폴더> [Leira 에서 "게임용 저장 (ZIP)" 으로 내보내 압축을 푼 폴더] [--only=이름,이름]
// pixelfx.io 이펙트는 저장소(https://github.com/patch-gg/pixelfx 를 받은 폴더)의 render.mjs 로 필요한 것만 그려서 쓴다. 넘기지 않은 쪽은 지금 시트를 그대로 둔다.
// 프레임을 고르고, 반투명은 디더링으로 바꾸고, 필요하면 게임 색으로 다시 칠하고, 방향이 있는 이펙트는 다섯 방향 프레임을 만든다.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readPNG, writePNG } from './png.mjs';

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(','); // 적은 이펙트만 새로 만들고 나머지는 지금 시트를 그대로 둔다
const args = process.argv.slice(2).filter((a) => !a.startsWith('--')), repo = args.find((d) => fs.existsSync(path.join(d, 'tools/render.mjs'))), leira = args.find((d) => d !== repo);
if (!args.length) { console.error('사용법: node tools/build_effects.mjs <pixelfx 저장소 폴더> [Leira 내보내기 폴더]'); process.exit(1); }
const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));

const MOON = ['#1a1230', '#40366a', '#6a65a0', '#aeb2dc', '#e6e8ff', '#ffffff'];
const BLOOD = ['#240813', '#5a0f2a', '#a81c40', '#e63a5e', '#ffb3b8', '#ffffff'];
const EDGE = ['#2a0a18', '#7a1636', '#dc2a50', '#f3bccb', '#ffffff', '#ffffff']; // 캐릭터 시트의 베기와 같은 색: 흰 날, 붉은 꼬리
const REDMOON = ['#b01c3c', '#dc2a50', '#ff6a6a', '#ffb3b8', '#ffffff'];
// 기둥은 밝은 곳이 넓어서 단계를 잘게 나눠야 한가운데만 희게 남는다.
const COLUMN_RED = ['#240813', '#3d0c20', '#5a0f2a', '#7a1636', '#a81c40', '#c8244a', '#e63a5e', '#ff5f7a', '#ff93a2', '#ffe3e6'];
const COLUMN_VIOLET = ['#160d2b', '#251549', '#3b2170', '#4f2c96', '#6236b0', '#7440c4', '#8b55dc', '#a474f2', '#c4a0fa', '#f0e6ff'];
// 새 캐릭터들의 색. 원본 시트에 그려진 이펙트의 색에 맞췄다
const PLUM = ['#24123a', '#532c7c', '#9455c8', '#cb94f4', '#f0d8ff', '#ffffff']; // 유리
const NEON = ['#220a38', '#5f1698', '#b82ce4', '#ff62f0', '#ffc4fa', '#ffffff']; // 닉스
const ROSE = ['#3c0e28', '#8e2056', '#e2528e', '#ff90be', '#ffd8e6', '#fffaf2']; // 앨리스
const SCAR = ['#1c0408', '#610b16', '#bc1624', '#ff3c3c', '#ffa088', '#fff2ea']; // 제로
const HEX = ['#150b34', '#36198c', '#6d3cea', '#a274ff', '#dcc8ff', '#ffffff']; // 이브
const ICE = ['#0d2046', '#1d4f9a', '#3c94e4', '#88d0ff', '#d4f2ff', '#ffffff']; // 프로스트
const VENOM = ['#0d2212', '#205428', '#3f9e36', '#8adf4a', '#d8fa94', '#fdfff2']; // 쏜
const SILVER = ['#14122e', '#3c3d74', '#8a92cc', '#d3daf8', '#ffffff']; // 팽
const CORONA = ['#2a1208', '#7a3410', '#e07a1c', '#ffc24a', '#fff0b8', '#ffffff']; // 팽의 월식
const GORE = ['#26060c', '#6a0c1c', '#c81c34', '#ff5a66', '#ffc4c0', '#ffffff']; // 팽이 빼앗는 피
const ROCK = ['#1a1822', '#35333f', '#565462', '#7f7d8c', '#aeacba', '#e2e0ea']; // 그래닛
const SMOKE = ['#2c2148', '#443668', '#5c4d86', '#7a6ba6', '#a294c8'];
const COLUMN = { id: 'fire/flame-pillar', list: [15, 17, 19, 21, 24, 28, 33, 40, 66, 70, 74, 80, 100, 118, 130], fps: 24, min: 0.45 };

// from~to: 원본 프레임 범위, step: 건너뛰기, list: 프레임을 직접 고를 때, fps: 게임에서의 속도
// min: 이보다 옅은 빛 번짐은 버린다, gain: 어두운 원본의 밝기를 끌어올린다, opts: 원본에 넘기는 설정(글자, 색)
// below: 바닥에서 이 높이까지만 쓴다, above: 바닥에서 이 높이 위만 쓰고 그 높이를 기준점으로 삼는다, at: 기준점을 앞으로 옮길 거리
// crop: [왼쪽, 오른쪽, 기울기] 기준점에서 잰 이 폭만 쓴다. 기울기는 한 도트 올라갈 때마다 오른쪽으로 옮길 도트 수. 줄지어 솟는 것에서 하나만 떼어 낼 때 쓴다
// turn: 방향이 있는 이펙트. 발밑에서 본 회전 중심이고, flat 은 원본이 이미 바닥에 누운 만큼의 세로 비율
const LIST = [
  { name: 'smoke', id: 'pfx-blasts/dym-cienia', from: 14, to: 104, step: 6, fps: 28, ramp: SMOKE, gain: 3.2 }, // Leira PixelFX
  // 여기부터 pixelfx.io. 공격과 스킬
  { name: 'slash', id: 'melee/sword-slash', from: 1, to: 10, fps: 34, ramp: EDGE, min: 0.35, turn: [0, -28] },
  { name: 'reap', id: 'melee/scythe-reap', list: [5, 6, 7, 8, 10, 12, 18, 23, 25, 27, 29, 31], fps: 44, ramp: EDGE, min: 0.35, turn: [0, -22], flat: 0.5 },
  { name: 'claw', id: 'melee/claw-swipe', from: 1, to: 12, fps: 36, ramp: BLOOD, min: 0.35, turn: [0, -20] },
  { name: 'thrust', id: 'melee/thrust', from: 1, to: 13, fps: 36, ramp: EDGE, min: 0.35, turn: [0, -20] },
  { name: 'cleave', id: 'melee/heavy-cleave', list: [8, 9, 10, 10, 10], fps: 34, ramp: BLOOD, min: 0.4, turn: [0, -28] }, // 내려치는 초승달
  { name: 'crash', id: 'melee/heavy-cleave', from: 11, to: 25, fps: 34, ramp: BLOOD, min: 0.4, below: 36, at: 34 }, // 바닥에 꽂히는 순간
  { name: 'cross', id: 'melee/double-slash', from: 0, to: 21, fps: 34, ramp: EDGE, min: 0.35, turn: [0, -36] },
  { name: 'hit', id: 'impacts/hit-spark', from: 0, to: 13, fps: 36, ramp: MOON, min: 0.35 },
  { name: 'crit', id: 'impacts/crit-hit', from: 0, to: 20, fps: 34, ramp: BLOOD, min: 0.35 },
  { name: 'spin', id: 'melee/spin-slash', from: 1, to: 15, fps: 40, ramp: EDGE, min: 0.35 },
  { name: 'slam', id: 'impacts/ground-slam', from: 2, to: 38, step: 2, fps: 28, ramp: BLOOD, min: 0.4 },
  { name: 'ring', id: 'fire/fire-ring', from: 10, to: 50, step: 2, fps: 34, ramp: BLOOD, min: 0.4 },
  { name: 'hole', id: 'shadow/black-hole', from: 0, to: 46, step: 2, fps: 24, min: 0.35 },
  { name: 'moon', id: 'shadow/eclipse', from: 0, to: 58, step: 2, fps: 15, ramp: REDMOON, min: 0.45 },
  { name: 'pillar', ...COLUMN, ramp: COLUMN_RED },
  { name: 'pillar2', ...COLUMN, ramp: COLUMN_VIOLET },
  { name: 'blink', id: 'arcane/blink-out', from: 18, to: 32, fps: 32, min: 0.35 },
  { name: 'shade', id: 'shadow/shadow-flames', from: 0, to: 68, step: 4, fps: 18, min: 0.4 },
  { name: 'land', id: 'impacts/heavy-landing', from: 0, to: 30, step: 2, fps: 30, ramp: SMOKE, gain: 1.6, min: 0.3 },
  { name: 'clock', id: 'arcane/time-stop', from: 4, to: 100, step: 4, fps: 26, min: 0.35 },
  { name: 'portal', id: 'spawn/spawn-portal', from: 0, to: 100, step: 4, fps: 28, ramp: BLOOD, min: 0.3 },
  // 맵과 경기 진행
  { name: 'flame', id: 'fire/brazier', from: 0, to: 88, step: 4, fps: 14, min: 0.45, above: 26 },
  { name: 'drop', id: 'spawn/respawn-beam', list: [6, 8, 10, 12, 14, 16, 18, 20, 22, 46, 48, 50, 53, 56, 60], fps: 24, ramp: MOON, min: 0.3, gain: 1.2 },
  { name: 'doom', id: 'shadow/dark-explosion', from: 0, to: 93, step: 3, fps: 32, ramp: BLOOD, min: 0.3 },
];
// 일곱 캐릭터의 공격과 스킬. 이름은 '캐릭터_이펙트' 가 된다. own: 원본 색을 그대로 쓴다
// 캐릭터끼리 같은 이펙트를 색만 바꿔 쓰지 않는다. 누가 쓰는 기술인지 모양만 보고도 알 수 있어야 한다
const HIT = { id: 'impacts/hit-spark', from: 0, to: 13, fps: 36, min: 0.5 };
for (const [who, ramp, list] of [
  ['yuri', PLUM, { hit: HIT,
    slash: { id: 'melee/sword-slash', from: 1, to: 10, fps: 34, min: 0.35, turn: [0, -28] },
    spin: { id: 'melee/spin-slash', from: 1, to: 15, fps: 40, min: 0.35 },
    flurry: { id: 'melee/dagger-flurry', from: 1, to: 24, fps: 42, min: 0.55, turn: [0, -26] },
    petals: { id: 'nature/leaf-storm', from: 0, to: 69, step: 3, fps: 22, min: 0.35, gain: 1.5 },
    bloom: { id: 'holy/feather-burst', from: 2, to: 62, step: 3, fps: 26, min: 0.35, gain: 0.8 },
    twister: { id: 'nature/tornado', from: 0, to: 57, step: 3, fps: 24, min: 0.35, gain: 1.5 },
    butterfly: { id: 'critters/butterfly', from: 0, to: 92, step: 4, fps: 16, min: 0.45, gain: 1.3 } }],
  ['nix', NEON, {
    hit: { id: 'impacts/bullet-impact', from: 0, to: 14, fps: 34, min: 0.4, gain: 1.2 },
    bolt: { id: 'projectiles/laser-bolt', from: 0, to: 14, step: 2, fps: 20, min: 0.35, turn: [0, 0] },
    orb: { id: 'projectiles/plasma-shot', from: 0, to: 23, step: 2, fps: 20, min: 0.35, turn: [0, 0] },
    muzzle: { id: 'projectiles/muzzle-pistol', from: 0, to: 7, fps: 36, min: 0.3, gain: 1.4, turn: [0, -28] },
    disc: { id: 'projectiles/energy-disc', from: 0, to: 14, step: 2, fps: 24, min: 0.5, own: true },
    emp: { id: 'scifi/emp-blast', from: 6, to: 60, step: 3, fps: 26, min: 0.4, own: true },
    jam: { id: 'lightning/electrified', from: 0, to: 57, step: 4, fps: 18, min: 0.45, own: true },
    charge: { id: 'arcane/arcane-orb', from: 0, to: 69, step: 4, fps: 24, min: 0.4 },
    boom: { id: 'explosions/plasma-explosion', from: 1, to: 31, step: 2, fps: 28, min: 0.62 },
    blast: { id: 'explosions/big-explosion', from: 2, to: 26, step: 2, fps: 24, min: 0.45 } }],
  ['alice', ROSE, {
    pop: { id: 'pickups/collect-burst', from: 0, to: 26, step: 2, fps: 30, min: 0.5 },
    circle: { id: 'arcane/rune-circle', from: 0, to: 115, step: 5, fps: 16, min: 0.35 },
    burst: { id: 'arcane/mana-burst', from: 8, to: 48, step: 2, fps: 28, min: 0.62 },
    poof: { id: 'spawn/poof', from: 1, to: 40, step: 3, fps: 26, min: 0.45, own: true },
    heart: { id: 'pickups/heart-pickup', from: 0, to: 34, step: 3, fps: 18, min: 0.5, own: true },
    fire: { id: 'explosions/small-explosion', from: 12, to: 84, step: 4, fps: 26, min: 0.45, own: true },
    thunder: { id: 'lightning/lightning-strike', from: 18, to: 63, step: 3, fps: 28, min: 0.4, own: true },
    confetti: { id: 'ui/confetti', from: 8, to: 92, step: 5, fps: 16, min: 0.5, own: true } }],
  ['zero', SCAR, {
    hit: { id: 'impacts/parry', from: 0, to: 13, fps: 36, min: 0.45 },
    parry: { id: 'impacts/parry', from: 0, to: 26, step: 2, fps: 22, min: 0.35, own: true },
    flame: { id: 'fire/spirit-flame', from: 0, to: 84, step: 6, fps: 14, min: 0.45 },
    shard: { id: 'spawn/shatter-death', from: 50, to: 86, step: 2, fps: 28, min: 0.4 },
    frame: { id: 'impacts/impact-frame', list: [0, 1, 3, 4, 5, 6], fps: 18, ramp: ['#100306', '#fff2ea'], min: 0.3 } }],
  ['eva', HEX, {
    hit: { id: 'lightning/zap-hit', from: 0, to: 20, step: 2, fps: 30, min: 0.45 },
    crack: { id: 'melee/whip-crack', from: 7, to: 17, fps: 34, min: 0.5, crop: [52, 130, 0], at: 78 },
    void: { id: 'shadow/void-orb', from: 0, to: 92, step: 4, fps: 16, min: 0.4, own: true },
    boom: { id: 'lightning/thunderclap', from: 3, to: 40, step: 2, fps: 28, min: 0.45 },
    whirl: { id: 'water/whirlpool', from: 0, to: 60, step: 4, fps: 24, min: 0.4 },
    daze: { id: 'status/stunned', from: 0, to: 60, step: 4, fps: 16, min: 0.45 } }],
  ['frost', ICE, { hit: HIT,
    thrust: { id: 'melee/thrust', from: 1, to: 13, fps: 36, min: 0.35, turn: [0, -20] },
    lance: { id: 'ice/ice-lance', from: 0, to: 22, step: 2, fps: 20, min: 0.35, turn: [0, 0], own: true },
    spike: { id: 'ice/ice-spikes', list: [9, 10, 11, 12, 13, 16, 20, 26, 32, 38, 41, 43, 45, 47, 49, 52, 55, 58], fps: 24, min: 0.4, crop: [95, 127, 0.3], at: 108, own: true },
    block: { id: 'ice/freeze', list: [20, 24, 28, 32, 36, 50, 82, 84, 86, 88, 90, 93, 96, 100, 104], fps: 24, min: 0.4, own: true },
    nova: { id: 'ice/frost-nova', from: 6, to: 76, step: 3, fps: 24, min: 0.4, own: true },
    storm: { id: 'ice/blizzard-vortex', from: 0, to: 56, step: 4, fps: 30, min: 0.22, gain: 1.5, own: true },
    flakes: { id: 'ice/snowflake-burst', from: 2, to: 74, step: 4, fps: 24, min: 0.5, own: true },
    shatter: { id: 'ice/ice-shatter', from: 14, to: 50, step: 2, fps: 26, min: 0.4, own: true } }],
  ['thorn', VENOM, {
    reap: { id: 'melee/scythe-reap', list: [5, 6, 7, 8, 10, 12, 18, 23, 25, 27, 29, 31], fps: 44, min: 0.35, turn: [0, -22], flat: 0.5 },
    spin: { id: 'melee/spin-slash', from: 1, to: 15, fps: 40, min: 0.35 },
    spine: { id: 'nature/thorns', list: [14, 15, 16, 17, 18, 20, 24, 30, 36, 42, 48, 54, 58, 60, 62, 64], fps: 24, min: 0.4, crop: [101, 132, 0.24], at: 113, own: true },
    splash: { id: 'nature/acid-splash', from: 8, to: 50, step: 3, fps: 26, min: 0.4, own: true },
    soul: { id: 'spawn/soul-rise', from: 12, to: 88, step: 4, fps: 22, min: 0.4 },
    skull: { id: 'critters/flying-skull', from: 0, to: 66, step: 6, fps: 16, min: 0.42, own: true, opts: { palette: ['#0d2212', '#173c1e', '#205428', '#2f7a2e', '#3f9e36', '#62c440', '#8adf4a', '#d8fa94', '#fdfff2'], bone: ['#10160f', '#2b3526', '#55604a', '#8a9478', '#bcc6a6', '#e6ecd0', '#fdfff2'], hover: 12, floor: false } },
    blaze: { id: 'fire/meteor', from: 24, to: 46, step: 2, fps: 27, min: 0.42, crop: [-96, 104, 0.72] },
    vine: { id: 'nature/vine-whip', from: 2, to: 38, step: 2, fps: 22, min: 0.4, own: true } }],
  ['fang', SILVER, {
    hit: HIT,
    moon: { id: 'shadow/eclipse', from: 0, to: 112, step: 8, fps: 10, ramp: CORONA, min: 0.55 },
    blood: { id: 'shadow/life-steal', from: 1, to: 14, fps: 30, ramp: GORE, min: 0.4, at: 104 } }],
  ['granite', ROCK, {
    hit: { id: 'impacts/blunt-hit', from: 0, to: 18, fps: 34, min: 0.3, gain: 1.15 },
    crash: { id: 'nature/boulder', from: 16, to: 52, step: 2, fps: 24, min: 0.35, at: 112, own: true },
    burst: { id: 'explosions/dirt-explosion', list: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18], fps: 24, min: 0.72 } }],
]) for (const [name, fx] of Object.entries(list)) LIST.push({ name: who + '_' + name, ...(fx.own ? {} : { ramp }), ...fx });

const readSheet = (dir) => {
  for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true, recursive: true }) : []) {
    if (!e.name.endsWith('.json')) continue;
    const from = e.parentPath ?? e.path, j = JSON.parse(fs.readFileSync(path.join(from, e.name), 'utf8'));
    if (j.meta?.pixelfx) return { j, img: readPNG(path.join(from, j.meta.image)) };
  }
};
function load(fx) {
  if (fx.id.startsWith('pfx-')) return leira && readSheet(path.join(leira, fx.id.split('/')[1]));
  if (!repo) return null;
  const out = path.join(repo, 'records', 'noir', fx.opts ? fx.name : fx.id.replace('/', '-')); // 색만 다른 이펙트는 한 번만 그린다
  if (!fs.existsSync(out)) execFileSync('node', ['tools/render.mjs', fx.id, '--sheet', '--no-actor', '--out', out, ...(fx.opts ? ['--opts', JSON.stringify(fx.opts)] : [])], { cwd: repo });
  return readSheet(out);
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

// 방향별 프레임. 화면은 바닥을 비스듬히 내려다보므로 돌린 뒤 세로로 눌러, 보이는 길이를 실제 닿는 거리에 맞춘다.
// 도트가 깨지지 않게 한 도트를 아홉 곳에서 살펴 가장 많은 색을 고른다.
const FACES = { S: 0, D: 45, F: 90, U: -45, B: -90 }, SQUASH = 0.72;
function turned(src, w, h, cx, cy, deg, flat) {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180), R = Math.ceil(Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy) / flat)) + 2;
  const out = new Uint32Array((R * 2) ** 2), px = new Uint32Array(src.buffer, src.byteOffset, w * h);
  for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) {
    const votes = new Map();
    for (let k = 0; k < 9; k++) {
      const X = x - R + (k % 3) / 3 + 1 / 6, Y = (y - R + ((k / 3) | 0) / 3 + 1 / 6) / SQUASH, u = Math.floor(cx + X * c + Y * s), v = Math.floor(cy + (-X * s + Y * c) * flat);
      const q = u >= 0 && v >= 0 && u < w && v < h ? px[v * w + u] : 0;
      votes.set(q, (votes.get(q) || 0) + (q ? 1.15 : 1)); // 가는 선이 끊기지 않게 그림 쪽에 조금 더 무게를 둔다
    }
    out[y * R * 2 + x] = [...votes].sort((a, b) => b[1] - a[1])[0][0];
  }
  return { data: Buffer.from(out.buffer), w: R * 2, h: R * 2, ax: R, ay: R };
}

const meta = {}, saved = fs.existsSync(at('js/effects.js')) ? new Function(fs.readFileSync(at('js/effects.js'), 'utf8') + 'return EFFECTS')() : {};
for (const fx of LIST) {
  const found = only && !only.includes(fx.name) ? null : load(fx);
  if (!found) {
    if (!saved[fx.name]) throw new Error('내보낸 이펙트를 찾지 못했습니다: ' + fx.id);
    meta[fx.name] = saved[fx.name];
    continue;
  }
  const { j, img } = found, m = j.meta.pixelfx, [px, foot] = m.pivot, py = foot - (fx.above ?? 0), [fw, fh] = m.frameSize, ramp = fx.ramp?.map(hex), idx = fx.list ? [...fx.list] : [];
  if (!fx.list) for (let n = fx.from; n <= Math.min(fx.to, m.frames - 1); n += fx.step || 1) idx.push(n);
  const frames = idx.map((n) => {
    const f = j.frames[n].frame, out = Buffer.from(new ArrayBuffer(fw * fh * 4));
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      if (y < py - (fx.below ?? 999) || (fx.above && y > py)) continue;
      if (fx.crop) { const u = x - px - (py - y) * fx.crop[2]; if (u < fx.crop[0] || u > fx.crop[1]) continue; }
      const i = ((f.y + y) * img.w + f.x + x) * 4, a = img.data[i + 3] / 255;
      if (a < (fx.min ?? 0.06) || a < BAYER[(y & 3) * 4 + (x & 3)] * 0.95) continue;
      let c = [img.data[i], img.data[i + 1], img.data[i + 2]];
      if (ramp) c = ramp[Math.min(ramp.length - 1, Math.floor(((c[0] * 0.35 + c[1] * 0.45 + c[2] * 0.2) / 255) * (fx.gain ?? 1) * ramp.length))];
      out.set([...c, 255], (y * fw + x) * 4);
    }
    return { data: out, w: fw, h: fh };
  });
  // 방향마다 빈 여백을 잘라 한 덩어리로 놓고, 덩어리를 위아래로 쌓는다.
  const blocks = Object.entries(fx.turn ? FACES : { S: 0 }).map(([face, deg]) => {
    const cx = px + (fx.turn?.[0] ?? 0), cy = py + (fx.turn?.[1] ?? 0);
    const list = deg ? frames.map((f) => turned(f.data, fw, fh, cx, cy, deg, fx.flat ?? 1)) : frames, { w: W, h: H } = list[0];
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (const f of list) for (let i = 3; i < f.data.length; i += 4) if (f.data[i]) { const x = (i >> 2) % W, y = ((i >> 2) / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, cols = Math.min(idx.length, Math.floor(2000 / w));
    return { face, list, W, x0, y0, w, h, cols, rows: Math.ceil(idx.length / cols), ax: (deg ? list[0].ax - fx.turn[0] : px + (fx.at ?? 0)) - x0, ay: (deg ? list[0].ay - fx.turn[1] : py) - y0 };
  });
  const sheet = { w: Math.max(...blocks.map((b) => b.w * b.cols)), h: blocks.reduce((s, b) => s + b.h * b.rows, 0) };
  sheet.data = Buffer.alloc(sheet.w * sheet.h * 4);
  let top = 0;
  const faces = {};
  for (const b of blocks) {
    b.list.forEach((f, k) => { for (let y = 0; y < b.h; y++) f.data.copy(sheet.data, ((top + ((k / b.cols) | 0) * b.h + y) * sheet.w + (k % b.cols) * b.w) * 4, ((b.y0 + y) * b.W + b.x0) * 4, ((b.y0 + y) * b.W + b.x0 + b.w) * 4); });
    faces[b.face] = [top, b.w, b.h, b.ax, b.ay, b.cols];
    top += b.h * b.rows;
  }
  const src = `assets/effects/${fx.name}.png`;
  writePNG(at(src), sheet);
  meta[fx.name] = { src, n: idx.length, fps: fx.fps, faces };
  console.log(fx.name.padEnd(9), Object.values(faces).map((f) => f[1] + 'x' + f[2]).join(' '), idx.length + '장', (fs.statSync(at(src)).size / 1024).toFixed(0) + 'KB');
}

// 앨리스의 카드만은 pixelfx.io 에 없어서 원본 시트의 카드와 같은 크기, 같은 색으로 그린다. 돌면서 날아가는 여덟 장
{
  const n = 8, S = 15, sheet = { w: S * n, h: S, data: Buffer.alloc(S * n * S * 4) };
  for (let k = 0; k < n; k++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = (k / n) * Math.PI, X = x - 7, Y = y - 7, u = Math.abs(X * Math.cos(a) + Y * Math.sin(a)), v = Math.abs(-X * Math.sin(a) + Y * Math.cos(a));
    const c = u > 5.6 || v > 4.4 ? null : u > 4.6 || v > 3.4 ? '#8e2056' : u / 2.6 + v / 2.2 < 1 ? '#e2528e' : u > 3.6 || v > 2.4 ? '#ffd8e6' : '#fffaf2';
    if (c) sheet.data.set([...hex(c), 255], (y * sheet.w + k * S + x) * 4);
  }
  writePNG(at('assets/effects/alice_card.png'), sheet);
  meta.alice_card = { src: 'assets/effects/alice_card.png', n, fps: 22, faces: { S: [0, S, S, 7, 7, n] } };
}
fs.writeFileSync(at('js/effects.js'), `'use strict';\n// tools/build_effects.mjs 가 만든 파일입니다. 원본과 라이선스: assets/effects/LICENSE-*.txt\n// n: 프레임 수, faces: 방향별 [시트에서의 y, 너비, 높이, 기준점 x, y, 한 줄에 놓인 수]\nconst EFFECTS = {\n${Object.entries(meta).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}\n};\n`);
