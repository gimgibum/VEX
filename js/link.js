'use strict';
// 브라우저끼리 바로 잇기(WebRTC). 게임 서버는 없다. 처음 서로를 찾을 때만 공개된 중개 서버를 거친다.
/* 중개(Signal): 방 코드로 서로를 찾아 연결에 필요한 쪽지(offer, answer, candidate)를 주고받는다. 가입이나 열쇠가 필요 없는 곳 셋을 한꺼번에 쓰므로 하나가 멈춰도 된다.
     PeerJS 의 공개 서버: 방장이 vex-noir-코드 라는 이름으로 기다린다
     공개 MQTT 중계 둘: 누구나 볼 수 있는 곳이라, 방 코드로 만든 열쇠로 쪽지를 잠근다(AES-GCM)
   연결(Link): 통로가 둘이다. ctl 은 반드시 차례대로 닿는 통로(방의 일), fast 는 늦은 것은 버리는 통로(싸움의 입력) */

const PEER_SERVER = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.5', RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }]; // 바로 이을 수 없는 곳에서는 공개 중계(TURN)를 거친다
const token = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');

// 끊기면 다시 잇는 웹소켓. go(ws) 는 이어졌을 때, got(data) 는 받았을 때
class Wire {
  constructor(url, protocol, go, got) { Object.assign(this, { url, protocol, go, got, tries: 0, done: false, ws: null }); this.dial(); }
  dial() {
    if (this.done) return; let ws; try { ws = this.protocol ? new WebSocket(this.url, this.protocol) : new WebSocket(this.url); } catch { return; }
    ws.binaryType = 'arraybuffer'; this.ws = ws; this.ok = false; ws.onopen = () => this.go(ws); ws.onmessage = (e) => { if (this.ws === ws) this.got(e.data); };
    ws.onclose = () => { if (this.ws !== ws) return; this.ok = false; clearInterval(this.beat); if (!this.done) setTimeout(() => this.dial(), Math.min(15000, 800 * 2 ** this.tries++)); };
  }
  up(beat, every) { this.ok = true; this.tries = 0; clearInterval(this.beat); this.beat = setInterval(() => this.put(beat()), every); }
  put(data) { if (this.ws?.readyState === 1) this.ws.send(data); }
  close() { this.done = true; clearInterval(this.beat); this.ws?.close(); }
}

// PeerJS 공개 서버. 이름이 겹치면 taken 을 부른다. 서버가 쪽지를 검사해서 PeerJS 가 보내는 모양과 다르거나 connectionId 가 offer 의 것과 다르면 버리고, 보낸 사람은 src 에 적어 준다
class PeerRoad {
  constructor(base, id, { open, got, missing, taken, who }) {
    this.wire = new Wire(`${base}&id=${encodeURIComponent(id)}&token=${token()}`, null, () => {}, (data) => {
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m.type === 'OPEN') { this.wire.up(() => '{"type":"HEARTBEAT"}', 5000); open(); } else if (m.type === 'ID-TAKEN') { this.wire.close(); taken?.(); } else if (m.type === 'EXPIRE') missing?.(); else if (m.payload && typeof m.src === 'string') { const { sdp, candidate } = m.payload; got({ from: who(m.src), b: sdp ? { sdp } : { ice: candidate } }); }
    });
  }
  get ok() { return this.wire.ok; }
  send(to, { pair, b: { sdp, ice } }) {
    const offer = sdp?.type === 'offer', id = 'dc_' + pair, common = { type: 'data', connectionId: id, ...(offer ? { label: id, reliable: false, serialization: 'raw', browser: 'chrome' } : {}) };
    this.wire.put(JSON.stringify({ type: offer ? 'OFFER' : sdp ? 'ANSWER' : 'CANDIDATE', payload: sdp ? { sdp, ...common } : { candidate: ice, ...common }, dst: to }));
  }
  close() { this.wire.put('{"type":"LEAVE"}'); this.wire.close(); }
}

