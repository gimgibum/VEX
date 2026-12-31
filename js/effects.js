'use strict';
// tools/build_effects.mjs 가 만든 파일입니다. 원본과 라이선스: assets/effects/LICENSE-pixelfx.txt
// n: 프레임 수, faces: 방향별 [시트에서의 y, 너비, 높이, 기준점 x, y, 한 줄에 놓인 수]
const EFFECTS = {
  claw: {"src":"assets/effects/claw.png","n":12,"fps":36,"faces":{"S":[0,53,41,4,38,12],"D":[41,59,32,16,19,12],"F":[73,39,38,23,23,12],"U":[111,41,43,-5,51,12],"B":[154,39,38,16,55,12]}},
  hit: {"src":"assets/effects/hit.png","n":14,"fps":36,"faces":{"S":[0,97,57,10,55,14],"D":[57,89,62,15,31,14],"F":[119,57,70,28,33,14],"U":[189,86,64,7,79,14],"B":[253,57,70,29,89,14]}},
  blunt: {"src":"assets/effects/blunt.png","n":15,"fps":36,"faces":{"S":[0,87,57,47,50,15]}},
  land: {"src":"assets/effects/land.png","n":16,"fps":30,"faces":{"S":[0,135,40,69,27,14]}},
  clock: {"src":"assets/effects/clock.png","n":25,"fps":26,"faces":{"S":[0,152,108,76,96,13]}},
  portal: {"src":"assets/effects/portal.png","n":26,"fps":28,"faces":{"S":[0,192,103,92,86,10]}},
  doom: {"src":"assets/effects/doom.png","n":32,"fps":32,"faces":{"S":[0,246,217,123,194,8]}},
  levelup: {"src":"assets/effects/levelup.png","n":45,"fps":19,"faces":{"S":[0,154,114,77,98,12]}},
  critui: {"src":"assets/effects/critui.png","n":21,"fps":22,"faces":{"S":[0,140,112,71,53,14]}},
  combo10: {"src":"assets/effects/combo10.png","n":21,"fps":17,"faces":{"S":[0,201,80,100,40,9]}},
  combo20: {"src":"assets/effects/combo20.png","n":21,"fps":17,"faces":{"S":[0,203,80,102,40,9]}},
  combo30: {"src":"assets/effects/combo30.png","n":21,"fps":17,"faces":{"S":[0,203,80,102,40,9]}},
  combo50: {"src":"assets/effects/combo50.png","n":21,"fps":17,"faces":{"S":[0,203,80,102,40,9]}},
  combo100: {"src":"assets/effects/combo100.png","n":21,"fps":17,"faces":{"S":[0,208,80,104,40,9]}},
  alert: {"src":"assets/effects/alert.png","n":39,"fps":46,"faces":{"S":[0,50,40,25,80,39]}},
  stunned: {"src":"assets/effects/stunned.png","n":30,"fps":24,"faces":{"S":[0,43,27,21,54,30]}},
  revive: {"src":"assets/effects/revive.png","n":14,"fps":16,"faces":{"S":[0,78,145,39,136,14]}},
  wipe: {"src":"assets/effects/wipe.png","n":52,"fps":42,"faces":{"S":[0,320,180,0,0,6]}},
};
