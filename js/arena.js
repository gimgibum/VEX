'use strict';
// 지금 맵의 바닥, 가장자리, 부딪히는 것, 높은 단, 건물 안, 봇이 다니는 길
// 캐릭터의 높이 z 는 늘 발밑 바닥에서 잰 값이다. 높은 단을 오르내리면 settle 이 그 차이만큼 z 를 고친다.

const STAIR = 7; // 걸어서 오를 수 있는 높이

const Arena = {
  map: null, blocks: [], tops: [], walls: [], gone: new Set(), veils: [], nav: null, inX: 0, inY: 0, gx: 0, gy: 0,

  /* ---- 가장자리 ---- */
  // 가장자리까지의 거리. 안쪽이 +, 떨어지는 쪽이 -. inX, inY 에 안쪽을 가리키는 방향을 남긴다
  edge(x, y) {
    let best = -1e9;
    for (const f of this.map.floors) {
      const [x0, y0, x1, y1] = f.box; if (-Math.max(x0 - x, x - x1, y0 - y, y - y1) <= best) continue;
      const e = rimDist(f.pts, x, y); if (e > best) { best = e; this.inX = Rim.nx; this.inY = Rim.ny; }
    }
    for (const h of this.run?.gaps || []) { const d = this.gap(h, x, y); if (d < best) { best = d; this.inX = this.gx; this.inY = this.gy; } } // 무너져 내린 네모난 자리
    for (const h of this.map.holes || []) { const dx = x - h.x, dy = y - h.y, d = Math.hypot(dx, dy) || 1e-6; if (d - h.r < best) { best = d - h.r; this.inX = dx / d; this.inY = dy / d; } }
    return best;
  },
  inside(o) { return this.edge(o.x, o.y) > 0; },
  inward(x, y) { this.edge(x, y); return { x: this.inX, y: this.inY }; },
  keepIn(o, m = 5) { for (let i = 0; i < 3; i++) { const e = this.edge(o.x, o.y); if (e >= m) return; o.x += this.inX * (m - e); o.y += this.inY * (m - e); } },
  keepOut(o, m = 9) { for (let i = 0; i < 2; i++) { const e = this.edge(o.x, o.y); if (e <= -m) return; o.x -= this.inX * (e + m); o.y -= this.inY * (e + m); } },

  /* ---- 부딪히는 것 ---- */
  // 겉면까지의 거리(밖이 +). gx, gy 에 바깥쪽을 가리키는 방향을 남긴다
  gap(b, x, y) {
    const dx = x - b.x, dy = y - b.y;
    if (b.r) { const d = Math.hypot(dx, dy) || 1e-6; this.gx = dx / d; this.gy = dy / d; return d - b.r; }
    const c = b.c ?? 1, s = b.s ?? 0, u = dx * c + dy * s, v = dy * c - dx * s, p = Math.abs(u) - b.hw, q = Math.abs(v) - b.hd; let nu = 0, nv = 0, d;
    if (p > 0 && q > 0) { d = Math.hypot(p, q); nu = (p / d) * Math.sign(u); nv = (q / d) * Math.sign(v); } else if (p > q) { d = p; nu = Math.sign(u) || 1; } else { d = q; nv = Math.sign(v) || 1; }
    this.gx = nu * c - nv * s; this.gy = nu * s + nv * c; return d;
  },
  // 그 자리 바닥의 높이
  floor(x, y) {
    let z = 0; for (const b of this.tops) { const q = b.box; if (b.h > z && x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3] && this.gap(b, x, y) <= 0) z = b.h; }
    return z;
  },
  // 높이가 z 인 것이 이 자리에서 무엇에 닿는지(닿은 것을 돌려준다). 날아가는 공격이 쓴다
  touch(o, x, y, z, pad) { for (const b of this.blocks) if (!(b.slab || (b.hc ?? b.h) <= z) && this.gap(b, x, y) < pad) return b; return null; },
  // p 에서 v 쪽으로 쏜 빛이 막히는 거리
  ray(o, p, v, max, z = 0) {
    let best = max;
    for (const b of this.blocks) {
      if (b.slab || (b.hc ?? b.h) <= z) continue; const dx = b.x - p.x, dy = b.y - p.y;
      if (b.r) { const a = dx * v.x + dy * v.y, k = Math.abs(dy * v.x - dx * v.y); if (a > 0 && k < b.r) best = Math.min(best, a - Math.sqrt(b.r * b.r - k * k)); continue; }
      const c = b.c ?? 1, s = b.s ?? 0, t = this.slab([-(dx * c + dy * s), -(dy * c - dx * s)], [v.x * c + v.y * s, v.y * c - v.x * s], b); if (t !== null && t > 0) best = Math.min(best, t);
    }
    return best;
  },
  slab([px, py], [vx, vy], b) { // 네모에 들어가는 거리
    let a = -1e9, z = 1e9; for (const [p, v, r] of [[px, vx, b.hw], [py, vy, b.hd]]) { if (Math.abs(v) < 1e-6) { if (Math.abs(p) > r) return null; continue; } const t0 = (-r - p) / v, t1 = (r - p) / v; a = Math.max(a, Math.min(t0, t1)); z = Math.min(z, Math.max(t0, t1)); }
    return a <= z && z > 0 ? a : null;
  },
  // 두 자리 사이에 공격을 막는 벽이 없는지
  sees(a, b) {
    if (!this.walls.length) return true; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < 1) return true;
    for (const w of this.walls) { const c = w.c ?? 1, s = w.s ?? 0, px = a.x - w.x, py = a.y - w.y, t = this.slab([px * c + py * s, py * c - px * s], [(dx * c + dy * s) / d, (dy * c - dx * s) / d], w); if (t !== null && t > 0 && t < d) return false; }
    return true;
  },

  // 기둥과 벽에 부딪힌다. 날아가던 중이면 튕긴다
  collide(o, bounce = false) {
    for (const c of World.cages) { // 가시 우리: 안에 있던 상대는 못 나가고 밖에 있던 상대는 못 들어온다. 세운 쪽은 지나다닌다
      if (c.owner === o) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1, inner = c.inside.has(o), k = inner ? d - (c.r - 12) : c.r + 12 - d;
      if (k <= 0 || (!inner && d < c.r - 30)) continue;
      const s = inner ? -1 : 1, nx = (dx / d) * s, ny = (dy / d) * s, v = o.vx * nx + o.vy * ny;
      o.x += nx * k; o.y += ny * k; if (v < 0) { o.vx -= nx * v * 1.3; o.vy -= ny * v * 1.3; } c.touch?.(o);
    }
    const z = (o.z || 0) + (o.base || 0);
    for (const p of this.blocks) {
      if (p.hw === 0 || z >= (p.hc ?? p.h) - (p.top ? STAIR : 0)) continue;
      const k = 9 - this.gap(p, o.x, o.y), nx = this.gx, ny = this.gy; if (k <= 0) continue;
      const v = o.vx * nx + o.vy * ny;
      if (p.breaks && v < -p.breaks && (bounce || o.state === 'hurt')) { this.smash(p, o); o.vx *= 0.8; o.vy *= 0.8; continue; } // 철망은 세게 부딪히면 뚫린다
      o.x += nx * k; o.y += ny * k;
      if (p.spring && v < -20) { const e = Math.max(p.spring, -v * (bounce || o.state === 'hurt' ? 0.95 : 0.6)); o.vx += nx * (e - v); o.vy += ny * (e - v); p.hit = World.time; FX.sparks(o.x - nx * 9, o.y - ny * 9, 16, { x: nx, y: ny }, 9, p.chips || this.map.chips, 0.8); Sound.near = o.mine ? 1 : 0.4; Sound.jump(); Sound.near = 1; continue; } // 말랑한 것에 부딪히면 튕겨 나온다
      if (v < 0) { const e = bounce ? 1.5 : 1; o.vx -= nx * v * e; o.vy -= ny * v * e; if (bounce && v < -90) { FX.debris(o.x - nx * 9, o.y - ny * 9, this.map.chips || ['#9c8fa3', '#61566d', '#483e55'], 8); FX.shake = Math.max(FX.shake, 3); Sound.land(); } }
    }
  },
  smash(b, by) {
    this.gone.add(b.part); this.refresh(); Sound.crumble(); FX.shake = Math.max(FX.shake, 5); const v = Math.hypot(by.vx, by.vy) || 1;
    for (let i = 0; i < 26; i++) { const t = rand(-1, 1), c = b.c ?? 1, s = b.s ?? 0; FX.parts.push({ x: b.x + c * t * b.hw, y: b.y + s * t * b.hw, z: rand(4, b.h), vx: (by.vx / v) * rand(40, 200) + rand(-50, 50), vy: (by.vy / v) * rand(40, 200) + rand(-50, 50), vz: rand(30, 200), g: 520, life: rand(0.6, 1.3), t: 0, color: pick(b.chips || ['#3f9a68', '#2a6b48', '#8fe0b0']), size: pick([1, 2, 2, 3]), bounce: true }); }
  },
  // 움직인 다음 발밑의 높이가 달라졌으면 맞춘다
  settle(o) {
    if (o.state === 'fall' || o.state === 'gone' || o.state === 'out') return;
    const b = this.floor(o.x, o.y), was = o.base ?? b; if (b === was) { o.base = b; return; }
    const z = (o.z || 0) + was - b; o.base = b;
    if (z <= 0) { o.z = 0; return; } // 계단을 오르거나 단 위에 내려섰다
    if (z <= STAIR && !o.air && !(o.vz > 0)) { o.z = 0; return; } // 계단을 내려간다
    o.z = z; if (o.kit && ['hurt', 'down', 'getup'].includes(o.state)) { o.vz = 0; o.to('tumble'); } // 단에서 밀려 떨어졌다
  },

  /* ---- 맵이 스스로 하는 일 ---- */
  tick(dt) {
    for (const p of this.map.pads || []) for (const h of World.heroes) {
      if (h.z > 2 || h.dead || h.name === 'airAtk' || (h.padT || 0) > World.time || !['free', 'hurt', 'tumble', 'down'].includes(h.state) || Math.hypot(h.x - p.x, h.y - p.y) > p.r) continue;
      const free = h.state === 'free'; h.padT = World.time + (free ? 0.25 : 5); h.vz = free ? p.vz : p.vz * 0.7; h.z = 1; if (!free) { const a = rand(TAU); h.vx += Math.cos(a) * 110; h.vy += Math.sin(a) * 110; } // 쓰러진 채로 계속 튀지 않게 옆으로 밀어낸다
      Sound.near = h.mine ? 1 : 0.5; Sound.jump(); Sound.just(); FX.ring(p.x, p.y, p.r * 2.2, p.color, { dur: 0.35, w: 4 }); FX.light(p.x, p.y, 120, p.color, 0.4, 0.5); Sound.near = 1;
      if (h.state === 'free') { h.stopAct(); h.tell = null; h.air = true; h.airUsed = false; } else h.to('tumble');
    }
    this.map.tick?.(dt, this.run);
  },
  // 이 자리에 곧 떨어질 것이 있으면 피할 방향
  danger(o) { for (const b of this.run?.bombs || []) { if (b.hop) { if (b.hop(o)) return { hop: true }; continue; } if (b.hw) { const e = this.gap(b, o.x, o.y); if (e < 18 && !(b.base < (o.base || 0))) return { x: this.gx, y: this.gy, jump: b.base > 0 && e > -14 }; continue; } const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy); if (d < b.r + 16) return d > 1 ? { x: dx / d, y: dy / d } : { x: 1, y: 0 }; } return null; },
  // 바닥이 움직이는 자리: 발을 붙이고 있는 캐릭터를 (vx, vy) 의 빠르기로 옮긴다
  carry(o, vx, vy, dt) { if (o.z > 0 || o.dead || ['fall', 'gone', 'out', 'drop', 'held', 'bound', 'win'].includes(o.state)) return false; o.x += vx * dt; o.y += vy * dt; return true; },
  // 맵의 장치에 맞았다. test(f) 가 참인 것만 맞고, 방향은 dir(f)
  smack(test, dir, { mult = 1.5, kb = 260, launch = 200, rest = 1 } = {}) {
    for (const f of World.targets) { if (!f.exposed || f.state === 'win' || (f.smackT || 0) > World.time || !test(f)) continue; f.smackT = World.time + rest; const d = dir(f), dmg = Math.round(RULES.atk * mult * rand(0.9, 1.1)); if (!f.hurt(dmg, d, { kb, launch, big: true, gain: 0 }, null)) continue; Sound.near = f.mine ? 1 : 0.5; Sound.slam(); Sound.near = 1; FX.sparks(f.x, f.y, 26, d, 16, ['#ffffff', '#ffd76a', '#ff7a3c'], 1); if (f.mine) FX.shake = Math.max(FX.shake, 6); FX.text(dmg, f.x, f.y, 56 + Math.max(0, f.z), f.mine ? COLOR.ember : COLOR.white, f.mine ? 2 : 1); }
  },
  get pull() { return this.map.gravity ?? 1; }, // 중력의 세기
  // 누구의 것도 아닌 폭발
  blast(x, y, r, { mult = 1.5, kb = 190, launch = 190 } = {}) {
    for (const f of World.targets) { const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy) || 1; if (!f.exposed || f.state === 'win' || d > r + f.r || f.z > 60) continue; const dmg = Math.round(RULES.atk * mult * rand(0.9, 1.1)); if (f.hurt(dmg, { x: dx / d, y: dy / d }, { kb, launch, big: true, gain: 0 }, null)) FX.text(dmg, f.x, f.y, 56 + Math.max(0, f.z), f.mine ? COLOR.ember : COLOR.white, f.mine ? 2 : 1); }
  },
  // 떨어져서 물이나 땅에 닿았을 때 튀는 것
  splash(x, y, z, colors, n = 34) {
    for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(10, 90); FX.parts.push({ x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 6, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(60, 230), g: 420, life: rand(0.5, 1), t: 0, color: pick(colors), size: pick([1, 2, 2, 3]), deep: true }); }
    for (const wait of [0, 0.14]) FX.brush('under', 0.6 + wait, (g, t) => { if ((t -= wait) < 0) return; const k = t / 0.6, q = lerp(6, 46, easeOut(k)), pts = []; for (let i = 0; i <= 28; i++) { const a = (i / 28) * TAU, c = Cam.raw(x + Math.cos(a) * q, y + Math.sin(a) * q, z); pts.push([c.x, c.y, Math.max(1, 3 * (1 - k))]); } dotPath(g, pts, colors[0], 0); });
  },

  /* ---- 봇의 길 ---- */
  chart() {
    const { map } = this; this.nav = null; if (map.open) return;
    const C = 14, box = map.floors.reduce((b, f) => [Math.min(b[0], f.box[0]), Math.min(b[1], f.box[1]), Math.max(b[2], f.box[2]), Math.max(b[3], f.box[3])], [1e9, 1e9, -1e9, -1e9]), w = Math.ceil((box[2] - box[0]) / C) + 1, h = Math.ceil((box[3] - box[1]) / C) + 1, ok = new Uint8Array(w * h), z = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = box[0] + i * C, y = box[1] + j * C, k = j * w + i, q = (z[k] = this.floor(x, y)); ok[k] = this.edge(x, y) > (map.brink ? 12 : 16) && !(map.blocks || []).some((b) => !b.roams && (b.hc ?? b.h) > q + STAIR && !this.gone.has(b.part) && this.gap(b, x, y) < 10) ? 1 : 0; }
    this.nav = { C, x0: box[0], y0: box[1], w, h, ok, z };
  },
  cell(x, y, seek = true, z = 1e9) { // 그 자리에서 가장 가까운, 설 수 있는 칸. z: 지금 선 높이. 그보다 높은 단 위의 칸은 고르지 않는다
    const n = this.nav, i = clamp(Math.round((x - n.x0) / n.C), 0, n.w - 1), j = clamp(Math.round((y - n.y0) / n.C), 0, n.h - 1); if (!seek || (n.ok[j * n.w + i] && n.z[j * n.w + i] <= z + STAIR)) return j * n.w + i;
    let best = -1, low = 1e9; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const u = i + a, v = j + b, d = a * a + b * b; if (u >= 0 && v >= 0 && u < n.w && v < n.h && n.ok[v * n.w + u] && n.z[v * n.w + u] <= z + STAIR && d < low) { low = d; best = v * n.w + u; } } return best;
  },
  // 곧장 걸어갈 수 있는지
  walk(ax, ay, bx, by) {
    const n = this.nav, d = Math.hypot(bx - ax, by - ay), m = Math.ceil(d / 9); let last = this.floor(ax, ay);
    for (let i = 1; i <= m; i++) { const t = i / m, x = lerp(ax, bx, t), y = lerp(ay, by, t), k = this.cell(x, y, false); if (d * t > 15 && d * (1 - t) > 15 && !n.ok[k]) return false; const z = this.floor(x, y); if (z > last + STAIR || this.blocks.some((b) => !b.slab && (b.hc ?? b.h) > z + STAIR && this.gap(b, x, y) < 4)) return false; last = z; }
    return true;
  },
  // h 가 T 로 가려면 지금 어느 쪽으로 걸어야 하는지. 곧장 갈 수 있으면 null
  route(h, T, memo) {
    if (!this.nav || this.walk(h.x, h.y, T.x, T.y)) return null;
    const n = this.nav, goal = this.cell(T.x, T.y, true, T.base || 0), from = this.cell(h.x, h.y, true, h.base || 0); if (goal < 0 || from < 0) return null;
    if (memo.goal !== goal || !memo.dist) { // 목표에서부터 퍼져 나가며 거리를 센다
      const D = (memo.dist = new Int16Array(n.w * n.h).fill(-1)), q = [goal]; memo.goal = goal; D[goal] = 0;
      for (let a = 0; a < q.length; a++) { const k = q[a], i = k % n.w, j = (k / n.w) | 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + u, y = j + v, m = y * n.w + x; if (x < 0 || y < 0 || x >= n.w || y >= n.h || !n.ok[m] || D[m] >= 0 || n.z[k] > n.z[m] + STAIR || (u && v && !(n.ok[j * n.w + x] && n.ok[y * n.w + i]))) continue; D[m] = D[k] + 1; q.push(m); } }
    }
    const D = memo.dist; if (D[from] < 0) return null;
    let k = from, to = from; for (let s = 0; s < 16 && D[k] > 0; s++) { const i = k % n.w, j = (k / n.w) | 0; let next = k; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + u, y = j + v, m = y * n.w + x; if (x >= 0 && y >= 0 && x < n.w && y < n.h && D[m] >= 0 && D[m] < D[next] && n.z[m] <= n.z[k] + STAIR && (!(u && v) || (n.ok[j * n.w + x] && n.ok[y * n.w + i]))) next = m; } if (next === k) break; k = next; if (s < 2 || this.walk(h.x, h.y, n.x0 + (k % n.w) * n.C, n.y0 + ((k / n.w) | 0) * n.C)) to = k; else break; }
    const dx = n.x0 + (to % n.w) * n.C - h.x, dy = n.y0 + ((to / n.w) | 0) * n.C - h.y, l = Math.hypot(dx, dy); return l > 1 ? { x: dx / l, y: dy / l } : null;
  },
  // 맵 밖이나 벽 속이면 가까운 빈자리로 옮긴다
  place([x, y]) { if (!this.nav || (this.nav.ok[this.cell(x, y, false)] && this.edge(x, y) > 14)) return [x, y]; const n = this.nav; let best = [x, y], low = 1e9; for (let k = 0; k < n.ok.length; k++) { if (!n.ok[k]) continue; const u = n.x0 + (k % n.w) * n.C, v = n.y0 + ((k / n.w) | 0) * n.C, d = Math.hypot(u - x, v - y); if (d < low) { low = d; best = [u, v]; } } return best; },

  /* ---- 불러오기와 그리기 ---- */
  scenes: {}, soon: null,
  // 다음 맵의 무늬를 한 번에 ms 만큼씩 미리 굽는다. 다 되었으면 true
  warm(map, ms) {
    if (!GL.gl || this.scenes[map.key || map.id]) return true;
    if (this.soon?.map !== map) { const jobs = (bake.later = []); try { this.soon = { map, list: map.textures(), jobs }; } finally { bake.later = null; } return false; }
    const { jobs } = this.soon, until = performance.now() + ms; while (jobs.length) { if (!jobs[0](until)) return false; jobs.shift(); } return true;
  },
  load(map) {
    const key = map.key || map.id; this.map = map;
    for (const f of map.floors) if (!f.box) { f.pts = loopOf(f.pts).map((p) => p.map((v) => Math.round(v * 64) / 64)); const X = f.pts.map((p) => p[0]), Y = f.pts.map((p) => p[1]); f.box = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; }
    for (const b of map.blocks || []) if (!b.box) {
      if (b.turn) { b.c = Math.cos(b.turn); b.s = Math.sin(b.turn); } const q = outline(b), X = q.map((p) => p[0]), Y = q.map((p) => p[1]); b.box = b.r ? [b.x - b.r, b.y - b.r, b.x + b.r, b.y + b.r] : [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
      b.pieces ||= [[...outline(b, b.fat || 0).map((p) => [...p, b.z0 || 0]), ...outline(b, b.fat || 0).map((p) => [...p, b.h])]]; // 캐릭터를 가리는 모양
    }
    if (GL.gl && !this.scenes[key]) { const wide = Object.keys(this.scenes).filter((k) => k.includes('@')); if (map.key && wide.length > 2) { GL.free(this.scenes[wide[0]]); delete this.scenes[wide[0]]; } const m = new Mesh(), list = this.soon?.map === map ? this.soon.list : map.textures(); if (this.soon?.map === map) { for (const job of this.soon.jobs) job(Infinity); this.soon = null; } map.build(m); this.scenes[key] = GL.load(m, list, map); } // 넓은 맵은 그래픽 메모리를 많이 써서 셋까지만 남겨 둔다
    GL.batches = this.scenes[key] || []; this.reset(); this.chart();
  },
  // 부서진 것을 되돌리고 처음 상태로
  reset() { const broken = this.gone.size; this.gone.clear(); this.veils = (this.map.rooms || []).map(() => 0); this.run = this.map.begin?.() || {}; this.refresh(); if (broken) this.chart(); },
  refresh() { this.blocks = (this.map.blocks || []).filter((b) => !b.part || !this.gone.has(b.part)); this.tops = this.blocks.filter((b) => b.top); this.walls = this.blocks.filter((b) => b.wall); if (this.nav && this.gone.size) this.chart(); },

  // 건물 안에 누가 있거나, 내 캐릭터가 건물에 가리면 지붕을 걷는다
  lift(dt) {
    const t = { x: -Cam.sy, y: Cam.cy }, show = Game.mode === 'play' || Game.mode === 'result', peek = Game.mode === 'stage' && World.time % 7 > 3; // 맵을 고르는 화면에서는 가끔 지붕을 걷어 안을 보여 준다
    (this.map.rooms || []).forEach((r, i) => {
      const within = (x, y, m = 0) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m, p = World.player;
      const open = peek || show && (World.heroes.some((h) => !h.dead && within(h.x, h.y)) || (p && !p.dead && [20, 45, 70, 95].some((k) => within(p.x + t.x * k, p.y + t.y * k))));
      this.veils[i] = clamp(this.veils[i] + (open ? dt : -dt) * 5, 0, 1);
    });
  },

  draw(g, time, dark) {
    const { map } = this, lights = [];
    this.lift(clamp(time - (this.drawn ?? time), 0, 0.1)); this.drawn = time;
    for (const l of map.lights || []) { const f = l.still ? 1 : 1 + Math.sin(time * 9 + l.seed * 5) * 0.05 + Math.sin(time * 23 + l.seed) * 0.04; lights.push({ ...l, r: l.r * f, k: l.k * f }); }
    for (const l of FX.lights) { const k = 1 - l.t / l.dur; lights.push({ x: l.x, y: l.y, z: 26 + this.floor(l.x, l.y), r: l.r * (0.6 + 0.5 * k), color: l.color, k: l.glow * k * 3 }); }
    if (GL.gl) { GL.draw(map, lights, time, dark, this); return; }
    // WebGL 을 쓸 수 없는 브라우저: 바닥과 부딪히는 것만 간단히 칠한다
    const c = map.plain || ['#2a2338', '#5a5168', '#a82a46'], path = (pts, z) => { g.beginPath(); for (const [x, y] of pts) { const p = Cam.raw(x, y, z); g.lineTo(p.x, p.y); } g.closePath(); };
    g.fillStyle = COLOR.ink; g.fillRect(0, 0, View.w, View.h);
    for (const f of map.floors) { g.fillStyle = c[0]; for (let z = -60; z < 0; z += 6) { path(f.pts, z); g.fill(); } g.fillStyle = c[1]; path(f.pts, 0); g.fill(); g.strokeStyle = c[2]; g.lineWidth = 2; g.stroke(); }
    for (const h of [...(map.holes || []), ...(this.run?.gaps || [])]) { g.fillStyle = c[0]; path(outline(h, 0, 16), 0); g.fill(); g.stroke(); }
    for (const b of this.blocks.filter((b) => b.hw !== 0).sort((p, q) => p.y - q.y)) { const o = outline(b); g.fillStyle = c[0]; for (let z = b.z0 || 0, top = Math.min(b.h, 40); z < top; z += 4) { path(o, z); g.fill(); } g.fillStyle = b.top ? c[1] : c[2]; path(o, Math.min(b.h, 40)); g.fill(); }
  },

  // 바닥 모양으로 자른다. 바닥에 붙는 이펙트가 허공에 그려지지 않게
  clipFloor(g) { this.traceFloor(g); g.clip(); },
  traceFloor(g) {
    g.beginPath(); const loop = (pts) => { pts.forEach(([x, y], i) => { const p = Cam.project(x, y); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }); g.closePath(); };
    for (const f of this.map.floors) loop(f.pts); for (const h of [...(this.map.holes || []), ...(this.run?.gaps || [])]) loop(loopOf(outline(h, 0, 20)).reverse());
  },
  // 바닥에만 보이는 그림. 한 점마다 바닥 모양으로 오려 가며 그리면 몹시 느려서, 따로 그려 두고 바닥 밖을 한 번에 지운 다음 옮긴다
  onFloor(g, draw) {
    const s = Quality.pad, width = Math.ceil(View.w * s), height = Math.ceil(View.h * s); if (this.deck?.[0].width !== width || this.deck[0].height !== height) this.deck = makeCanvas(width, height); const [c, k] = this.deck;
    k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, width, height); k.setTransform(s, 0, 0, s, 0, 0); k.imageSmoothingEnabled = false; k.save(); draw(k); k.restore();
    k.globalAlpha = 1; k.globalCompositeOperation = 'destination-in'; k.fillStyle = '#000'; this.traceFloor(k); k.fill(); k.globalCompositeOperation = 'source-over'; g.save(); g.setTransform(View.scale / s, 0, 0, View.scale / s, 0, 0); g.drawImage(c, 0, 0); g.restore();
  },

  // (x, y) 에 선 것을 앞에서 가리는 모양들. [지우는 정도, 화면의 볼록한 둘레] 목록
  covers(x, y, wide = 46, tall = 96) {
    const at = Cam.project(x, y), tx = -Cam.sy, ty = Cam.cy, z = this.floor(x, y), out = [];
    for (const b of this.blocks) {
      if (b.mask === false || b.hw === 0 || (b.top && z >= b.h)) continue;
      const d = this.gap(b, x, y); if (d > 150 || d < -4 || this.gx * tx + this.gy * ty > -0.02) continue; // 내 쪽이 카메라에 더 가깝다
      const low = b.room !== undefined && this.veils[b.room] > 0.5 && this.cut(b, tx, ty);
      for (const piece of b.pieces) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9; const pts = []; for (const [u, v, w] of piece) { const q = Cam.raw(u, v, low ? Math.min(w, this.map.rooms[b.room].cut) : w); pts.push([q.x, q.y]); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); }
        if (x1 < at.x - wide || x0 > at.x + wide || y0 > at.y + 6) continue;
        out.push([b.ghost ?? (b.h - z > 30 ? 0.7 : 1), hull(pts)]);
      }
    }
    for (const r of this.map.rooms || []) { const i = this.map.rooms.indexOf(r); if (this.veils[i] > 0.5 || !(x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1)) continue; const pts = []; for (const [u, v] of [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]]) for (const w of [r.cut, r.top]) { const q = Cam.raw(u, v, w); pts.push([q.x, q.y]); } out.push([0.7, hull(pts)]); } // 지붕이 덮고 있을 때
    return out;
  },
  cut(b, tx, ty) { const r = this.map.rooms[b.room], x = b.x - tx * 16, y = b.y - ty * 16; return x > r.x0 + 8 && x < r.x1 - 8 && y > r.y0 + 8 && y < r.y1 - 8; }, // 이 벽 뒤에 방이 있어 낮춰 그리는지
  // 벼랑 너머로 떨어진 것을 가리는 바닥판
  cliffs(o) {
    const out = [], tx = -Cam.sy, ty = Cam.cy;
    for (const f of this.map.floors) {
      if (rimDist(f.pts, o.x, o.y) > 0 || Rim.nx * tx + Rim.ny * ty < 0.02) continue;
      const k = f.taper ?? 1, [cx, cy] = f.mid || [0, 0], top = f.pts.map(([x, y]) => Cam.raw(x, y, 0)), low = f.pts.map(([x, y]) => Cam.raw(cx + (x - cx) * k, cy + (y - cy) * k, f.skirt ?? -460));
      out.push([1, top.map((p) => [p.x, p.y])]); for (let i = 0; i < top.length; i++) { const j = (i + 1) % top.length; out.push([1, hull([top[i], top[j], low[j], low[i]].map((p) => [p.x, p.y]))]); }
    }
    for (const h of [...(this.map.holes || []), ...(this.run?.gaps || [])]) { // 구멍 안으로 떨어질 때는 카메라 쪽 바닥이 가린다
      const dx = o.x - h.x, dy = o.y - h.y, wide = h.r || Math.abs(tx) * h.hw + Math.abs(ty) * h.hd; if (h.r ? Math.hypot(dx, dy) > h.r + 4 : Math.abs(dx) > h.hw + 4 || Math.abs(dy) > h.hd + 4) continue;
      if (this.edge(h.x + tx * (wide + 10), h.y + ty * (wide + 10)) < 0) continue; // 앞쪽이 트여 있다
      const rim = outline(h, 0, 20).map(([x, y]) => { const q = Cam.raw(x, y, 0); return [q.x, q.y, (x - h.x) * tx + (y - h.y) * ty]; }), x0 = Math.min(...rim.map((p) => p[0])), x1 = Math.max(...rim.map((p) => p[0])), near = rim.filter((p) => p[2] >= -0.01).sort((a, b) => a[0] - b[0]).map((p) => [p[0], p[1]]);
      out.push([1, [[x0 - 200, near[0][1]], ...near, [x1 + 200, near.at(-1)[1]], [x1 + 200, near[0][1] + 900], [x0 - 200, near[0][1] + 900]]]);
    }
    return out;
  },
  // 가려지는 부분을 지우고 그린다. draw(g) 는 g 에 그리는 함수, at 은 화면 자리, size 는 그림이 차지하는 너비와 높이
  masked(g, at, shapes, draw, [w, h] = [300, 260]) {
    if (!shapes.length) { draw(g); return; }
    const s = Quality.pad, W = Math.ceil(w * s), H = Math.ceil(h * s), ox = Math.round((at.x - w / 2) * s), oy = Math.round((at.y - h * 0.76) * s);
    if (!this.pad || this.pad[0].width < W || this.pad[0].height < H) this.pad = makeCanvas(W, H);
    const [c, k] = this.pad; k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-over'; k.globalAlpha = 1; k.imageSmoothingEnabled = false; k.clearRect(0, 0, W, H); k.setTransform(s, 0, 0, s, -ox, -oy);
    k.save(); draw(k); k.restore(); k.globalCompositeOperation = 'destination-out'; k.fillStyle = '#000';
    for (const v of new Set(shapes.map((q) => q[0]))) { k.globalAlpha = v; k.beginPath(); for (const [u, pts] of shapes) if (u === v) { const l = loopOf(pts); l.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); } k.fill(); }
    g.save(); g.setTransform(View.scale / s, 0, 0, View.scale / s, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, W, H, ox, oy, W, H); g.restore();
  },
};
function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) <= (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0])) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(pts), ...half([...pts].reverse())];
}
