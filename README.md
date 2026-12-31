# Noir.

암살자 Noir가 주인공인 도트 액션 RPG. 지금은 이동, 전투, 회피의 손맛을 먼저 잡아 보는 **훈련장 초안**입니다.

## 실행

설치할 것이 없습니다. 저장소를 받아 `index.html`을 브라우저로 열면 바로 시작합니다.

## 조작

| 동작 | 키 |
| --- | --- |
| 이동 (여덟 방향) | WASD |
| 점프 | Space. 공중에서 공격하면 회전 베기가 나갑니다 |
| 앉기 | C를 누르는 동안. 앉아서 공격하면 단검을 빠르게 찌릅니다 |
| 회피 | Q 또는 마우스 오른쪽 버튼. 공격이 나오는 순간에 맞추면 적이 느려지고 마나를 얻습니다 |
| 달리기 | Shift를 누른 채 이동 |
| 쌍단검 4연속 공격 | J, Z 또는 마우스 왼쪽 버튼. 누르고 있으면 이어집니다 |
| 월영섬 (마나 20). 연막을 남기고 적을 꿰뚫고 지나갑니다 | K 또는 X |
| 흑야 (마나 45). 회전 베기로 주위를 모두 벱니다 | L |
| 대련 상대 켜기/끄기 | T |
| 훈련장 초기화 / 전체 화면 / 음소거 / 도움말 | R / F / M / H |
| 설정 | Esc |

대련 상대의 등 뒤를 기본 공격으로 치면 **BACKSTAB**이 떠서 반드시 치명타가 됩니다. 상대가 공격하는 순간 회피로 뒤로 빠져나간 다음 노리세요.

위 표는 기본 키입니다. **Esc**를 누르면 게임이 멈추고 설정 창이 열려 전체 소리, 효과음 크기, 키를 바꿀 수 있습니다. 이미 쓰는 키를 고르면 두 동작의 키가 서로 바뀝니다. 바꾼 값은 그 브라우저에 저장됩니다.

터치 기기에서는 화면에 조이스틱과 버튼이 나타납니다. 조이스틱을 끝까지 밀면 달립니다. 스킬 이름과 수치는 임시입니다.

## 구조

| 경로 | 내용 |
| --- | --- |
| `js/core.js` | 수학, 디더링, 도트 글꼴 |
| `js/input.js` | 키보드, 마우스, 터치 입력. 기본 키는 `Keys.LIST`에 있습니다 |
| `js/settings.js` | Esc 설정 창과 설정 저장 |
| `js/audio.js` | 코드로 합성하는 효과음 |
| `js/art.js` | 캐릭터 시트와 이펙트 읽기, 소품 굽기 |
| `js/effects.js` | 이펙트 시트 정보. `tools/build_effects.mjs`가 만드는 파일이라 직접 고치지 않습니다 |
| `js/arena.js` | 마름모 타일 바닥과 빛 |
| `js/fx.js` | 파티클, 잔상, 가시, 피해 숫자, 화면 흔들림 |
| `js/actors.js` | 플레이어, 허수아비, 대련 상대. 공격 타이밍과 피해량은 `ACTIONS` 표에 있습니다 |
| `js/hud.js`, `js/main.js` | 화면 정보, 게임 흐름과 그리기 순서 |
| `assets/source` | 원본 캐릭터 시트 |
| `assets/effects` | pixelfx.io와 Leira PixelFX에서 가져와 게임 색에 맞춘 이펙트 시트 |
| `tools/build_sprites.mjs` | 원본 시트를 게임용 도트 시트(`assets/sprites/noir.png`)로 변환 |
| `tools/run_poses.mjs` | 달리기 시트(`assets/source/noir_run_sheet.png`)에서 방향별 프레임을 고르고 배경을 지웁니다 |
| `tools/poses.mjs` | 원본 시트에 없는 포즈. 뒷모습, 앞뒤와 대각선 걸음, 점프, 앉기, 쌍단검 공격을 도트로 찍습니다 |
| `tools/build_effects.mjs` | 내보낸 이펙트를 게임용 시트로 변환 |

게임은 외부 라이브러리 없이 HTML5 Canvas와 JavaScript로만 만들었습니다. 시트를 다시 만들 때만 Node.js가 필요합니다.

```
node tools/build_sprites.mjs
```

## 이펙트 바꾸기

[pixelfx.io](https://pixelfx.io/effects/) 이펙트는 명령으로 바로 뽑을 수 있습니다.

```
git clone https://github.com/patch-gg/pixelfx
cd pixelfx
node tools/render.mjs melee/spin-slash --sheet
```

이렇게 하면 `pixelfx/records` 폴더에 시트가 생깁니다. [Leira PixelFX](https://github.com/Leira-Studio/leira-pixelfx) 이펙트는 앱에서 "게임용 저장 (ZIP)"으로 내보낸 뒤 압축을 풉니다.

그다음 `tools/build_effects.mjs`의 `LIST`에 이펙트, 프레임 범위, 속도, 색을 적고 실행합니다. 폴더에 없는 이펙트는 지금 시트를 그대로 둡니다.

```
node tools/build_effects.mjs <pixelfx/records 폴더> <Leira 압축을 푼 폴더>
```

두 곳의 이펙트 모두 상업용 게임에 쓸 수 있습니다. pixelfx.io는 MIT 라이선스라서 게임을 배포할 때 `assets/effects/LICENSE-pixelfx.txt`를 함께 넣어야 합니다. Leira PixelFX의 조건은 `assets/effects/LICENSE-Leira-PixelFX.txt`에 있습니다.