// 공개 MQTT 중계(3.1.1 에서 쓰는 만큼만). 주제 이름도 방 코드를 그대로 쓰지 않는다
class RelayRoad {
  constructor(url, name, lock, { open, got }) {
    const enc = new TextEncoder(), dec = new TextDecoder(), str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const frame = (head, body) => { const len = []; let n = body.length; do { len.push((n & 127) | (n > 127 ? 128 : 0)); n >>= 7; } while (n); return Uint8Array.from([head, ...len, ...body]); };
    this.lock = lock; this.pub = async (to, packet) => { const body = await lock.seal(packet); this.wire.put(frame(0x30, [...str(lock.topic + to), ...body])); };
    const read = async (type, b) => { // 묶음 하나
      if (type === 2) { if (b[1] === 0) this.wire.put(frame(0x82, [0, 1, ...str(lock.topic + name), 0])); } // 이어졌으면 내 이름 앞으로 오는 것을 받는다
      else if (type === 9) { this.wire.up(() => frame(0xc0, []), 25000); open(); }
      else if (type === 3) { const t = (b[0] << 8) | b[1]; if (dec.decode(b.subarray(2, 2 + t)) !== lock.topic + name) return; const packet = await lock.open(b.subarray(2 + t)); if (packet) got(packet); }
    };
    let rest = []; // 묶음은 웹소켓의 조각과 맞아떨어지지 않을 수 있어, 이어 붙여 놓고 다 온 것부터 읽는다
    this.wire = new Wire(url, 'mqtt', (ws) => { rest = []; ws.send(frame(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str('vex' + token(16))])); }, (data) => {
      rest.push(...new Uint8Array(data)); if (rest.length > 1e5) rest = [];
      for (;;) { let at = 1, n = 0, k = 0, v; do { v = rest[at++]; if (v === undefined) return; n |= (v & 127) << k; k += 7; } while (v & 128); if (rest.length < at + n) return; const head = rest[0], b = Uint8Array.from(rest.slice(at, at + n)); rest = rest.slice(at + n); read(head >> 4, b); }
    });
  }
  get ok() { return this.wire.ok; }
  send(to, packet) { this.pub(to, packet); }
  close() { this.wire.close(); }
}
async function roomLock(code) {
  const enc = new TextEncoder(), sha = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), key = await crypto.subtle.importKey('raw', await sha('vex-key:' + code), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = 'vex/' + [...(await sha('vex-topic:' + code)).subarray(0, 9)].map((v) => v.toString(16).padStart(2, '0')).join('') + '/';
  return { topic, async seal(o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))); return [...iv, ...c]; }, async open(b) { try { return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12)))); } catch { return null; } } };
}

class Signal {
  // me: 'host' 또는 손님마다 다른 이름. on: { ready 길이 하나라도 열렸을 때, got(from, body), missing 방장이 없을 때, taken 이미 쓰는 코드일 때 }
  constructor(code, me, on) {
    Object.assign(this, { code, me, on, roads: [], seen: new Set(), sent: [], done: false }); const test = Signal.test();
    const base = 'vex-noir-' + code, name = (who) => base + (who === 'host' ? '' : '-' + who), who = (src) => (src === base ? 'host' : src.startsWith(base + '-') ? src.slice(base.length + 1) : ''), got = (q) => this.receive(q);
    const add = (make, to) => { const road = make({ got, who, open: () => { for (const [who, q] of this.sent) road.send(to(who), q); this.on.ready?.(); }, missing: () => this.on.missing?.(), taken: () => this.on.taken?.() }); road.to = to; this.roads.push(road); }; // 늦게 열린 길로도 지금까지의 쪽지를 모두 보낸다. 같은 쪽지는 받는 쪽에서 거른다
    if (test.peer !== '') add((o) => new PeerRoad(test.peer || PEER_SERVER, name(me), o), name);
    this.again = setInterval(() => { for (const [who, q] of this.sent) for (const r of this.roads) if (r.ok) r.send(r.to(who), q); }, 2500); // 중개 서버는 쪽지를 잃어버릴 때가 있다. 이어질 때까지(forget) 거듭 보낸다
    if (crypto.subtle) roomLock(code).then((lock) => { if (!this.done) for (const url of test.relays || RELAYS) add((o) => new RelayRoad(url, me, lock, o), (who) => who); });
  }
  // 내 컴퓨터에서 시험할 때만 ?peer=ws://… 와 ?relay=ws://… 로 중개 서버를 바꿀 수 있다
  static test() { if (!['localhost', '127.0.0.1'].includes(location.hostname)) return {}; const q = new URLSearchParams(location.search); return { peer: q.get('peer') ?? undefined, relays: q.has('relay') ? q.getAll('relay').filter(Boolean) : undefined }; }
  send(to, b) { const q = { from: this.me, pair: this.me === 'host' ? to : this.me, b }; /* pair: 방장과 짝이 된 손님 */ this.sent.push([to, q]); for (const r of this.roads) if (r.ok) r.send(r.to(to), q); }
  receive(q) { // 여러 길로 온 같은 쪽지는 한 번만 전한다
    const what = q?.b?.sdp?.type || q?.b?.ice?.candidate; if (typeof what !== 'string' || !q.from || typeof q.from !== 'string') return; const key = q.from + ' ' + what; if (this.seen.has(key)) return; this.seen.add(key); this.on.got(q.from, q.b);
  }
  forget(who) { this.sent = this.sent.filter((s) => s[0] !== who); }
  close() { this.done = true; clearInterval(this.again); for (const r of this.roads) r.close(); this.roads = []; }
}

