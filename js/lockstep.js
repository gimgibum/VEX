'use strict';
// 온라인 대전의 한 판: 모두의 기기가 같은 입력을 가지고 같은 싸움을 한 순간(1/60초)씩 똑같이 계산한다
/* 캐릭터의 자리나 체력은 보내지 않는다. 사람들의 입력만 방장에게 모이고, 방장이 "이번 순간에는 모두 이렇게 눌렀다"는 묶음을 만들어 나누어 준다. 그래서 오가는 양이 아주 적고, 방장만 유리한 판정도 없다.
   그러려면 같은 묶음에서 늘 같은 결과가 나와야 한다.
     무작위는 정해진 씨앗에서 뽑고(rand, pick), 화면에만 쓰는 무작위는 따로 쓴다(fuzz, some)
     싸움의 계산은 화면의 크기나 방향, 누구의 화면인지(mine)에 따라 달라지지 않는다. 그리는 쪽에서 싸움의 값을 바꾸지 않는다
     sin 같은 함수는 js/exact.js 의 것을 쓴다
   그래도 어긋나면 1초마다 견주어 보는 값(sum)으로 알아채고, 방장의 상태로 다시 맞춘다(mend).
   방장은 늦는 사람을 기다리지 않는다. 입력이 늦으면 하던 움직임을 이어 가고, 오래 끊기면 봇이 이어받는다. */

const ACTS = ['jump', 'dodge', 'attack', 'skill1', 'skill2', 'skill3', 'ult'], BYTES = 5, IDLE = new Uint8Array(BYTES).fill(0);
IDLE[2] = 0x88;

// 온라인에서 사람이 조종하는 자리. 입력 한 묶음은 다섯 바이트: 움직임 x, y, [누르는 방향 | 겨눈 방향 << 4](8 이면 없음), [달리기, 공격을 누르고 있음, 마우스], 새로 누른 것
class Pilot {
  constructor() { Object.assign(this, { person: true, mv: { x: 0, y: 0, on: false }, run: false, atk: false, mouse: false, facing: null, sight: null, clock: 0, buffer: new Map() }); }
  put(b, at) {
    const x = (b[at] << 24 >> 24) / 127, y = (b[at + 1] << 24 >> 24) / 127, dir = (n) => (n < 8 ? { x: DIRS[n].x, y: DIRS[n].y } : null); this.clock += STEP;
    this.mv = { x, y, on: x !== 0 || y !== 0 }; this.facing = dir(b[at + 2] & 15); this.sight = dir(b[at + 2] >> 4); this.run = !!(b[at + 3] & 1); this.atk = !!(b[at + 3] & 2); this.mouse = !!(b[at + 3] & 4);
    ACTS.forEach((a, i) => { if (b[at + 4] & (1 << i)) this.buffer.set(a, this.clock); });
  }
  update() {}
  take(a, window = 0.18) { const t = this.buffer.get(a); if (t === undefined || this.clock - t > window) return false; this.buffer.delete(a); return true; }
  held(a) { return a === 'attack' && this.atk; }
  aim(h, basic) { return ((basic || this.mouse) && this.sight) || this.facing; }
}

// 이 기기의 입력을 한 묶음으로 만든다
const Sampler = {
  hand: new Human(),
  reset() { this.hand = new Human(); },
  take() {
    const { hand } = this, h = World.player, b = new Uint8Array(BYTES), way = (v) => (v ? DIRS.indexOf(dirOf(v)) : 8); hand.update(STEP);
    if (h.state === 'out') { if (Input.buffer.has('attack')) Game.follow(1); for (const a of ACTS) Input.buffer.delete(a); return IDLE; } // 탈락한 뒤의 공격 키는 지켜볼 사람을 바꾼다
    if (hand.mv.on) { b[0] = Math.round(hand.mv.x * 127); b[1] = Math.round(hand.mv.y * 127); }
    b[2] = way(hand.facing) | (way(Input.aim ? hand.aim(h, true) : null) << 4); b[3] = (hand.run ? 1 : 0) | (Input.held.has('attack') ? 2 : 0) | (Input.mouse ? 4 : 0);
    ACTS.forEach((a, i) => { if (Input.buffer.delete(a)) b[4] |= 1 << i; }); return b;
  },
};
const merge = (a, b) => { const c = b.slice(); c[4] |= a[4]; if (a[4] & 4 && !(b[4] & 4)) c[2] = (c[2] & 15) | (a[2] & 0xf0); return c; }; // 밀린 입력 둘을 하나로. 누른 것은 잃지 않는다
const calm = (b) => { const c = b.slice(); c[4] = 0; return c; }; // 누르고 있는 것만 남긴다

