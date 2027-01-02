'use strict';
// 봇: 상대를 고르고, 다가가고, 붉은 범위로 예고한 다음 공격한다. 벼랑 끝은 피해 다니지만, 기술을 쓰는 사이에 상대가 움직이면 헛디디기도 한다.

// 봇의 세기. power 주는 피해의 배수, tell 예고하는 시간의 배수, rest 다음 공격까지 쉬는 시간의 배수, wit 피하고 받아칠 확률의 배수
const LEVELS = {
  easy: { name: '쉬움', power: 0.55, tell: 1.4, rest: 1.7, wit: 0.4 },
  normal: { name: '보통', power: 0.8, tell: 1, rest: 1, wit: 1 },
  hard: { name: '어려움', power: 1, tell: 0.7, rest: 0.55, wit: 2.2 },
};
World.level = LEVELS.normal;

class Bot {
  constructor() { Object.assign(this, { mv: { x: 0, y: 0, on: false }, run: false, facing: null, queue: new Map(), cd: rand(1.8, 3.4), target: null, think: 0, side: pick([-1, 1]), seen: null, memo: {}, wayT: 0, way: null }); }
  take(a) { return this.queue.delete(a); }
  held() { return false; }
  aim() { return null; }
  press(a) { this.queue.set(a, 0.25); }

  choose(h) { // 가까운 상대일수록 잘 고르고, 이미 둘이 노리는 상대는 피한다
    let best = null, low = Infinity;
    for (const f of World.heroes) {
      if (f === h || f.dead || f.state === 'win') continue;
      const crowd = World.heroes.filter((o) => o !== h && o.ctl.target === f).length, v = groundDist(h, f) * rand(0.7, 1.3) + crowd * 90;
      if (v < low) { low = v; best = f; }
    }
    this.target = best;
  }

