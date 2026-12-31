# Noir.

암살자 Noir가 주인공인 도트 액션 RPG. 지금은 이동, 전투, 회피의 손맛을 먼저 잡아 보는 **훈련장 초안**입니다.

## 실행

설치할 것이 없습니다. 저장소를 받아 `index.html`을 브라우저로 열면 바로 시작합니다.

## 조작

| 동작 | 키 |
| --- | --- |
| 이동 | WASD 또는 방향키 |
| 달리기 | Shift (회피 직후 방향키를 유지해도 달립니다) |
| 쌍단검 4연속 공격 | J, Z 또는 마우스 왼쪽 버튼. 누르고 있으면 이어집니다 |
| 월영섬 (마나 20). 연막을 남기고 적을 꿰뚫고 지나갑니다 | K 또는 X |
| 흑야 (마나 45). 회전 베기로 주위를 모두 벱니다 | L 또는 C |
| 회피 | Space. 공격이 나오는 순간에 맞추면 적이 느려지고 마나를 얻습니다 |
| 대련 상대 켜기/끄기 | T |
| 훈련장 초기화 / 소리 / 도움말 | R / M / H |

대련 상대의 등 뒤를 기본 공격으로 치면 **BACKSTAB**이 떠서 반드시 치명타가 됩니다. 상대가 공격하는 순간 회피로 뒤로 빠져나간 다음 노리세요.

터치 기기에서는 화면에 조이스틱과 버튼이 나타납니다. 스킬 이름과 수치는 임시입니다.

## 구조

| 경로 | 내용 |
| --- | --- |
| `js/core.js` | 수학, 디더링, 도트 글꼴 |
| `js/input.js` | 키보드, 마우스, 터치 입력 |
| `js/audio.js` | 코드로 합성하는 효과음 |
| `js/art.js` | 캐릭터 시트와 이펙트 읽기, 소품 굽기 |
| `js/effects.js` | 이펙트 시트 정보. `tools/build_effects.mjs`가 만드는 파일이라 직접 고치지 않습니다 |
| `js/arena.js` | 마름모 타일 바닥과 빛 |
| `js/fx.js` | 파티클, 잔상, 가시, 피해 숫자, 화면 흔들림 |
| `js/actors.js` | 플레이어, 허수아비, 대련 상대. 공격 타이밍과 피해량은 `ACTIONS` 표에 있습니다 |
| `js/hud.js`, `js/main.js` | 화면 정보, 게임 흐름과 그리기 순서 |
| `assets/source` | 원본 캐릭터 시트 |
| `assets/effects` | Leira PixelFX에서 내보내 게임 색에 맞춘 이펙트 시트 |
| `tools/build_sprites.mjs` | 원본 시트를 게임용 도트 시트(`assets/sprites/noir.png`)로 변환 |
| `tools/poses.mjs` | 원본 시트에 없는 포즈. 뒷모습, 앞뒤 걸음, 쌍단검 공격을 도트로 찍습니다 |
| `tools/build_effects.mjs` | Leira PixelFX 내보내기를 게임용 이펙트 시트로 변환 |

게임은 외부 라이브러리 없이 HTML5 Canvas와 JavaScript로만 만들었습니다. 시트를 다시 만들 때만 Node.js가 필요합니다.

```
node tools/build_sprites.mjs
```

## 이펙트 바꾸기

1. [Leira PixelFX](https://github.com/Leira-Studio/leira-pixelfx)에서 이펙트를 고르고 "게임용 저장 (ZIP)"으로 내보냅니다.
2. 받은 ZIP들을 한 폴더 안에 각각 풉니다.
3. `tools/build_effects.mjs`의 `LIST`에서 쓸 이펙트, 프레임 범위, 속도, 색을 정합니다.
4. `node tools/build_effects.mjs <ZIP을 푼 폴더>`를 실행합니다.

베기, 회전 베기, 연막 이펙트는 Leira PixelFX로 만들었습니다. 내보낸 이펙트는 상업용 게임에도 쓸 수 있으며, 조건은 `assets/effects/LICENSE-Leira-PixelFX.txt`에 있습니다.