const Online = {
  match: null, f: 0, over: false, sums: new Map(), base: null, held: [], // held: 자리마다 지금 누르고 있는 것

  // match: { n 몇 번째 판, seed, map, level, lives, seats: [{ slot, id 사람이면 그 이름표 없으면 봇, name, char }] }. me: 내 이름표
  begin(match, me) {
    const map = mapFor(MAPS.find((m) => m.id === match.map), match.seats.length); FX.clear(); World.clear(); if (map !== Arena.map) Arena.load(map); Object.assign(this, { match, f: 0, over: false, held: SLOTS.map(() => IDLE) }); this.sums.clear();
    Object.assign(World, { online: true, training: false, time: 0, combo: 0, comboDmg: 0, best: 0, total: 0, level: LEVELS[match.level], lives: match.lives, player: null }); World.log.length = 0;
    Game.mode = 'play'; Game.intro = 0; Game.end = null; Cam.yaw = Cam.yawTo = 0; Cam.refresh(); Dice.seed(match.seed);
    this.luck(() => {
      Arena.reset(); const spots = match.seats.length > 2 ? map.spawns : [map.spawns[0], Game.across(map.spawns)];
      match.seats.forEach((s, i) => { const h = new Hero(CHARS[s.char], s.slot, s.id ? new Pilot() : new Bot(), spots[i]); h.who = s.name; World.heroes.push(h); if (s.id === me) World.player = h; });
      this.base = new Set(Object.keys(World.heroes[0])); Game.arrive();
    });
    for (const h of World.heroes) h.tone = h.mine ? 'base' : SLOTS[h.slot];
    Sampler.reset(); Game.ready(World.player);
  },
  luck(fn) { Dice.on = true; try { return fn(); } finally { Dice.on = false; } }, // 이 안의 무작위는 모두에게 같다

  // 한 순간. b: 묶음이 든 바이트, at: 시작하는 자리. 앞의 세 바이트는 [사람이 조종하는 자리들, 그 가운데 입력이 달라진 자리들, 다시 맞추면 1]이고, 달라진 자리의 입력만 이어서 담는다(여덟이 싸워도 오가는 양이 적다). 읽은 길이를 돌려준다
  size(b, at) { let n = 0; for (let v = b[at + 1]; v; v >>= 1) n += v & 1; return 3 + BYTES * n; },
  bundle(who) { // who: [자리, 입력] 목록(자리 차례대로)
    const fresh = who.filter(([slot, q]) => q.some((v, i) => v !== this.held[slot][i])), b = new Uint8Array(3 + fresh.length * BYTES); for (const [slot] of who) b[0] |= 1 << slot; fresh.forEach(([slot, q], i) => { b[1] |= 1 << slot; b.set(q, 3 + i * BYTES); }); return b;
  },
  step(b, at, snap) {
    const head = b[at], fresh = b[at + 1]; let k = at + 3; for (let s = 0; s < 8; s++) if (fresh & (1 << s)) { this.held[s] = b.slice(k, k + BYTES); k += BYTES; }
    this.luck(() => {
      World.time += STEP; if (b[at + 2] & 1) this.mend(snap);
      for (const h of World.heroes) { const on = head & (1 << h.slot); if (on) { if (h.human) h.ctl.put(this.held[h.slot], 0); } else if (h.human) { h.ctl = new Bot(); h.human = false; h.left = true; if (!h.mine) toast(`${h.who} 님이 나가서 봇이 이어받습니다`); } }
      if (!this.over) {
        Game.intro = Math.min(1, Game.intro + STEP / 1.9); FX.shake = Math.max(0, FX.shake - STEP * 22);
        World.update(STEP); FX.update(STEP); if (Game.end && (Game.end.t -= STEP) <= 0) this.over = true;
      }
    });
    this.held = this.held.map((q) => (q[4] ? calm(q) : q)); // 새로 누른 것은 그 순간에만 남는다
    this.f++; if (this.f % 60 === 0) { this.sums.set(this.f, this.sum()); this.sums.delete(this.f - 1800); }
    return k - at;
  },

  /* ---- 어긋났는지 견주어 보고 다시 맞추기 ---- */
  sum() {
    const f = new Float64Array(1), w = new Uint32Array(f.buffer); let h = 2166136261; const add = (v) => { f[0] = v; h = Math.imul(h ^ w[0], 16777619); h = Math.imul(h ^ w[1], 16777619); }, str = (s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); };
    add(World.time); add(Dice.a); add(Dice.b); add(Dice.n); add(World.shots.length); add(World.zones.length);
    for (const p of World.heroes) { for (const v of [p.x, p.y, p.z, p.vx, p.vy, p.vz, p.hp, p.mp, p.lives, p.st, p.t, p.safe, p.dodgeCd, p.tired, p.look.x, p.look.y, p.venom, p.chill, p.jam, p.lull, p.cd.skill1, p.cd.skill2, p.cd.skill3, p.cd.ult]) add(v); str(p.state); str(p.name); }
    for (const l of [World.shots, World.zones]) for (const s of l) { add(s.x); add(s.y); add(s.t); }
    return h >>> 0;
  },
  KEEP: ['x', 'y', 'z', 'vx', 'vy', 'vz', 'base', 'hp', 'mp', 'lives', 'kos', 'place', 'state', 'st', 'cd', 'dodgeCd', 'tired', 'safe', 'look', 'deck'],
  // 날아가는 것과 쓰던 기술을 모두 거두고 모두를 가만히 선 상태로 되돌린다. 자리와 체력은 방장이 보낸 것(snap)으로 덮는다
  mend(snap) {
    for (const k of ['shots', 'zones', 'cages']) World[k] = []; World.still = null; FX.later.length = 0; Dice.seed(snap.seed);
    World.time = snap.time; Game.intro = snap.intro; Game.end = snap.end; Arena.reset();
    World.heroes.forEach((h, i) => {
      for (const k of Object.keys(h)) if (!this.base.has(k) && !['who', 'left', 'deck'].includes(k)) delete h[k];
      Object.assign(h, { act: null, name: '', t: 0, cue: 0, step: 0, stepT: 0, turn: 1, tell: null, grip: null, more: null, ward: null, tags: {}, chill: 0, venom: 0, venomT: 0, venomBy: null, drag: 0, mute: 0, slick: 0, thaw: 0, deep: 0, jam: 0, lull: 0, juggle: 0, by: null, byT: 0, landed: -9, air: false, airUsed: false, stun: 0, smackT: 0, padT: 0 });
      for (const k of this.KEEP) if (snap.heroes[i][k] !== undefined) h[k] = structuredClone(snap.heroes[i][k]); h.aspect();
      if (!['fall', 'gone', 'drop', 'out', 'win'].includes(h.state)) { h.to('free'); h.z = 0; } h.from = { x: h.x, y: h.y }; h.ctl = h.human ? new Pilot() : new Bot(); delete h.was;
    });
  },
  // 방장이 다시 맞출 때 보낼 상태. 다음 순간을 계산하기 바로 전의 것이다
  photo() { return { seed: (Math.random() * 2 ** 31) | 0, time: World.time + STEP, intro: Game.intro, end: Game.end, heroes: World.heroes.map((h) => Object.fromEntries(this.KEEP.map((k) => [k, structuredClone(h[k])]))) }; },

  // 마지막 순위: 남은 쪽이 위이고, 여럿 남았으면 목숨과 체력이 많은 쪽이 위다
  ranks() { return [...World.heroes].sort((a, b) => a.place - b.place); },
  // 결과가 나온 뒤. 화면 뒤에서는 이 기기 혼자 이어 간다
  rest() { World.online = false; for (const h of World.heroes) if (h.human) h.ctl = new Pilot(); },
  stop() { this.match = null; World.online = false; World.player = null; },
};