  update(dt, h) {
    for (const [k, t] of this.queue) if (t - dt <= 0) this.queue.delete(k); else this.queue.set(k, t - dt);
    this.cd -= dt;
    if ((this.think -= dt) <= 0 || !this.target || this.target.dead) { this.think = rand(1.6, 3.4); this.side = pick([-1, 1]); this.choose(h); }
    this.mv = { x: 0, y: 0, on: false }; this.run = false;
    const ice = World.heroes.find((f) => f !== h && ['frozen', 'bound'].includes(f.state) && f.by === h && groundDist(f, h) < 240); if (ice) { this.target = ice; this.cd = Math.min(this.cd, 0); } // 얼리거나 묶어 둔 상대부터 친다
    const T = this.target;
    if (h.state !== 'free' || !T) return;
    const dx = T.x - h.x, dy = T.y - h.y, d = Math.hypot(dx, dy) || 1, to = { x: dx / d, y: dy / d };

    const m = h.more; if (m && (!m.use || m.use(h, T, d)) && !(h.mute > 0) && this.sure(h, m.act, to)) { this.facing = to; if (!h.act || h.t > h.act.chain) h.turnTo(to); this.press(m.name); } // 이어서 누르는 기술
    if (h.act) { // 맞혔으면 이어서 친다
      if (h.act.steer || h.act.track) {
        this.facing = to; const e = Arena.edge(h.x + to.x * 30, h.y + to.y * 30), q = h.name === 'skill1' && h.skate?.v;
        if (d > 26 && e > 16) this.mv = { ...to, on: false };
        if (q && Arena.edge(h.x + q.x * 50, h.y + q.y * 50) < 10) { this.mv = { ...Arena.inward(h.x, h.y), on: false }; this.press('skill1'); } // 미끄러지다가 벼랑이 가까우면 멈춰 돈다
      } // 움직이면서 쓰는 기술은 상대를 따라간다
      if (h.name.startsWith('atk') && h.step < 4 && h.t > h.act.chain - 0.05 && World.time - h.landed < 0.45 && d < (h.kit.range ? 190 : 70)) { this.facing = to; h.turnTo(to); if (rand() < 0.5) this.press('attack'); }
      return;
    }
    if (h.tell) { this.facing = to; return; }
    this.facing = to;
    if (this.evade(h)) return;

    if ((this.wayT -= dt) <= 0) { this.wayT = rand(0.15, 0.3); this.way = Arena.route(h, T, this.memo); } // 벽이나 벼랑이 막고 있으면 돌아가는 길
    const way = this.way, off = this.drift(to, d), ready = !way && this.cd <= 0 && Arena.sees(h, T) && ['free', 'hurt', 'frozen', 'bound'].includes(T.state) && T.safe < 0.2;
    if (ready) { const plan = this.attack(h, T, d, off); if (plan) { this.cd = rand(1, 2.3) * World.level.rest; h.tell = { ...plan, dur: plan.dur * World.level.tell * (T.state === 'bound' && T.by === h ? 0.3 : 1), // 붙들어 둔 상대는 뜸 들이지 않고 친다
      t: 0, reach: h.kit.reach[plan.name] }; if (T.mine) Sound.warn(); return; } }

    // 움직일 쪽: 칠 준비가 됐으면 다가가고, 아니면 거리를 두고 옆으로 돈다
    const risk = Arena.danger(h); if (risk?.hop) this.press('jump'); else if (risk) { if (risk.jump) this.press('jump'); this.mv = { ...risk, on: true }; this.run = true; this.facing = risk; return; }
    if (way) { this.mv = { ...way, on: true }; this.run = d > 150; this.facing = way; this.hop(h, T, d); return; }
    const far = h.kit.range, want = far ? (ready ? far * 0.85 : far) : ready || d > 130 ? 40 : 84, go = { x: 0, y: 0 };
    const near = clamp((d - want) / 30, -1, 1);
    go.x += to.x * near; go.y += to.y * near;
    if (ready && far && Math.abs(off) > 6) { const k = Math.sign(off) * 0.9; go.x += to.y * k; go.y -= to.x * k; } // 멀리서 쏘는 캐릭터는 쏠 줄에 맞춰 선다
    if (!ready) { go.x += -to.y * this.side * 0.6; go.y += to.x * this.side * 0.6; }
    const brink = Arena.map.brink || 54, e = Arena.edge(h.x, h.y);
    if (e < brink) { const k = ((brink - e) / brink) * 1.7; go.x += Arena.inX * k; go.y += Arena.inY * k; }
    for (const p of Arena.blocks) { // 기둥과 바위는 옆으로 돌아간다
      if (!p.r || p.h <= (h.base || 0) + STAIR) continue; const px = h.x - p.x, py = h.y - p.y, q = Math.hypot(px, py) || 1;
      if (q < p.r + 32) { const s = Math.sign(px * go.y - py * go.x) || 1; go.x += (-py / q) * s * 0.9 + (px / q) * 0.6; go.y += (px / q) * s * 0.9 + (py / q) * 0.6; }
    }
    const l = Math.hypot(go.x, go.y);
    if (l > 0.22) { this.mv = { x: go.x / l, y: go.y / l, on: true }; this.run = d > 150 && e > 30; if (d > 110) this.facing = this.mv; }
    this.hop(h, T, d);
  }
  // 상대가 높은 단 위에 있으면 뛰어오른다
  hop(h, T, d) { if ((T.base || 0) > (h.base || 0) + STAIR && T.z <= 2 && d < 78 && d > 20 && rand() < 0.06) { this.press('jump'); this.mv = { x: (T.x - h.x) / d, y: (T.y - h.y) / d, on: true }; } }

  // 받아치는 기술이 있으면 공격이 나오려는 순간에 가끔 쓴다
  parry(h) {
    for (const s in h.kit.when || {}) {
      if (h.kit.when[s] !== 'guard' || h.cd[s] > 0 || h.mute > 0 || h.mp < h.kit.skills[s].mp) continue;
      const f = World.heroes.find((q) => q !== h && q.exposed && groundDist(q, h) < 80 && ((q.tell && q.tell.t > q.tell.dur - 0.12) || (q.act && q.name !== 'dodge' && q.t < 0.05))); if (!f || this.wary === f.from + f.st) continue;
      this.wary = f.from + f.st; if (rand() > 0.3 * World.level.wit) continue; this.facing = { x: f.x - h.x, y: f.y - h.y }; h.turnTo(this.facing); this.press(s); return true;
    }
    return false;
  }

