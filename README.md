# VEX

캐릭터를 골라 낭떠러지 위 투기장에서 싸우는 도트 난투 게임입니다. 캐릭터는 2D 도트, 맵은 3D입니다. 지금은 봇 세 명과 싸우는 초안이고, 캐릭터 둘과 맵 하나가 들어 있습니다.

## 실행

설치할 것이 없습니다. 저장소를 받아 `index.html`을 브라우저로 열면 바로 시작합니다. 맵은 WebGL2로 그리므로 최신 Chrome, Edge, Firefox, Safari가 필요합니다. WebGL2를 쓸 수 없으면 바닥만 간단히 보여 줍니다.

## 규칙

- 넷이 서로 싸웁니다. 목숨은 세 개씩이고, 마지막까지 남으면 이깁니다.
- 체력이 다 닳거나 **낭떠러지로 떨어지면** 목숨을 하나 잃고 다시 나옵니다.
- 걷거나 공격할 때는 벼랑 끝에서 멈춥니다. **달리기, 회피, 점프로는 넘어갈 수 있고**, 맞아서 밀려나도 떨어집니다.
- 봇은 공격하기 전에 바닥에 붉은 범위를 보여 줍니다. 범위가 다 차는 순간에 회피하면 상대들이 잠시 느려지고 마나를 얻습니다.
- **훈련장**에서는 목숨이 줄지 않습니다. 허수아비를 치거나, 대련 상대를 불러 연습합니다.

## 캐릭터

| | Noir | 격투가 |
| --- | --- | --- |
| 기본 공격 | 쌍단검 4연속. 등 뒤를 치면 **BACKSTAB**이 떠서 반드시 치명타 | 잽, 스트레이트, 훅, 어퍼컷 |
| 공중 공격 | 회전 베기 | 내리꽂는 주먹 |
| 스킬 1 (마나 20, 3초) | 월영섬. 적을 뚫고 지나가며 베고 뒤늦게 칼자국이 터집니다 | 돌진 정권. 미끄러져 들어가 한 방에 밀어냅니다 |
| 스킬 2 (마나 40, 9초) | 흑야. 주위의 적을 끌어들여 회전 베기를 하고 날립니다 | 지진격. 뛰어올라 바닥을 내리쳐 둘레의 적을 띄웁니다 |
| 궁극기 (마나 60, 20초) | 혈월. 붉은 달 아래에서 몰아치고 기둥을 솟구치게 합니다 | 백열난타. 좌우 주먹을 쉴 새 없이 꽂고 마지막 한 방으로 날립니다 |

격투가의 스킬 이름과 모든 수치는 임시입니다. 수치는 `js/char_noir.js`와 `js/char_fighter.js`, 체력과 목숨은 `js/actors.js`의 `RULES`에서 바꿉니다.

## 조작

| 동작 | 키 |
| --- | --- |
| 이동 (여덟 방향) / 달리기 | WASD / Shift를 누른 채 이동 |
| 점프 | Space |
| 회피 | Q 또는 마우스 오른쪽 버튼 |
| 공격 | J, Z 또는 마우스 왼쪽 버튼. 누르고 있으면 이어집니다 |
| 스킬 1 / 스킬 2 / 궁극기 | K 또는 X / L / I |
| 화면 돌리기 | , 와 . |
| 대련 상대 (훈련장) / 처음부터 다시 | T / R |
| 전체 화면 / 음소거 / 도움말 | F / M / H |
| 설정 | Esc |

공격과 스킬은 여덟 방향으로 나갑니다. 마우스로 공격하면 **커서가 있는 쪽**, 키보드로 공격하거나 스킬을 쓰면 **누르고 있는 이동 방향**, 아무것도 누르지 않으면 **보고 있는 쪽**입니다. 자동으로 적을 노리거나 따라붙지 않습니다.

**Esc**를 누르면 게임이 멈추고 설정 창이 열려 소리 크기와 키를 바꾸거나 캐릭터 선택으로 돌아갈 수 있습니다. 바꾼 값은 그 브라우저에 저장됩니다. 터치 기기에서는 화면에 조이스틱과 버튼이 나타나고, 조이스틱을 끝까지 밀면 달립니다.

## 구조