/* 규칙의 지문: 서로 다른 버전(새로 고치지 않은 화면)끼리 싸우면 결과가 갈라지므로 방에 들어올 때 견준다 */
const RULEBOOK = (() => {
  let h = 2166136261; const seen = new Set(), str = (s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); };
  const walk = (v) => {
    if (v === null || typeof v !== 'object' && typeof v !== 'function') { str(String(v)); return; } if (seen.has(v)) return; seen.add(v);
    if (typeof v === 'function') { str(Function.prototype.toString.call(v)); return; } if (v instanceof Map || v instanceof Set) { walk([...v]); return; }
    for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(v))) { str(k); walk(d.get || d.value); }
  };
  for (const v of [RULES, CHARS, MAPS, mapFor, roomy, LEVELS, World, Arena, Dice, FX, Actor, Hero, Shot, Zone, Bot, Pilot, Online, strike, dirOf, eight, tag, gripped, rimDist, easeOut, Math.sin, Math.atan2, STEP, '통신 2']) walk(v); // 주고받는 방법을 바꾸면 끝의 수를 올린다
  return (h >>> 0).toString(36);
})();

/* ---------- 묶음을 나누는 쪽(방장)과 받는 쪽 ----------
   손님 → 방장 [1, 판, 받은 데까지 u32, 첫 입력의 번호 u32, 입력의 수, 보낸 때 u16, 왕복 시간 u16, 입력…]
   방장 → 손님 [2, 판, 첫 순간 u32, 순간의 수, 받은 입력의 번호 u32, 손님이 보낸 때 u16, 그 뒤로 지난 시간 u8, 묶음…]
   빠르지만 잃어버릴 수 있는 통로로 보내므로 방금 보낸 것을 몇 개 겹쳐 싣고(SPARE), 그래도 빠진 것이 있으면 받은 데부터 다시 보낸다.
   받았다는 말이 올 때까지 모두 거듭 실으면, 길이 좁거나 먼 곳에서 보낼 것이 점점 불어나 몇 초씩 늦어진다. 넷이 넘으면 두 순간마다 한 번씩 보낸다 */
