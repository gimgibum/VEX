'use strict';
/* 배경 음악: 시작 화면과 메뉴에서는 주제곡, 싸울 때는 맵에 맞는 전투 곡, 끝나면 승리나 패배의 짧은 곡.
   곡은 assets/music 의 MP3 이고, 악보와 만드는 법은 tools/music 에 있다. 앞머리는 한 번만 나오고 LOOP 의 구간이 끊김 없이 되풀이된다.
   소리는 js/audio.js 의 전체 소리를 함께 지나므로 음소거와 전체 소리 크기를 따른다. 크기는 Sound.music */
const Music = {
  LOOP: { title: [8.217392, 91.695646], epic: [9.4, 99], rock: [8.581406, 97.883741], electro: [9.666667, 89.666667] }, // 되풀이할 구간(초). tools/music/build.py 가 알려 준다
  FIELD: { sand: 'rock', school: 'rock', train: 'rock', ship: 'rock', metro: 'rock', plant: 'rock', neon: 'electro', space: 'electro', candy: 'electro', toy: 'electro' }, // 맵마다의 전투 곡. 적지 않은 맵은 epic
  name: 'title', voice: null, turn: 0, side: null, files: {}, ready: {}, later: 0, // name: 지금 나와야 할 곡, side: 컷인이 뜰 때 음악만 낮추는 통로
  LOCAL: location.protocol === 'file:', // 내려받아 파일로 연 게임은 fetch 를 쓸 수 없어 <audio> 로 튼다

  // 첫 입력이 있어야 소리를 낼 수 있다. js/audio.js 가 소리를 켤 때 부른다
  wake() { this.side = Sound.ctx.createGain(); this.side.connect(Sound.musicBus); const { name } = this; this.name = ''; this.play(name, 0.4); },

  /* ---- 어느 화면에서 어느 곡 ---- */
  scene(mode) {
    if (mode === 'result') return; // finish 가 맡는다
    if (mode === 'play') { this.play(this.FIELD[Arena.map.id] || 'epic'); this.load('win'); this.load('lose'); return; }
    this.play('title', 0.8); if (mode === 'stage' || mode === 'room') for (const n of ['epic', 'rock', 'electro']) this.fetch(n).catch(() => {}); // 싸움이 시작되자마자 나오도록 미리 받아 둔다
  },
  // 싸움이 끝났을 때. 짧은 곡이 끝나면 주제곡으로 돌아간다
  finish(win) {
    const name = win ? 'win' : 'lose'; if (!Sound.ctx) return; if (!Sound.music) { this.play(''); Sound[name](); return; }
    this.play(name, 0, 0.25).then((ok) => { if (ok) this.later = setTimeout(() => this.play('title', 2), ok * 1000 - 1500); else if (ok === 0) Sound[name](); });
  },
  // 궁극기 컷인이 뜬 동안 음악을 낮춘다
  duck(sec) { if (!this.side) return; const g = this.side.gain, t = Sound.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.3, t, 0.04); g.setTargetAtTime(1, t + sec, 0.3); },

  /* ---- 틀기 ---- */
  // 곡을 바꾼다. rise: 커지는 시간, fall: 앞 곡이 사라지는 시간. 곡의 길이를 돌려준다(틀지 못하면 0, 그사이 다른 곡으로 바뀌었으면 null)
  async play(name, rise = 0, fall = 0.7) {
    if (name === this.name) return null; clearTimeout(this.later); this.name = name; const turn = ++this.turn; if (!Sound.ctx) return null;
    this.voice?.(fall); this.voice = null; if (!name) return 0;
    for (const k in this.ready) if (k !== name && this.LOOP[k]) delete this.ready[k]; // 푼 곡은 하나에 40MB 쯤이라 지금 것만 남긴다
    const got = this.LOCAL ? null : await this.load(name); if (turn !== this.turn) return null;
    return this.LOCAL ? this.tape(name, rise) : got ? this.spin(name, got, rise) : 0;
  },
  fetch(name) { return (this.files[name] ||= fetch(`assets/music/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch((e) => { delete this.files[name]; throw e; })); },
  load(name) { if (this.LOCAL || !Sound.ctx) return null; return (this.ready[name] ||= this.fetch(name).then((b) => Sound.ctx.decodeAudioData(b.slice(0))).catch(() => { delete this.ready[name]; return null; })); }, // 받지 못하면 음악 없이 이어 간다
  spin(name, buffer, rise) {
    const { ctx } = Sound, s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, loop = this.LOOP[name]; s.buffer = buffer; if (loop) [s.loop, s.loopStart, s.loopEnd] = [true, ...loop];
    g.gain.setValueAtTime(rise ? 0 : 1, t); if (rise) g.gain.linearRampToValueAtTime(1, t + rise); s.connect(g).connect(this.side); s.start(t);
    this.voice = (fall) => { const n = ctx.currentTime, v = g.gain.value; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(v, n); g.gain.linearRampToValueAtTime(0, n + fall); s.stop(n + fall + 0.05); }; return buffer.duration;
  },
  tape(name, rise) {
    const a = new Audio(`assets/music/${name}.mp3`), loop = this.LOOP[name], began = performance.now(); let end = null; // end: [사라지기 시작한 때, 걸리는 시간, 그때의 크기]
    const size = () => { const t = performance.now(); return end ? end[2] * Math.max(0, 1 - (t - end[0]) / end[1]) : rise ? Math.min(1, (t - began) / 1000 / rise) : 1; }, tick = setInterval(() => {
      const v = size(); a.volume = v * Sound.loud; if (loop && a.currentTime >= loop[1]) a.currentTime -= loop[1] - loop[0]; if ((end && !v) || a.ended) { a.pause(); clearInterval(tick); }
    }, 20);
    a.volume = size() * Sound.loud; a.play().catch(() => clearInterval(tick)); this.voice = (fall) => { end = [performance.now(), fall * 1000, size()]; }; return 10;
  },
};

// 브라우저는 첫 입력이 있은 뒤에야 소리를 허락한다. 어디를 누르든 그때부터 음악이 나온다
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, () => { if (Sound.ctx?.state !== 'running') Sound.unlock(); }, true);
document.addEventListener('visibilitychange', () => Sound.applyVolume());
