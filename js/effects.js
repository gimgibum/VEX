'use strict';
// tools/build_effects.mjs 가 만든 파일입니다. 원본과 라이선스: assets/effects/LICENSE-*.txt
const EFFECTS = {
  "smoke": {
    "src": "assets/effects/smoke.png",
    "w": 34,
    "h": 47,
    "ax": 17,
    "ay": 48,
    "cols": 16,
    "n": 16,
    "fps": 28
  },
  "slash": {
    "src": "assets/effects/slash.png",
    "w": 98,
    "h": 83,
    "ax": 30,
    "ay": 80,
    "cols": 10,
    "n": 10,
    "fps": 34
  },
  "reap": {
    "src": "assets/effects/reap.png",
    "w": 110,
    "h": 54,
    "ax": 49,
    "ay": 54,
    "cols": 12,
    "n": 12,
    "fps": 44
  },
  "spin": {
    "src": "assets/effects/spin.png",
    "w": 182,
    "h": 66,
    "ax": 78,
    "ay": 65,
    "cols": 10,
    "n": 15,
    "fps": 40
  },
  "claw": {
    "src": "assets/effects/claw.png",
    "w": 53,
    "h": 41,
    "ax": 4,
    "ay": 38,
    "cols": 12,
    "n": 12,
    "fps": 36
  },
  "thrust": {
    "src": "assets/effects/thrust.png",
    "w": 146,
    "h": 39,
    "ax": 8,
    "ay": 38,
    "cols": 13,
    "n": 13,
    "fps": 36
  },
  "cleave": {
    "src": "assets/effects/cleave.png",
    "w": 147,
    "h": 89,
    "ax": 46,
    "ay": 75,
    "cols": 13,
    "n": 14,
    "fps": 34
  },
  "slam": {
    "src": "assets/effects/slam.png",
    "w": 224,
    "h": 125,
    "ax": 112,
    "ay": 101,
    "cols": 8,
    "n": 19,
    "fps": 28
  },
  "ring": {
    "src": "assets/effects/ring.png",
    "w": 190,
    "h": 71,
    "ax": 94,
    "ay": 51,
    "cols": 10,
    "n": 21,
    "fps": 34
  },
  "hole": {
    "src": "assets/effects/hole.png",
    "w": 164,
    "h": 111,
    "ax": 81,
    "ay": 110,
    "cols": 12,
    "n": 24,
    "fps": 24
  },
  "moon": {
    "src": "assets/effects/moon.png",
    "w": 149,
    "h": 134,
    "ax": 77,
    "ay": 65,
    "cols": 13,
    "n": 30,
    "fps": 15
  },
  "pillar": {
    "src": "assets/effects/pillar.png",
    "w": 168,
    "h": 214,
    "ax": 84,
    "ay": 198,
    "cols": 11,
    "n": 15,
    "fps": 24
  },
  "pillar2": {
    "src": "assets/effects/pillar2.png",
    "w": 168,
    "h": 214,
    "ax": 84,
    "ay": 198,
    "cols": 11,
    "n": 15,
    "fps": 24
  },
  "blink": {
    "src": "assets/effects/blink.png",
    "w": 113,
    "h": 68,
    "ax": 54,
    "ay": 61,
    "cols": 15,
    "n": 15,
    "fps": 32
  },
  "cross": {
    "src": "assets/effects/cross.png",
    "w": 102,
    "h": 87,
    "ax": -8,
    "ay": 82,
    "cols": 19,
    "n": 22,
    "fps": 34
  },
  "hit": {
    "src": "assets/effects/hit.png",
    "w": 97,
    "h": 57,
    "ax": 10,
    "ay": 55,
    "cols": 14,
    "n": 14,
    "fps": 36
  },
  "crit": {
    "src": "assets/effects/crit.png",
    "w": 154,
    "h": 84,
    "ax": 58,
    "ay": 75,
    "cols": 12,
    "n": 21,
    "fps": 34
  },
  "land": {
    "src": "assets/effects/land.png",
    "w": 135,
    "h": 40,
    "ax": 69,
    "ay": 27,
    "cols": 14,
    "n": 16,
    "fps": 30
  },
  "clock": {
    "src": "assets/effects/clock.png",
    "w": 152,
    "h": 108,
    "ax": 76,
    "ay": 96,
    "cols": 13,
    "n": 25,
    "fps": 26
  },
  "portal": {
    "src": "assets/effects/portal.png",
    "w": 192,
    "h": 103,
    "ax": 92,
    "ay": 86,
    "cols": 10,
    "n": 26,
    "fps": 28
  },
  "doom": {
    "src": "assets/effects/doom.png",
    "w": 246,
    "h": 217,
    "ax": 123,
    "ay": 194,
    "cols": 8,
    "n": 32,
    "fps": 32
  }
};