const SPARE = 5, MAXWANT = 5, GROW = 0.5, EASE = 0.25, flight = (rtt) => Math.round(rtt / 1000 / STEP) + 6; // flight: 보낸 것을 받았다는 말이 올 때까지의 순간 수
const now16 = () => Math.floor(performance.now()) & 0xffff;

class Lead {
  constructor(match, me, guests) { // guests: [이름표, Link] 목록
    Object.assign(this, { match, log: [], own: [], last: IDLE, wait: 1, t: 0, beat: 0, tail: 0, rtt: 0, here: false, fix: false, fixed: -999, begun: false, since: performance.now() }); this.slot = match.seats.find((s) => s.id === me).slot;
    this.guests = new Map(guests.map(([id, link]) => [id, { id, link, slot: match.seats.find((s) => s.id === id).slot, ready: false, queue: [], next: 0, ack: 0, sent: 0, again: 0, last: IDLE, idle: 0, low: 99, n: 0, extra: 0, rtt: 60, stamp: 0, at: performance.now() }]));
  }
  ready(id) { const g = this.guests.get(id); if (g) g.ready = true; }
  drop(id) { this.guests.delete(id); }
  get done() { return Online.over && (this.tail > 300 || [...this.guests.values()].every((g) => g.ack >= Online.f)); }
  get waiting() { return !this.begun; }