| 경로 | 내용 |
| --- | --- |
| `js/core.js` | 수학, 디더링, 도트 글꼴 |
| `js/view.js` | 3D 카메라와 WebGL 그리기 |
| `js/maps.js` | 맵 목록(`MAPS`)과 벼랑, 기둥 판정 |
| `js/actors.js` | 싸움의 규칙: 맞는 범위, 밀려남, 추락, 목숨 |
| `js/char_noir.js`, `js/char_fighter.js` | 캐릭터마다 다른 공격, 스킬, 이름 |
| `js/bots.js` | 봇의 판단 |
| `js/menu.js`, `js/hud.js`, `js/main.js` | 캐릭터 선택과 결과, 화면 정보, 게임 흐름과 그리기 순서 |
| `js/input.js`, `js/settings.js`, `js/audio.js` | 입력(기본 키는 `Keys.LIST`), 설정 창, 코드로 합성하는 효과음 |
| `js/art.js`, `js/fx.js` | 그림 읽기와 소품 굽기, 이펙트와 파티클 |
| `js/sprites.js`, `js/fighter.js`, `js/effects.js` | 프레임 위치. `tools`가 만드는 파일이라 직접 고치지 않습니다 |
| `assets/source` | 로고, Noir 시트, 격투가의 원본 그림 |
| `assets/effects` | pixelfx.io에서 가져와 게임 색에 맞춘 이펙트 시트. 연기(`smoke`)만 Leira PixelFX입니다 |

게임은 외부 라이브러리 없이 HTML5 Canvas, WebGL2와 JavaScript로만 만들었습니다. 시트를 다시 만들 때만 Node.js가 필요합니다.

```
node tools/build_sprites.mjs    # Noir: 원본 시트에서 잘라 냅니다
node tools/build_fighter.mjs    # 격투가: 자세를 계산해 도트로 그립니다 (20초쯤)
node tools/build_logo.mjs       # 로고: 원본 그림을 도트 그림(assets/logo.png)으로 바꿉니다
```

## 맵 더하기

`js/maps.js`의 `MAPS`에 항목을 하나 더합니다. 바닥 가장자리(`rim`), 기둥, 시작 자리, 빛, 무늬와 입체 모양을 적으면 벼랑 판정과 카메라는 그대로 쓸 수 있습니다. 아직 맵을 고르는 화면은 없고, `js/main.js`의 `boot`가 첫 번째 맵을 엽니다.

## 격투가 동작 바꾸기

얼굴은 `tools/fighter_heads.mjs`에 방향별 도트로, 몸의 모양은 `tools/fighter_body.mjs`에, 동작은 `tools/fighter_moves.mjs`에 중요한 자세만 적혀 있습니다. 사이 프레임은 자동으로 이어지고 다섯 방향이 한 번에 나옵니다. 왼쪽은 게임에서 좌우로 뒤집습니다.

## 이펙트 바꾸기

[pixelfx.io](https://pixelfx.io/effects/) 저장소를 받아 두고, `tools/build_effects.mjs`의 `LIST`에 이펙트 이름, 프레임 범위, 속도, 색을 적은 다음 실행합니다. 필요한 이펙트를 그려서 시트까지 한 번에 만듭니다.

```
git clone https://github.com/patch-gg/pixelfx
node tools/build_effects.mjs <pixelfx 폴더> <Leira 압축을 푼 폴더>
node tools/build_effects.mjs <pixelfx 폴더> --only=punch,quake    # 적은 이펙트만 다시 만듭니다
```

`turn`을 적은 이펙트는 옆, 앞쪽 대각선, 앞, 뒤쪽 대각선, 뒤의 다섯 방향 프레임이 따로 만들어집니다. 왼쪽은 게임에서 좌우로 뒤집습니다. 한 번 그린 이펙트는 `<pixelfx 폴더>/records/noir`에 남으니, 원본에 넘기는 `opts`를 바꿨다면 그 안의 같은 이름 폴더를 지우고 다시 실행하세요.

[Leira PixelFX](https://github.com/Leira-Studio/leira-pixelfx) 이펙트는 앱에서 "게임용 저장 (ZIP)"으로 내보낸 뒤 압축을 풉니다. 넘기지 않은 쪽의 이펙트는 지금 시트를 그대로 둡니다.

두 곳의 이펙트 모두 상업용 게임에 쓸 수 있습니다. pixelfx.io는 MIT 라이선스라서 게임을 배포할 때 `assets/effects/LICENSE-pixelfx.txt`를 함께 넣어야 합니다. Leira PixelFX의 조건은 `assets/effects/LICENSE-Leira-PixelFX.txt`에 있습니다.
