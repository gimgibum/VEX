'use strict';
// tools/build_effects.mjs 가 만든 파일입니다. 원본과 라이선스: assets/effects/LICENSE-*.txt
// n: 프레임 수, faces: 방향별 [시트에서의 y, 너비, 높이, 기준점 x, y, 한 줄에 놓인 수]
const EFFECTS = {
  smoke: {"src":"assets/effects/smoke.png","n":16,"fps":28,"faces":{"S":[0,34,47,17,48,16]}},
  slash: {"src":"assets/effects/slash.png","n":10,"fps":34,"faces":{"S":[0,98,83,30,80,10],"D":[83,88,54,24,51,10],"F":[137,83,71,31,50,10],"U":[208,73,64,31,75,10],"B":[272,83,71,52,77,10]}},
  reap: {"src":"assets/effects/reap.png","n":12,"fps":44,"faces":{"S":[0,110,54,49,54,12],"D":[54,120,78,35,63,12],"F":[132,108,79,44,57,12],"U":[211,108,86,57,83,12],"B":[297,108,79,64,66,12]}},
  spin: {"src":"assets/effects/spin.png","n":15,"fps":40,"faces":{"S":[0,182,66,78,65,10]}},
  claw: {"src":"assets/effects/claw.png","n":12,"fps":36,"faces":{"S":[0,53,41,4,38,12],"D":[41,59,32,16,19,12],"F":[73,39,38,23,23,12],"U":[111,41,43,-5,51,12],"B":[154,39,38,16,55,12]}},
  thrust: {"src":"assets/effects/thrust.png","n":13,"fps":36,"faces":{"S":[0,146,39,8,38,13],"D":[39,119,88,15,31,13],"F":[127,38,105,21,26,13],"U":[232,117,87,11,94,13],"B":[319,38,105,17,119,13]}},
  cleave: {"src":"assets/effects/cleave.png","n":5,"fps":34,"faces":{"S":[0,64,55,24,56,5],"D":[55,33,54,0,52,5],"F":[109,55,46,27,45,5],"U":[155,75,24,33,52,5],"B":[179,55,46,28,57,5]}},
  crash: {"src":"assets/effects/crash.png","n":15,"fps":34,"faces":{"S":[0,135,50,80,36,14]}},
  slam: {"src":"assets/effects/slam.png","n":19,"fps":28,"faces":{"S":[0,224,125,112,101,8]}},
  ring: {"src":"assets/effects/ring.png","n":21,"fps":34,"faces":{"S":[0,190,71,94,51,10]}},
  hole: {"src":"assets/effects/hole.png","n":24,"fps":24,"faces":{"S":[0,164,111,81,110,12]}},
  moon: {"src":"assets/effects/moon.png","n":30,"fps":15,"faces":{"S":[0,149,134,77,65,13]}},
  pillar: {"src":"assets/effects/pillar.png","n":15,"fps":24,"faces":{"S":[0,168,214,84,198,11]}},
  pillar2: {"src":"assets/effects/pillar2.png","n":15,"fps":24,"faces":{"S":[0,168,214,84,198,11]}},
  blink: {"src":"assets/effects/blink.png","n":15,"fps":32,"faces":{"S":[0,113,68,54,61,15]}},
  cross: {"src":"assets/effects/cross.png","n":22,"fps":34,"faces":{"S":[0,102,87,-8,82,19],"D":[174,78,79,17,48,22],"F":[253,86,72,41,29,22],"U":[325,111,56,17,81,18],"B":[437,86,72,45,115,22]}},
  hit: {"src":"assets/effects/hit.png","n":14,"fps":36,"faces":{"S":[0,97,57,10,55,14]}},
  crit: {"src":"assets/effects/crit.png","n":21,"fps":34,"faces":{"S":[0,154,84,58,75,12]}},
  land: {"src":"assets/effects/land.png","n":16,"fps":30,"faces":{"S":[0,135,40,69,27,14]}},
  clock: {"src":"assets/effects/clock.png","n":25,"fps":26,"faces":{"S":[0,152,108,76,96,13]}},
  portal: {"src":"assets/effects/portal.png","n":26,"fps":28,"faces":{"S":[0,192,103,92,86,10]}},
  doom: {"src":"assets/effects/doom.png","n":32,"fps":32,"faces":{"S":[0,246,217,123,194,8]}},
};