  receive(id, buf) {
    const g = this.guests.get(id), v = new DataView(buf); if (!g || buf.byteLength < 15 || v.getUint8(0) !== 1 || v.getUint8(1) !== (this.match.n & 255)) return; const first = v.getUint32(6), count = v.getUint8(10), b = new Uint8Array(buf);
    g.ack = Math.max(g.ack, Math.min(v.getUint32(2), Online.f)); g.stamp = v.getUint16(11); g.at = performance.now(); g.rtt += (Math.min(1000, v.getUint16(13)) - g.rtt) * 0.05;
    for (let i = 0; i < count; i++) if (first + i === g.next && 15 + (i + 1) * BYTES <= b.length) { g.queue.push(b.slice(15 + i * BYTES, 20 + i * BYTES)); g.next++; }
  }
  // 손님의 이번 입력. 늦으면 하던 것을 이어 가고, 밀려 있으면 둘을 하나로 합쳐 따라잡는다
  turn(g) {
    if (!g.queue.length) { g.low = 0; return (g.last = ++g.idle > 30 ? IDLE : calm(g.last)); } g.idle = 0; let b = g.queue.shift(); while (g.queue.length > 20) b = merge(b, g.queue.shift());
    g.low = Math.min(g.low, g.queue.length); if (++g.n >= 45) { g.extra = g.low; g.low = 99; g.n = 0; } if (g.extra > 0 && g.queue.length) { g.extra--; b = merge(b, g.queue.shift()); }
    return (g.last = b);
  }
  tick() {
    this.beat++; if (!this.begun) { if ((!this.here || [...this.guests.values()].some((g) => !g.ready)) && performance.now() - this.since < 25000) return; this.begun = true; }
    if (Online.over) { if (++this.tail % 3 === 0) this.send(); return; }
    for (const g of this.guests.values()) if (performance.now() - g.link.heard > 8000 || Online.f - g.ack > 3600) { this.drop(g.id); g.link.tell({ t: 'dropped', n: this.match.n }); }
    if (++this.t % 60 === 0) { const l = [...this.guests.values()]; this.rtt = l.length ? l.reduce((s, g) => s + g.rtt, 0) / l.length : 0; this.wait = l.length ? clamp(Math.round(this.rtt / 2 / (STEP * 1000)) + 1, 1, 5) : 0; } // 방장의 입력도 손님들만큼 늦춘다
    this.own.push(Sampler.take()); let mine = this.own.length > this.wait ? this.own.shift() : calm(this.last); if (this.own.length > this.wait) mine = merge(mine, this.own.shift()); this.last = mine;
    const who = [[this.slot, mine], ...[...this.guests.values()].map((g) => [g.slot, this.turn(g)])].sort((a, b) => a[0] - b[0]), b = Online.bundle(who); let snap = null;
    if (this.fix && Online.f - this.fixed > 180) { b[2] = 1; snap = Online.photo(); this.fix = false; this.fixed = Online.f; for (const g of this.guests.values()) g.link.tell({ t: 'snap', n: this.match.n, f: Online.f, s: snap }); snap = JSON.parse(JSON.stringify(snap)); }
    this.log.push(b); this.send(Online.f + 1); Online.step(b, 0, snap);
  }
  send(to = Online.f) {
    for (const g of this.guests.values()) {
      if (this.guests.size > 2 && !Online.over && (this.beat + g.slot) & 1) continue; const wait = flight(g.rtt); let from = Math.max(g.ack, g.sent - SPARE); if (g.ack < from - wait && this.beat > g.again) { from = g.ack; g.again = this.beat + wait; }
      const part = []; let size = 16; for (let f = from; f < to && part.length < 200 && size < 1100; f++) { part.push(this.log[f]); size += this.log[f].length; } if (!part.length) continue;
      const out = new Uint8Array(size), v = new DataView(out.buffer); v.setUint8(0, 2); v.setUint8(1, this.match.n & 255); v.setUint32(2, from); v.setUint8(6, part.length); v.setUint32(7, g.next); v.setUint16(11, g.stamp); v.setUint8(13, Math.min(255, performance.now() - g.at)); let at = 16; for (const p of part) { out.set(p, at); at += p.length; } if (g.link.push(out.buffer)) g.sent = Math.max(g.sent, from + part.length);
    }
  }
  check(id, { f, h }) { const mine = Online.sums.get(f); if (this.guests.has(id) && mine !== undefined && f > this.fixed + 60 && mine !== h) { this.fix = true; this.broke = (this.broke || 0) + 1; console.warn('싸움이 어긋나 다시 맞춥니다', f); } }
}