class Link {
  // on: { open, ctl(내용), fast(ArrayBuffer), close }
  constructor(signal, to, first, on) {
    Object.assign(this, { signal, to, on, first, open: false, closed: false, heard: performance.now(), early: [] });
    const pc = (this.pc = new RTCPeerConnection({ iceServers: Signal.test().peer !== undefined ? [] : ICE }));
    this.ctl = pc.createDataChannel('ctl', { negotiated: true, id: 0 }); this.fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }); this.fast.binaryType = 'arraybuffer';
    const ready = () => { if (!this.open && this.ctl.readyState === 'open' && this.fast.readyState === 'open') { this.open = true; this.heard = performance.now(); signal.forget(to); on.open?.(); } };
    this.ctl.onopen = this.fast.onopen = ready; this.ctl.onclose = this.fast.onclose = () => this.close();
    this.ctl.onmessage = (e) => { this.heard = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object' && !this.closed) on.ctl(m); };
    this.fast.onmessage = (e) => { this.heard = performance.now(); if (!this.closed && e.data instanceof ArrayBuffer) on.fast(e.data); };
    pc.onicecandidate = (e) => { if (e.candidate) signal.send(to, { ice: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.close(); };
    if (first) pc.createOffer().then((d) => pc.setLocalDescription(d)).then(() => signal.send(to, { sdp: { type: 'offer', sdp: pc.localDescription.sdp } })).catch(() => this.close());
  }
  async hear(b) { // 중개를 거쳐 온 쪽지
    const { pc } = this;
    try {
      if (b.sdp) {
        if (b.sdp.type !== (this.first ? 'answer' : 'offer') || pc.remoteDescription) return; await pc.setRemoteDescription(b.sdp); for (const c of this.early.splice(0)) await pc.addIceCandidate(c);
        if (!this.first) { await pc.setLocalDescription(await pc.createAnswer()); this.signal.send(this.to, { sdp: { type: 'answer', sdp: pc.localDescription.sdp } }); }
      } else if (b.ice) { if (pc.remoteDescription) await pc.addIceCandidate(b.ice); else this.early.push(b.ice); }
    } catch (err) { console.warn('연결 쪽지:', err.message); }
  }
  tell(m) { if (this.ctl.readyState === 'open') this.ctl.send(JSON.stringify(m)); }
  push(buf) { if (this.fast.readyState !== 'open' || this.fast.bufferedAmount > 1500) return false; this.fast.send(buf); return true; } // 앞서 보낸 것이 아직 나가지 못했으면 이번에는 거른다. 쌓아 두면 모두 그만큼 늦게 닿는다
  close() { if (this.closed) return; this.closed = true; this.signal.forget(this.to); setTimeout(() => this.pc.close(), 200); this.on.close?.(this.open); } // 마지막 말이 나갈 틈을 준다
}
