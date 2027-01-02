'use strict';
// 온라인 대전의 방: 만들기, 코드나 링크로 들어가기, 자리와 캐릭터와 조건, 시작과 끝
/* 방장의 화면이 방을 맡는다. 손님은 방장하고만 이어지고, 바뀐 것을 방장에게 말하면 방장이 모두에게 방의 상태(room)를 통째로 돌린다.
   주고받는 말(ctl): 손님 hello me loaded sum bye, 방장 room no start snap dropped bye, 둘 다 beat. 싸우는 동안의 입력은 js/lockstep.js 가 fast 로 나른다 */

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 헷갈리는 글자(I, L, O, 0, 1)는 쓰지 않는다
const SIZES = [2, 4, 6, 8]; // 방의 자리 수
const FILL = [['none', '없음'], ...Object.entries(LEVELS).map(([k, l]) => [k, l.name])];
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

const Room = {
  NAME: 'noir.name', live: false, host: false, code: '', id: '', signal: null, links: new Map(), early: new Map(), loop: null, pace: new Pace(), at: 0, beat: 0, count: 0,
  state: null, // { seats: [null 또는 { id, name, char, ready }] 자리 수만큼, map, level 빈자리를 채울 봇(none 이면 비워 둔다), lives, playing }
  invite: '', name: '', timers: [],

  init() {
    try { this.name = this.tidy(localStorage.getItem(this.NAME) || ''); } catch { /* 저장소를 쓸 수 없으면 새 이름으로 시작한다 */ } this.named = !!this.name; this.name ||= '손님' + (100 + Math.floor(Math.random() * 900));
    const name = $('net-name'), code = $('net-code'), on = (id, fn) => $(id).addEventListener('click', fn); name.value = this.name;
    name.addEventListener('change', () => { name.value = this.name = this.tidy(name.value) || this.name; try { localStorage.setItem(this.NAME, this.name); } catch { /* 이번에만 쓴다 */ } });
    code.addEventListener('input', () => { code.value = this.clean(code.value); });
    on('mode-net', () => { Sound.unlock(); Sound.just(); Menu.take(); this.enter(); $('online').classList.toggle('invited', !!this.invite); if (!this.invite) return; code.value = this.invite; if (this.named) this.join(this.invite); else { this.say('이름을 정하고 들어가기를 누르세요'); name.select(); } }); on('net-make', () => this.create()); on('net-back', () => { this.close(); Game.title(); });
    $('net-join').addEventListener('submit', (e) => { e.preventDefault(); const c = this.clean(code.value); if (c.length === 5) this.join(c); else this.say('코드는 다섯 글자입니다'); });
    on('room-link', () => this.share()); on('room-out', () => this.leave()); on('room-go', () => this.go()); on('room-map', () => { if (this.host && !this.state.playing) { Menu.map = this.state.map; Menu.maps('room'); } }); on('room-skills', () => { Sound.unlock(); Sound.swing(1); Menu.enter('room'); }); on('to-room', () => this.show());
    for (const kit of Object.values(CHARS)) { const b = Menu.card(kit); b.addEventListener('click', () => this.choose(kit.id)); $('room-chars').append(b); }
    const look = () => { const c = this.clean(location.hash.slice(1)); this.invite = c.length === 5 ? c : ''; const b = $('mode-net'); b.classList.toggle('call', !!this.invite); b.querySelector('b').textContent = this.invite ? '초대받은 방' : '온라인 대전'; b.querySelector('small').textContent = this.invite ? this.invite + ' 방으로 들어가기' : '친구와 싸우기'; };
    look(); addEventListener('hashchange', look); addEventListener('pagehide', () => this.shout({ t: 'bye' }));
  },
  tidy: (s) => String(s).replace(/[\p{C}\p{Z}]+/gu, ' ').trim().slice(0, 10), // 이름에 쓸 수 없는 글자를 지운다
  clean: (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5),

  /* ---- 들어가는 화면 ---- */
  enter(msg = '') { this.close(); World.clear(); Online.stop(); Game.go('online'); this.busy(false); this.say(msg); },
  say(msg, wait) { const p = $('net-msg'); p.textContent = msg; p.classList.toggle('wait', !!wait); },
  busy(on) { for (const id of ['net-make', 'net-enter']) $(id).disabled = on; },
  after(s, fn) { this.timers.push(setTimeout(fn, s * 1000)); },
  quit() { for (const t of this.timers) clearTimeout(t); this.timers = []; },
  // 방과 이어진 것을 모두 닫는다
  close() { this.quit(); this.shout({ t: 'bye' }); const { signal, links } = this; this.links = new Map(); this.signal = null; this.live = false; this.loop = null; this.state = null; this.early.clear(); for (const l of links.values()) l.close(); setTimeout(() => signal?.close(), 300); this.clock(false); },
  leave(msg) { this.close(); Online.stop(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); dispatchEvent(new Event('hashchange')); if (msg) this.enter(msg); else Game.title(); },
  able() { if (window.RTCPeerConnection) return true; this.say('이 브라우저에서는 온라인 대전을 할 수 없습니다'); return false; },

  create(again) {
    if (!this.able()) return; this.close(); Sound.unlock(); this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => LETTERS[b % LETTERS.length]).join(''); this.host = true; this.id = 'host'; this.live = true; this.found = false;
    this.state = { seats: Array.from({ length: this.last?.size || 8 }, (_, i) => (i ? null : { id: 'host', name: this.name, char: Menu.pick, ready: true })), map: this.last?.map || 'abyss', level: this.last?.level || 'none', lives: this.last?.lives || 3, playing: false };
    this.signal = new Signal(this.code, 'host', { ready: () => { this.found = true; this.draw(); }, got: (from, b) => this.knock(from, b), taken: () => { if (this.links.size) return; this.create(true); } });
    this.after(12, () => { if (!this.found) { this.lost = true; this.draw(); } }); this.lost = false; this.clock(true); this.show(); if (!again) Sound.just();
  },
  join(code) {
    if (!this.able()) return; this.close(); this.code = code; this.host = false; this.id = token(8); this.live = true; let heard = false; const since = performance.now(); $('net-code').value = code; this.busy(true); this.say(`${code} 방을 찾는 중입니다`, true);
    const fail = (msg) => { if (this.live && !this.state) this.enter(msg); }, none = () => { if (!heard) fail(`${code} 방을 찾지 못했습니다. 코드를 확인하거나, 방장의 화면이 열려 있는지 물어보세요`); };
    this.signal = new Signal(code, this.id, { got: (from, b) => { if (from !== 'host') return; if (!heard && b.sdp) { heard = true; this.say('방장과 연결하는 중입니다', true); } link.hear(b); }, missing: () => this.after(Math.max(1.5, 9 - (performance.now() - since) / 1000), none) });
    const link = new Link(this.signal, 'host', true, { open: () => link.tell({ t: 'hello', v: RULEBOOK, name: this.name, char: Menu.pick }), ctl: (m) => this.heed(m), fast: (b) => this.loop?.receive(b), close: (was) => { if (this.links.get('host') !== link) return; if (was || this.state) this.leave('방장과 연결이 끊겼습니다'); else fail('연결하지 못했습니다. 회사나 학교의 인터넷은 막혀 있을 수 있습니다. 다른 인터넷으로 해 보세요'); } });
    this.links.set('host', link); this.after(14, none); this.after(32, () => fail('연결하지 못했습니다. 잠시 뒤에 다시 해 보세요')); this.clock(true);
  },

  /* ---- 방장이 하는 일 ---- */
  knock(from, b) { // 손님이 보낸 쪽지
    let link = this.links.get(from); if (link) { link.hear(b); return; } const early = this.early.get(from) || []; if (!b.sdp) { if (this.early.size < 30 && early.length < 40) this.early.set(from, [...early, b]); return; } // offer 보다 먼저 온 candidate
    if (this.links.size > 16) return; link = new Link(this.signal, from, false, { ctl: (m) => this.hear(from, m), fast: (d) => this.loop?.receive?.(from, d), close: () => this.part(from) }); this.links.set(from, link); link.hear(b).then(() => { for (const c of early) link.hear(c); }); this.early.delete(from);
    setTimeout(() => { if (!this.seat(from)) link.close(); }, 40000);
  },
  seat(id) { return this.state?.seats.find((s) => s?.id === id); },
  hear(from, m) {
    const link = this.links.get(from), s = this.seat(from), { state } = this; if (!link || !state) return; const char = (c) => (typeof c === 'string' && Object.hasOwn(CHARS, c) ? c : 'noir');
    if (m.t === 'hello' && !s) {
      const no = (why) => { link.tell({ t: 'no', why }); setTimeout(() => link.close(), 400); }; if (m.v !== RULEBOOK) { no('version'); return; } const i = state.seats.indexOf(null); if (i < 0) { no('full'); return; }
      const name = this.tidy(m.name || '') || '손님'; state.seats[i] = { id: from, name, char: char(m.char), ready: false }; toast(`${name} 님이 들어왔습니다`); Sound.sparkle(); this.cast();
    } else if (!s) return;
    else if (m.t === 'me') { if (m.char !== undefined) s.char = char(m.char); if (m.ready !== undefined) s.ready = m.ready === true; this.cast(); }
    else if (m.t === 'loaded') { if (m.n === this.count) { if (this.loop) this.loop.ready(from); else this.soon?.push(from); } } else if (m.t === 'sum') { if (m.n === this.count) this.loop?.check?.(from, m); } else if (m.t === 'bye') link.close();
  },
  part(id) { // 손님이 떠났다
    this.links.delete(id); this.signal?.forget(id); this.loop?.drop?.(id); const i = this.state ? this.state.seats.findIndex((s) => s?.id === id) : -1; if (i < 0) return;
    if (!this.state.playing) toast(`${this.state.seats[i].name} 님이 나갔습니다`); this.state.seats[i] = null; this.cast();
  },
  cast() { for (const [id, l] of this.links) if (this.seat(id)) l.tell({ t: 'room', s: this.state }); this.draw(); },
  shout(m) { for (const l of this.links.values()) l.tell(m); },
  set(k, v) { if (!this.host || this.state.playing) return; this.state[k] = v; this.keep(); this.cast(); },
  keep() { const { map, level, lives, seats } = this.state; this.last = { map, level, lives, size: seats.length }; }, // 다음에 만드는 방도 같은 조건으로 시작한다
  resize(n) { // 자리 수를 바꾼다. 줄어드는 쪽에 있던 사람은 빈자리로 옮긴다
    const { seats, playing } = this.state, people = seats.filter(Boolean).length; if (!this.host || playing) return; if (people > n) { toast(`이미 ${people}명이 있습니다`); this.draw(); return; }
    const next = Array.from({ length: n }, (_, i) => seats[i] || null); for (const s of seats.slice(n)) if (s) next[next.indexOf(null)] = s; this.state.seats = next; this.keep(); this.cast();
  },
  get heads() { const { seats, level } = this.state; return level === 'none' ? seats.filter(Boolean).length : seats.length; }, // 지금 시작하면 몇 명이 싸우는지
  why() { // 아직 시작할 수 없는 까닭
    const { seats, level } = this.state, people = seats.filter(Boolean), slow = people.filter((s) => !s.ready).length; if (people.length < 2 && level === 'none') return '한 명 더 들어오면 시작할 수 있습니다. 빈자리를 봇으로 채울 수도 있습니다'; return slow ? `${slow}명이 준비하는 중입니다` : '';
  },
  start() {
    if (!this.host || this.state.playing || this.why()) return; const { state } = this, map = MAPS.find((m) => m.id === state.map) || MAPS[Math.floor(Math.random() * MAPS.length)], free = shuffled(Object.keys(CHARS).filter((c) => !state.seats.some((s) => s?.char === c)));
    const seats = state.seats.map((s, i) => (s ? { slot: i, id: s.id, name: s.name, char: s.char } : state.level === 'none' ? null : { slot: i, id: null, name: '봇 ' + i, char: free.pop() || 'noir' })).filter(Boolean);
    const match = { n: ++this.count, seed: (Math.random() * 2 ** 31) | 0, map: map.id, level: state.level === 'none' ? 'normal' : state.level, lives: state.lives, seats }; state.playing = true; this.cast(); this.shout({ t: 'start', match });
    this.fight(match, () => { this.loop = new Lead(match, 'host', [...this.links].filter(([id]) => seats.some((s) => s.id === id))); for (const id of this.soon || []) this.loop.ready(id); this.settle((l) => { l.here = true; }); });
  },

  /* ---- 손님이 하는 일 ---- */
  heed(m) { // 방장이 한 말
    if (m.t === 'room') { const s = this.trim(m.s), first = !this.state; if (!s) return; this.state = s; if (first) { this.quit(); if (location.hash.slice(1) !== this.code) history.replaceState(null, '', '#' + this.code); Sound.just(); this.show(); } else this.draw(); }
    else if (m.t === 'no') { if (m.why === 'version') Fresh.look(); const why = { version: '방장과 게임 버전이 다릅니다. 둘 다 새로 고친 뒤 다시 들어오세요', full: '방이 가득 찼습니다', out: '방장이 내보냈습니다' }[m.why] || '들어갈 수 없는 방입니다'; this.leave(why); }
    else if (m.t === 'start' && this.sound(m.match)) { this.count = m.match.n; this.fight(m.match, () => { this.loop = new Follow(m.match, this.id, this.links.get('host')); this.settle(() => this.shout({ t: 'loaded', n: m.match.n })); }); }
    else if (m.t === 'snap') this.loop?.snap?.(m); else if (m.t === 'dropped') { if (this.loop && m.n === this.count) { this.loop = null; this.show(); toast('연결이 늦어져 봇이 이어받았습니다'); } } else if (m.t === 'bye') this.leave('방장이 방을 닫았습니다');
  },
  trim(s) { // 받은 방의 상태에서 쓸 것만 옮겨 담는다. 이상하면 null
    if (!s || !Array.isArray(s.seats) || !SIZES.includes(s.seats.length)) return null; const own = (o, k, or) => (typeof k === 'string' && Object.hasOwn(o, k) ? k : or);
    return { seats: s.seats.map((q) => (q && typeof q.id === 'string' ? { id: q.id, name: this.tidy(q.name || '') || '손님', char: own(CHARS, q.char, 'noir'), ready: q.ready === true } : null)), map: MAPS.some((m) => m.id === s.map) ? s.map : 'any', level: own(LEVELS, s.level, 'none'), lives: +s.lives || 3, playing: s.playing === true };
  },
  sound(m) { return m && Number.isInteger(m.n) && Number.isInteger(m.seed) && MAPS.some((q) => q.id === m.map) && Object.hasOwn(LEVELS, m.level) && m.lives > 0 && Array.isArray(m.seats) && m.seats.length > 1 && m.seats.length <= SLOTS.length && m.seats.every((s, i) => s && Number.isInteger(s.slot) && s.slot >= 0 && s.slot < SLOTS.length && (!i || s.slot > m.seats[i - 1].slot) && typeof s.name === 'string' && typeof s.char === 'string' && Object.hasOwn(CHARS, s.char)) && m.seats.some((s) => s.id === this.id); },
  me(change) { // 내 자리를 바꾼다
    const s = this.seat(this.id); if (!s) return; Object.assign(s, change); if (this.host) this.cast(); else { this.shout({ t: 'me', ...change }); this.draw(); }
  },
  choose(char) { Sound.unlock(); Sound.swing(1); Menu.choose(char, true); this.me({ char }); },
  go() { Sound.unlock(); if (this.host) this.start(); else if (!this.state.playing) { Sound.swing(1); this.me({ ready: !this.seat(this.id)?.ready }); } },

  /* ---- 한 판 ---- */
  fight(match, then) { // 맵을 만드는 동안 화면이 멈추므로 먼저 알린다
    this.loop = null; this.soon = []; this.ended = false; document.body.classList.add('loading'); Cutin.stop();
    this.after(0.06, () => { document.body.classList.remove('loading'); if (!this.live) return; Sound.just(); Online.begin(match, this.id); then(); Game.last = this.at = performance.now(); this.pace = new Pace(); });
  },
  // 맵과 캐릭터를 처음 그리는 동안에는 화면이 잠깐 멈춘다. 몇 장 그려 본 뒤에 준비됐다고 해야 시작하자마자 밀리지 않는다
  settle(fn) { const { loop } = this; let n = 0, done = false; const go = () => { if (done || this.loop !== loop) return; done = true; fn(loop); }, look = () => { if (++n > 5) go(); else requestAnimationFrame(look); }; look(); this.after(1.6, go); },
  // 매 순간: 살아 있다고 알리고, 싸움을 진행한다
  pump() {
    if (!this.live) return; const now = performance.now(), dt = clamp((now - this.at) / 1000, 0, 0.5); this.at = now;
    if (now - this.beat > 2000) { this.beat = now; this.shout({ t: 'beat' }); for (const l of [...this.links.values()]) if (l.open && now - l.heard > 12000) l.close(); }
    const { loop } = this; if (!loop) return;
    for (let n = this.pace.take(dt); n > 0 && this.loop === loop; n--) { loop.tick(); if (Online.over && !this.ended) { this.ended = true; this.finish(); } }
    if (this.loop === loop && loop.done) this.loop = null;
  },
  finish() {
    const p = World.player, win = p.place === 1; Menu.result(win, p.place, p.kos, Online.ranks()); Online.rest(); Music.finish(win); Game.go('result');
    if (this.host) { this.state.playing = false; for (const s of this.state.seats) if (s && s.id !== 'host') s.ready = false; this.cast(); }
  },
  // 화면이 가려져 있어도 싸움이 이어지도록 일꾼이 시간을 알려 준다. 방장의 화면이 느릴 때도 나누어 주는 일은 제때 해서, 손님들까지 함께 끊기지 않게 한다
  clock(on) {
    this.worker?.terminate(); this.worker = null; if (!on) return;
    try { this.worker = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 8)'], { type: 'text/javascript' }))); this.worker.onmessage = () => { const now = performance.now(), late = now - this.at; if (document.hidden) { if (late > 14) advance(now); } else if (late > 22 && this.loop instanceof Lead) this.pump(); }; } catch { /* 가려지면 멈추지만 보이는 동안에는 할 수 있다 */ }
  },

  /* ---- 방 화면 ---- */
  show() { if (!this.state) { this.enter(); return; } World.clear(); FX.clear(); Online.stop(); Game.end = null; Game.go('room'); this.shown = ''; this.draw(); },
  draw() {
    const { state, host } = this; if (!state || Game.mode !== 'room') return; const mine = this.seat(this.id), many = state.seats.filter(Boolean).length;
    $('room-code').textContent = this.code; $('room-state').textContent = state.playing ? '싸우는 중입니다. 끝나면 함께할 수 있습니다' : host && this.lost && !this.found ? '중개 서버에 닿지 못했습니다. 인터넷 연결을 확인하고 방을 다시 만들어 주세요' : host && !this.found ? '방을 여는 중입니다' : many > 1 ? `${many}명이 모였습니다` : '코드나 링크를 친구에게 보내 주세요';
    $('seats').className = 'of' + state.seats.length; $('seats').replaceChildren(...state.seats.map((s, i) => this.chair(s, i)));
    for (const b of $('room-chars').children) { b.classList.toggle('on', b.dataset.char === mine?.char); b.setAttribute('aria-pressed', b.dataset.char === mine?.char); }
    const map = MAPS.find((m) => m.id === state.map), b = $('room-map'); b.disabled = !host; b.querySelector('b').textContent = map ? map.name : '무작위'; const img = b.querySelector('img'); img.hidden = !map; if (map) img.src = `assets/maps/${map.id}.webp`; b.querySelector('i').hidden = !!map; b.querySelector('small').hidden = !host;
    $('room-opts').replaceChildren(options('인원', SIZES.map((n) => [n, n + '명']), state.seats.length, (n) => this.resize(n), !host), options('빈자리 봇', FILL, state.level, (v) => this.set('level', v), !host), options('목숨', LIVES, state.lives, (v) => this.set('lives', v), !host));
    const go = $('room-go'), why = host ? this.why() : ''; go.disabled = state.playing || !!why; go.firstChild.textContent = state.playing ? '싸우는 중' : host ? '시작' : mine?.ready ? '준비 취소' : '준비'; go.classList.toggle('main', host || !mine?.ready); $('room-why').textContent = state.playing ? '' : host ? why : mine?.ready ? '방장이 시작하기를 기다리는 중입니다' : '캐릭터를 고르고 준비를 눌러 주세요';
    clearTimeout(this.wait); const at = mapFor(map || MAPS[0], this.heads); if (at !== Arena.map) this.wait = setTimeout(() => { if (Game.mode === 'room') { FX.clear(); Arena.load(at); Game.last = performance.now(); } }, 200); // 뒤에 보이는 맵. 미리 만들어 두는 셈이라 시작이 빨라진다
  },
  chair(s, i) {
    const { state, host } = this, bot = !s && state.level !== 'none', box = el('div', 'seat' + (s ? '' : ' empty') + (s?.id === this.id ? ' mine' : '') + (s?.ready ? ' ready' : '')); box.style.setProperty('--c', SLOTS[i]);
    if (s) box.append(this.face(s.char)); box.append(el('b', '', s ? s.name : bot ? '봇' : '빈자리')); box.append(el('small', '', s ? CHARS[s.char].name + (CHARS[s.char].lives ? ` · 목숨 ${CHARS[s.char].lives}개` : '') : bot ? LEVELS[state.level].name : '기다리는 중'));
    if (s) box.append(el('em', '', s.id === 'host' ? '방장' : s.ready ? '준비 완료' : '고르는 중')); if (s && host && s.id !== 'host') { const x = el('button', 'out', '내보내기'); x.type = 'button'; x.addEventListener('click', () => { const l = this.links.get(s.id); l?.tell({ t: 'no', why: 'out' }); setTimeout(() => l?.close(), 300); this.part(s.id); }); box.append(x); }
    return box;
  },
  face(id) { const kit = CHARS[id] || CHARS.noir, c = (this.faces ||= {})[kit.id] ||= this.paint(kit), [d, g] = makeCanvas(c.width, c.height); g.drawImage(c, 0, 0); return d; },
  paint(kit) { // 컷인의 그림에서 얼굴만 오려 낸다
    const W = 440, H = 220, [c, g] = makeCanvas(W, H), q = g.createLinearGradient(0, 0, W, H), at = Cutin.FACE[kit.id] || { x: 0.5, y: 0.45 }; q.addColorStop(0, kit.cutTone[0]); q.addColorStop(1, kit.cutTone[1]); g.fillStyle = q; g.fillRect(0, 0, W, H);
    if (kit.cut) { const s = (W * 1.5) / kit.cut.width; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(kit.cut, W * 0.5 - kit.cut.width * s * at.x, H * 0.5 - kit.cut.height * s * at.y, kit.cut.width * s, kit.cut.height * s); } return c;
  },
  async share() {
    const file = location.protocol === 'file:', url = file ? this.code : location.origin + location.pathname + location.search + '#' + this.code; Sound.unlock(); // 파일로 연 게임은 남에게 보낼 주소가 없어 코드만 보낸다
    if (!file && navigator.share && document.body.classList.contains('touch')) { try { await navigator.share({ title: 'VEX', text: `VEX 온라인 대전 방 ${this.code}`, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); toast(file ? '방 코드를 복사했습니다' : '초대 링크를 복사했습니다'); } catch { prompt('친구에게 보내 주세요', url); }
  },
  key(e) { // 방과 들어가는 화면의 키. 처리했으면 true
    const enter = e.code === 'Enter' || e.code === 'NumpadEnter', at = document.activeElement; if (enter || e.code === 'Space') { if (at.matches('button')) { at.click(); return true; } if (Game.mode === 'room' && enter) { this.go(); return true; } return false; }
    if (Game.mode === 'online' && e.code === 'Backspace') { this.close(); Game.title(); return true; } const a = Keys.action(e.code); if (Game.mode !== 'room' || (a !== 'left' && a !== 'right')) return false;
    const ids = Object.keys(CHARS); this.choose(ids[(ids.indexOf(this.seat(this.id).char) + (a === 'left' ? -1 : 1) + ids.length) % ids.length]); return true;
  },
};