class Follow {
  constructor(match, me, link) { Object.assign(this, { match, link, me, seq: 0, sent: [], got: new Map(), have: 0, snaps: new Map(), low: 99, n: 0, extra: 0, gap: 0, want: 1, beat: 0, again: 0, rtt: 60, stall: 0, tail: 0, many: match.seats.filter((s) => s.id).length > 3 }); }
  get done() { return Online.over && this.tail > 90; }
  get waiting() { return !this.have; }
  snap(m) { this.snaps.set(m.f, m.s); }
  receive(buf) {
    const v = new DataView(buf); if (buf.byteLength < 16 || v.getUint8(0) !== 2 || v.getUint8(1) !== (this.match.n & 255)) return; const from = v.getUint32(2), count = v.getUint8(6), took = v.getUint32(7), b = new Uint8Array(buf); let at = 16;
    for (let i = 0; i < count && at < b.length; i++) { const len = Online.size(b, at); if (at + len > b.length) break; if (from + i >= this.have) this.got.set(from + i, b.subarray(at, at + len)); at += len; } while (this.got.has(this.have)) this.have++;
    while (this.sent.length && this.sent[0][0] < took) this.sent.shift(); const trip = (now16() - v.getUint16(11) - v.getUint8(13)) & 0xffff; if (v.getUint8(13) < 255 && trip < 2000) this.rtt += (trip - this.rtt) * 0.05;
  }
  tick() {
    this.beat++; if (Online.over) { if (++this.tail % 3 === 0) this.send(); return; }
    let hit = false; if (this.have) { const b = Sampler.take(); hit = b[4] > 0; this.sent.push([this.seq++, b]); if (this.sent.length > 240) this.sent.shift(); } if (!this.many || hit || this.beat & 1) this.send(); // 새로 누른 것은 바로 보낸다
    // 모아 둔 묶음이 늘 want 보다 많이 남아돌면 조금 빨리 돌려 늦음을 줄이고, 모자라면 한 번 쉬면서 저절로 여유가 생긴다. want: 통신이 들쭉날쭉할수록 더 모아 둔다. 멈칫할 때마다 늘고 한동안 괜찮으면 준다
    let n = 1; const lead = this.have - Online.f; if (lead > this.want + 12) n = Math.min(10, 1 + (lead >> 2)); else if (this.extra > 0 && --this.gap <= 0) { this.extra--; this.gap = 6; n = 2; }
    for (; n > 0 && Online.f < this.have && !Online.over; n--) { const b = this.got.get(Online.f); let s = null; if (b[2] & 1) { s = this.snaps.get(Online.f); if (!s) break; this.snaps.delete(Online.f); } this.got.delete(Online.f); Online.step(b, 0, s); this.stall = -1; if (Online.f % 60 === 0) this.link.tell({ t: 'sum', n: this.match.n, f: Online.f, h: Online.sums.get(Online.f) }); }
    if (++this.stall > 0 && this.have) this.want = Math.min(MAXWANT, this.want + GROW); this.low = Math.min(this.low, this.have - Online.f); if (++this.n >= 45) { if (this.low > 0) this.want = Math.max(1, this.want - EASE); this.extra = Math.max(0, Math.floor(this.low - this.want)); this.low = 99; this.n = 0; }
  }
  send() {
    let from = Math.max(0, this.sent.length - 8); if (from > flight(this.rtt) && this.beat > this.again) { from = 0; this.again = this.beat + flight(this.rtt); } // 오래 받았다는 말이 없으면 처음부터 다시 보낸다
    const list = this.sent.slice(from, from + 200), first = list[0]?.[0] ?? this.seq, count = list.length, out = new Uint8Array(15 + count * BYTES), v = new DataView(out.buffer);
    v.setUint8(0, 1); v.setUint8(1, this.match.n & 255); v.setUint32(2, this.have); v.setUint32(6, first); v.setUint8(10, count); v.setUint16(11, now16()); v.setUint16(13, Math.round(this.rtt)); list.forEach(([, b], i) => out.set(b, 15 + i * BYTES)); this.link.push(out.buffer);
  }
}
