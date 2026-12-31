# Noir.

암살자 Noir가 주인공인 도트 액션 RPG. 지금은 이동, 전투, 회피의 손맛을 먼저 잡아 보는 **훈련장 초안**입니다.

## 실행

설치할 것이 없습니다. 저장소를 받아 `index.html`을 브라우저로 열면 바로 시작합니다.

## 조작

| 동작 | 키 |
| --- | --- |
| 이동 (여덟 방향) | WASD |
| 점프 | Space. 공중에서 공격하면 공중 베기가 나갑니다 |
| 회피 | Q 또는 마우스 오른쪽 버튼. 공격이 나오는 순간에 맞추면 적이 느려지고 마나를 얻습니다 |
| 달리기 | Shift를 누른 채 이동 |
| 쌍단검 4연속 공격 | J, Z 또는 마우스 왼쪽 버튼. 누르고 있으면 이어집니다 |
| 월영섬 (마나 20, 3초). 대쉬 베기. 바라보는 쪽의 적을 뚫고 지나가며 베고, 뒤늦게 칼자국이 터집니다 | K 또는 X |
| 흑야 (마나 40, 9초). 회전 베기. 등 뒤에 검은 구멍을 열어 주위의 적을 끌어들인 뒤 바라보는 쪽으로 크게 베어 날립니다 | L |
| 궁극기 혈월, BLOOD MOON (마나 60, 20초). 붉은 달 아래에서 바라보는 쪽으로 돌진해 거대한 초승달로 회전 베기를 하고, 바닥에서 붉은색과 보라색 기둥을 솟구치게 합니다 | I |
| 대련 상대 켜기/끄기 | T |
| 훈련장 초기화 / 전체 화면 / 음소거 / 도움말 | R / F / M / H |
| 설정 | Esc |

공격과 스킬은 여덟 방향으로 나갑니다. 마우스로 공격하면 **커서가 있는 쪽**, 키보드로 공격하거나 스킬을 쓰면 **누르고 있는 이동 방향**, 아무것도 누르지 않으면 **보고 있는 쪽**입니다. 자동으로 적을 노리거나 따라붙지 않으므로, 방향이나 거리가 어긋나면 빗나갑니다.

대련 상대의 등 뒤를 기본 공격으로 치면 **BACKSTAB**이 떠서 반드시 치명타가 됩니다. 상대가 공격하는 순간 회피로 뒤로 빠져나간 다음 노리세요.

위 표는 기본 키입니다. **Esc**를 누르면 게임이 멈추고 설정 창이 열려 전체 소리, 효과음 크기, 키를 바꿀 수 있습니다. 이미 쓰는 키를 고르면 두 동작의 키가 서로 바뀝니다. 바꾼 값은 그 브라우저에 저장됩니다.

터치 기기에서는 화면에 조이스틱과 버튼이 나타납니다. 조이스틱을 끝까지 밀면 달립니다. 스킬 이름과 수치는 임시이고, 수치는 `js/actors.js`의 `SKILLS`와 `ACTIONS`에서 바꿉니다.

컴퓨터에서는 왼쪽 아래에 공격과 스킬 칸이 세로로 놓이고 그 위에 도움말이 있습니다. 칸이 어두우면 재사용을 기다리는 중이거나 마나가 모자란 상태입니다.

## 구조

| 경로 | 내용 |
| --- | --- |
| `js/core.js` | 수학, 디더링, 도트 글꼴 |
| `js/input.js` | 키보드, 마우스, 터치 입력. 기본 키는 `Keys.LIST`에 있습니다 |
| `js/settings.js` | Esc 설정 창과 설정 저장 |
| `js/audio.js` | 코드로 합성하는 효과음 |
| `js/art.js` | 캐릭터 시트와 이펙트 읽기, 소품 굽기 |
| `js/sprites.js` | 캐릭터 프레임의 위치와 기준점. `tools/build_sprites.mjs`가 만드는 파일이라 직접 고치지 않습니다 |
| `js/effects.js` | 이펙트 시트 정보. `tools/build_effects.mjs`가 만드는 파일이라 직접 고치지 않습니다 |
| `js/arena.js` | 마름모 타일 바닥과 빛 |
| `js/fx.js` | 이펙트 재생, 파티클, 잔상, 피해 숫자, 화면 흔들림 |
| `js/actors.js` | 플레이어, 허수아비, 대련 상대. 공격 타이밍과 피해량은 `ACTIONS` 표에 있습니다 |
| `js/hud.js`, `js/main.js` | 화면 정보, 게임 흐름과 그리기 순서 |
| `assets/source` | 원본 캐릭터 시트. 공격, 스킬, 궁극기, 회피는 `noir_motion_sheet.png`, 달리기와 뒷모습은 `noir_run_sheet.png`, 걷기와 피격은 `noir_action_sheet.png`에서 가져옵니다 |
| `assets/effects` | pixelfx.io에서 가져와 게임 색에 맞춘 이펙트 시트. 연기(`smoke`)만 Leira PixelFX입니다 |
| `tools/build_sprites.mjs` | 원본 시트에서 프레임을 골라 게임용 도트 시트(`assets/sprites/noir.png`)로 변환 |
| `tools/cut.mjs` | 한 프레임을 잘라 검은 배경을 지우고 도트를 줄입니다 |
| `tools/pose.mjs` | 시트에 없는 뒤쪽 공격 프레임을, 뒷모습 그림에 팔과 칼을 새로 찍어 만듭니다 |
| `tools/build_effects.mjs` | pixelfx.io와 Leira 이펙트를 게임용 시트로 변환 |

게임은 외부 라이브러리 없이 HTML5 Canvas와 JavaScript로만 만들었습니다. 시트를 다시 만들 때만 Node.js가 필요합니다.

```
node tools/build_sprites.mjs
```

## 이펙트 바꾸기

[pixelfx.io](https://pixelfx.io/effects/) 저장소를 받아 두고, `tools/build_effects.mjs`의 `LIST`에 이펙트 이름, 프레임 범위, 속도, 색을 적은 다음 실행합니다. 필요한 이펙트를 그려서 시트까지 한 번에 만듭니다.

```
git clone https://github.com/patch-gg/pixelfx
node tools/build_effects.mjs <pixelfx 폴더> <Leira 압축을 푼 폴더>
```

`turn`을 적은 이펙트는 옆, 앞쪽 대각선, 앞, 뒤쪽 대각선, 뒤의 다섯 방향 프레임이 따로 만들어집니다. 왼쪽은 게임에서 좌우로 뒤집습니다. 한 번 그린 이펙트는 `<pixelfx 폴더>/records/noir`에 남으니, 원본에 넘기는 `opts`를 바꿨다면 그 안의 같은 이름 폴더를 지우고 다시 실행하세요.

[Leira PixelFX](https://github.com/Leira-Studio/leira-pixelfx) 이펙트는 앱에서 "게임용 저장 (ZIP)"으로 내보낸 뒤 압축을 풉니다. 넘기지 않은 쪽의 이펙트는 지금 시트를 그대로 둡니다.

두 곳의 이펙트 모두 상업용 게임에 쓸 수 있습니다. pixelfx.io는 MIT 라이선스라서 게임을 배포할 때 `assets/effects/LICENSE-pixelfx.txt`를 함께 넣어야 합니다. Leira PixelFX의 조건은 `assets/effects/LICENSE-Leira-PixelFX.txt`에 있습니다.
