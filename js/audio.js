'use strict';
// 소리 파일 없이 브라우저에서 바로 합성하는 효과음. 배경 음악은 js/music.js 가 틀고, 크기는 여기서 함께 정한다

const Sound = {
  DEFAULT: { master: 0.7, music: 0.6, sfx: 1 },
  ctx: null, out: null, sfxBus: null, musicBus: null, noise: null, master: 0.7, music: 0.6, sfx: 1, muted: false, quiet: false, near: 1, // near: 봇끼리 싸우는 소리는 작게 낸다

  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.out = this.ctx.createGain();
    this.sfxBus = this.ctx.createGain(); // 효과음은 이 통로를 지나 전체 소리로 모인다
    this.sfxBus.connect(this.out);
    this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.out);
    this.applyVolume();
    const comp = this.ctx.createDynamicsCompressor();
    this.out.connect(comp).connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    Music.wake();
  },
  applyVolume() {
    if (!this.ctx) return;
    this.out.gain.value = this.muted ? 0 : this.master * 0.5;
    this.sfxBus.gain.value = this.sfx;
    this.musicBus.gain.setTargetAtTime(document.hidden ? 0 : this.music, this.ctx.currentTime, 0.05); // 다른 탭을 보는 동안에는 음악을 끈다
  },
  setVolume(v) { Object.assign(this, v); this.applyVolume(); }, // master, music, sfx: 0~1, muted
  get loud() { return this.muted || document.hidden ? 0 : this.master * 0.5 * this.music; }, // 통로를 거치지 않고 트는 음악의 크기
  env(vol, dur, at = 0) {
    const t = this.ctx.currentTime + at, g = this.ctx.createGain();
    g.gain.setValueAtTime(vol * this.near, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    g.connect(this.sfxBus);
    return [g, t];
  },
  hiss(f0, f1, vol, dur, q = 1, at = 0) {
    if (!this.ctx || this.quiet) return;
    const [g, t] = this.env(vol, dur, at);
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noise; s.loop = true;
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    s.connect(f).connect(g);
    s.start(t, Math.random()); s.stop(t + dur);
  },
  tone(type, f0, f1, vol, dur, at = 0) {
    if (!this.ctx || this.quiet) return;
    const [g, t] = this.env(vol, dur, at);
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(g);
    o.start(t); o.stop(t + dur);
  },

  swing(n = 0) { this.hiss(900 + n * 260, 3600 + n * 500, 0.5, 0.13, 1.4); },
  hit(big) {
    this.hiss(big ? 1400 : 2400, 260, big ? 1.1 : 0.75, big ? 0.2 : 0.11, 0.7);
    this.tone('square', big ? 170 : 240, 50, big ? 0.6 : 0.3, big ? 0.2 : 0.09);
  },
  punch(big) {
    this.tone('sine', big ? 190 : 230, big ? 42 : 70, big ? 1.3 : 0.8, big ? 0.26 : 0.12);
    this.hiss(big ? 1100 : 1700, 180, big ? 1 : 0.6, big ? 0.2 : 0.08, 0.6);
  },
  shot(big) { this.tone('sawtooth', big ? 900 : 1500, big ? 90 : 240, big ? 0.5 : 0.26, big ? 0.26 : 0.1); this.hiss(big ? 2600 : 4200, 700, big ? 0.6 : 0.3, big ? 0.22 : 0.08, 1.2); },
  card() { this.hiss(2600, 6800, 0.42, 0.09, 2.6); this.tone('triangle', 1400, 2100, 0.1, 0.07); },
  sparkle() { [1568, 2093, 2637].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.2, 0.22, i * 0.05)); },
  ice() { [2200, 2900, 3700].forEach((f, i) => this.tone('triangle', f, f * 0.82, 0.16, 0.16, i * 0.025)); this.hiss(5200, 1500, 0.5, 0.2, 1.6); },
  skate() { this.hiss(3800, 6400, 0.16, 0.16, 3); },
  cutin() { Music.duck(1.2); this.hiss(300, 6000, 1, 0.24, 0.7); this.tone('sawtooth', 110, 620, 0.4, 0.2); this.tone('sine', 120, 34, 1.3, 0.5, 0.2); this.hiss(1400, 120, 1, 0.4, 0.5, 0.2); this.hiss(900, 7000, 0.7, 0.2, 0.9, 1.06); }, // 궁극기 컷인
  shout(big) { this.hiss(big ? 1800 : 2600, 300, big ? 0.9 : 0.4, 0.07, 0.8); this.tone('square', big ? 190 : 260, 60, big ? 0.4 : 0.18, 0.08); },
  crackle() { this.hiss(6200, 900, 0.8, 0.28, 1); this.tone('square', 1900, 300, 0.12, 0.14); },
  whip() { this.hiss(700, 5200, 0.5, 0.1, 1.6); this.hiss(7000, 1800, 1, 0.07, 0.8, 0.1); this.tone('square', 1500, 180, 0.2, 0.06, 0.1); },
  vine() { this.hiss(240, 1300, 0.7, 0.2, 1); this.tone('sawtooth', 90, 210, 0.22, 0.18); },
  splat() { this.tone('sine', 420, 90, 0.5, 0.22); this.hiss(900, 240, 0.6, 0.26, 0.8); },
  charge(t) { this.tone('triangle', 90, 420, 0.4, t); this.hiss(300, 2200, 0.3, t, 1.2); },
  fall() { this.tone('triangle', 760, 110, 0.4, 0.9); this.hiss(1800, 300, 0.3, 0.9, 1); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, 0.4, i === 4 ? 0.7 : 0.24, i * 0.11)); },
  lose() { [392, 330, 262].forEach((f, i) => this.tone('triangle', f, f * 0.98, 0.35, 0.34, i * 0.18)); },
  slam() { this.tone('sine', 150, 32, 1.4, 0.42); this.hiss(700, 90, 1.1, 0.36, 0.5); },
  jump() { this.hiss(700, 1900, 0.28, 0.12, 0.9); this.tone('triangle', 260, 420, 0.18, 0.1); },
  land() { this.hiss(900, 160, 0.45, 0.12, 0.6); this.tone('sine', 120, 50, 0.4, 0.1); },
  dodge() { this.hiss(500, 2400, 0.4, 0.18, 0.8); },
  just() { this.tone('triangle', 1320, 1980, 0.5, 0.5); this.tone('sine', 660, 640, 0.4, 0.6); },
  flash() { this.hiss(5200, 1200, 0.7, 0.3, 2.5); this.tone('sawtooth', 1800, 220, 0.16, 0.22); },
  dark() { this.tone('sawtooth', 70, 40, 0.5, 0.9); this.hiss(200, 1600, 0.5, 0.7, 0.8); },
  warn() { this.tone('square', 520, 500, 0.14, 0.09); this.tone('square', 520, 500, 0.14, 0.09, 0.13); },
  hurt() { this.tone('square', 200, 70, 0.5, 0.22); this.hiss(900, 200, 0.7, 0.18); },
  howl() { this.tone('sawtooth', 190, 470, 0.3, 0.34); this.tone('triangle', 196, 485, 0.5, 0.34); this.tone('sawtooth', 470, 400, 0.3, 0.6, 0.3); this.tone('triangle', 485, 412, 0.5, 0.62, 0.3); this.hiss(500, 1300, 0.3, 0.9, 1.4); },
  growl() { this.tone('sawtooth', 120, 64, 0.5, 0.26); this.hiss(420, 160, 0.5, 0.24, 0.8); },
  bite() { this.hiss(2400, 500, 0.7, 0.07, 1); this.tone('square', 240, 70, 0.34, 0.09); this.tone('sine', 300, 60, 0.5, 0.14, 0.03); },
  rumble(t) { this.hiss(160, 70, 1.1, t, 0.5); this.tone('sine', 58, 36, 0.9, t); },
  rock() { this.hiss(900, 140, 0.9, 0.16, 0.7); this.tone('square', 130, 48, 0.3, 0.12); this.tone('sine', 170, 50, 0.8, 0.18); },
  crumble() { this.hiss(1600, 120, 0.9, 0.5, 0.6); this.tone('triangle', 220, 60, 0.5, 0.3); },
  empty() { this.tone('square', 150, 120, 0.18, 0.08); },
};