  // 이 기술로 나아갈 자리에 바닥이 있는지. goes: 기술을 쓰면 몸이 움직이는 거리(없으면 glide 의 거리)
  sure(h, name, to) {
    const a = h.kit.actions[name], go = a && !name.startsWith('atk') ? a.goes ?? a.glide?.[2] ?? 0 : 0; if (!go) return true;
    const v = eight(to); return [0.5, 1].every((k) => Arena.edge(h.x + v.x * go * k, h.y + v.y * go * k) > 14);
  }

  // 상대가 여덟 방향 가운데 가장 가까운 쪽에서 옆으로 얼마나 벗어나 있는지. 부호는 돌아야 할 쪽
  drift(to, d) {
    const v = World.online ? to : Cam.toView(to), a = Math.atan2(v.y, v.x), q = Math.round(a / (TAU / 8)) * (TAU / 8);
    return d * Math.sin(q - a);
  }
  // kit.ai: [기술, 가까운 쪽, 먼 쪽, 쓸 확률, 예고 시간, 옆으로 벗어나도 되는 거리]. 위에서부터 고른다. 매 순간 고르므로 먼 거리 기술은 확률을 낮게 둔다
  attack(h, T, d, off) {
    if (Math.abs(T.z) > 30) return null;
    for (const [name, near, far, p, dur, wide = 99] of h.kit.ai) {
      const def = h.kit.skills[name];
      if ((name === 'attack' && h.tired > 0) || d < near || d > far || Math.abs(off) > wide || (def && (h.cd[name] > 0 || h.mp < def.mp || h.mute > 0 || (typeof h.kit.when?.[name] === 'function' && !h.kit.when[name](h, T)) || h.more?.name === name)) || !this.sure(h, name, { x: T.x - h.x, y: T.y - h.y }) || rand() > p) continue;
      return { name, dur };
    }
    return null;
  }

  // 자기를 향한 공격이 막 나올 때 가끔 피한다. 벼랑 쪽으로는 피하지 않는다.
  evade(h) {
    for (const f of World.heroes) { const a = f.act; if (f === h || !a?.leap || h.air) continue; const at = a.leap[0] + groundDist(f, h) / a.leap[1]; if (f.t < at - 0.25 || f.t > at - 0.1 || this.seen === f.from) continue; this.seen = f.from; if (rand() < 0.4 * World.level.wit) { this.press('jump'); return true; } } // 바닥을 쓸고 오는 공격은 뛰어넘는다
    if (this.parry(h)) return true;
    if (h.dodgeCd > 0) return false;
    for (const f of World.heroes) {
      if (f === h || !f.act || f.name === 'dodge' || f.t > 0.12) continue;
      const dx = h.x - f.x, dy = h.y - f.y, d = Math.hypot(dx, dy) || 1;
      if (d > 90 || (dx * f.look.x + dy * f.look.y) / d < 0.6) continue;
      if (this.seen === f.from) return false;
      this.seen = f.from; // 한 번의 공격에는 한 번만 생각한다
      if (rand() > 0.16 * World.level.wit) return false;
      const way = [-1, 1].map((s) => ({ x: (-dy / d) * s, y: (dx / d) * s })).sort((a, b) => Arena.edge(h.x + b.x * 70, h.y + b.y * 70) - Arena.edge(h.x + a.x * 70, h.y + a.y * 70))[0];
      if (Arena.edge(h.x + way.x * 80, h.y + way.y * 80) < 24) return false;
      this.mv = { ...way, on: true }; this.facing = way; this.press('dodge');
      return true;
    }
    return false;
  }
}
