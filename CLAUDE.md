# 조명 리모컨

블루투스로 Aputure, amaran, Nanlite 조명을 조작하는 아이폰·아이패드 앱. 같은 화면이 웹(Bluefy 브라우저)에서도 열린다. 설치와 사용법은 README.md에 있다. 화면 문구, 주석, 커밋 메시지는 한국어로 쓴다.

## 반드시 지킬 것

- **사용자가 "배포해"라고 하기 전에는 `tools/deploy.sh`를 실행하지 않는다.** 시험 후 main에 바로 올리는 스크립트다. main에 올라가면 웹 주소에 배포되고 아이패드 앱도 자동 업데이트된다. main에 직접 푸시하거나 병합하는 것도, GitHub Actions의 배포를 수동으로 실행하는 것도 배포와 같다.
- **조명 키, 백업 파일, 비밀 파일은 절대 올리지 않는다.** 공개 저장소다. 앱에서 내보낸 백업(`조명리모컨-백업-날짜.json`)에는 조명을 조작할 수 있는 키(`netKey`, `appKey`, `node.key`)가 들어 있다. `deploy.sh`는 `git add -A`로 전부 담는다. 파일 이름과 `netKey` 값을 검사하지만 모든 경우를 막지는 못하므로, 커밋 전에 `git status`로 담길 파일을 직접 확인한다.
- **가상 조명 시험만 통과한 것을 실제로 된다고 말하지 않는다.** README 기준으로 실제 조명과 실제 기기에서는 아직 시험하지 않았다. "가상 조명 시험 통과, 실제 조명은 미확인"처럼 구분해서 알린다.

## 고치고 확인하기

화면과 제어 코드는 `web/`에 있고, `tools/build.py`가 한 파일로 묶어 앱에 넣는다.

```bash
npm ci
```

```bash
npm test
```

- 고친 뒤에는 `npm test`로 확인한다. 묶기부터 하고 암호, 메시, 허브, 촬영일 시뮬레이션, 기종, 도면과 BLOCKING 로그인, 일촬표, 촬영 모드 따라가기, 연결 끊김 알림, 문제 보내기, 편의 기능, 화면 배치, 화면, iOS 연결부, 웹 블루투스, 앱 키보드 시험을 차례로 돌린다. 6분쯤 걸린다.
- 클라우드에서 브라우저를 찾지 못해 화면 시험이 중단되면 설치된 것을 지정한다: `CHROME=/opt/pw-browsers/chromium npm test`. 중단된 시험은 통과가 아니다.
- 하나만 돌릴 때도 `npm run build`를 먼저 한다. `native.test.js`는 묶인 결과물을 시험한다.
- `npm test`에 없는 것: `test/soak.test.js`(75초 넘는 무작위 조작), `test/update/main.swift`(자동 업데이트 판단. 실행법은 파일 첫머리), iOS 빌드. 뒤의 둘은 main에 올라간 뒤 GitHub Actions가 돌린다. Swift를 고쳤는데 여기서 빌드하지 못했으면 그렇게 알린다.
- 통신 재시도나 타이밍을 고치면 조건을 늘려 본다: `node test/day.test.js [시작 난수] [횟수] [조건]`. 조건 이름은 파일의 `CASES`에 있다.
- 화면만 볼 때는 `web/`을 로컬 서버로 열고 주소 끝에 `#preview`를 붙이면 가상 조명으로 움직인다. 화면 시험은 `shots/`에 캡처를 남긴다.

## 빌드가 만드는 파일

- `LightRemote.swiftpm/WebContent.swift`, `web/version.json`, `web/index.html`의 `<meta name="build">` 숫자는 `build.py`가 쓴다. 직접 고치지 않는다.
- `web/` 내용이 바뀌면 빌드가 버전 번호를 올린다. 번호는 정수이고 화면에는 10으로 나눠 보인다(`ui.js`의 `ver`, 29 → 2.9). 앱과 `sw.js`가 번호를 비교하므로 저장하는 값은 정수로 둔다. 사용자와 이야기할 때는 화면의 숫자를 쓴다. 위 세 파일을 고친 코드와 함께 커밋한다. 빠지면 Actions의 `git diff --exit-code`에서 배포가 멈춘다.
- `web/app.html`, `web/app.json`, `test/app.html`은 git에 넣지 않는 결과물이다. 아이패드 앱은 배포된 `app.json`과 `app.html`을 받아 간다.
- `web/`에 스크립트를 새로 만들면 `index.html`의 `<script>`(의존 순서대로)와 `sw.js`의 `FILES`에 모두 넣는다.

## 구조

| 파일 | 역할 |
|---|---|
| `web/engine.js` | 조명 값, 씬, 효과, 기록, 전력. 화면과 통신을 모른다. 조작은 모두 `do({ t: ... })`로 들어온다 |
| `web/hub.js` | 엔진 값을 조명에 전달. 제조사별 연결, 재전송, 상태 확인, 등록 |
| `web/brands.js` | 기종 목록(`MODELS`)과 제조사별 명령. 기종을 늘릴 때는 `add` 표에 한 줄을 넣는다. 기존 키는 저장된 내용이 쓰므로 바꾸거나 지우지 않는다 |
| `web/mesh.js`, `web/crypto.js` | 블루투스 메시와 암호 |
| `web/bridge.js` | 실행 환경 구분: iOS 앱(`app`), 웹 블루투스(`web`), 미리보기(`demo`) |
| `web/plan.js` | BLOCKING 앱의 도면 코드(`BLK1.내용.확인값`)를 읽고 조명과 짝지음. 만드는 쪽은 `blocking` 저장소 `public/index.html`의 `rcPlan`, `rcCode`. 형식을 바꾸면 두 앱을 함께 고친다. 불러오면 연결한 조명만 바로 도면 값으로 바뀌고(되돌리기 가능), 연결하지 않은 조명은 사용자가 "끄기"를 고르지 않는 한 바뀌면 안 된다 |
| `web/cloud.js` | BLOCKING 계정 로그인과 도면 읽기(Firebase REST). 쓰는 것은 `report`(문제 보내기) 하나뿐이고 조명 키는 보내지 않는다. 보고의 필드는 `blocking` 저장소 `firestore.rules`의 `rcreports`와 같아야 하므로 함께 고친다. 비밀번호는 저장하지 않고, 로그인 유지 값은 기기 저장에만 두며 백업에 넣지 않는다. 읽은 도면은 `plan.js`의 `from`이 바꾸고, 조명 값은 BLOCKING의 `rcPlan`과 같아야 한다. 벽·가구·장비(`room`)는 로그인으로 받을 때만 오고, 물건 크기는 BLOCKING의 `ADEF`, `SYM`을 따른다. 시험은 가짜 서버(`test/blocking.fake.js`)로 한다 |
| `web/days.js` | BLOCKING에서 최종 저장한 일촬표(`finalsched`)를 정리함. 읽기만 하고 작성 중인 것(`sched`)은 읽지 않는다. 줄의 모양은 BLOCKING의 `schOut`, 시각과 샷 번호는 `shoot.html`의 `planTimes`, `label`과 같아야 한다. 주소, 병원, 배우 이름은 남기지 않는다. 화면은 `ui.js`의 `dayOpen`, `dayShow`. 마지막에 받은 일정은 `state.json`의 `daily`에 두고 백업에는 넣지 않는다. 일정이 넘어가도 조명을 저절로 바꾸지 않는다 |
| `web/shoot.js` | BLOCKING 촬영 모드의 지금 샷(`run`의 `cur`)을 10초마다 물어 따라감(`Follow`). 샷에 붙인 씬(`scene.shot`)이 있으면 그 세팅, 없으면 씬 도면의 세팅을 찾아 지금 조명과 비교한다. BLOCKING에는 샷별 조명 값이 없다. 화면은 `ui.js`의 `chase`, `shotBar`, `guide`. **샷이 넘어가도 조명을 바꾸지 않는다.** 되풀이해 묻는 중에 로그인이 풀려도 로그아웃하지 않는다(`cloud.js`의 `soft`). 물을 때마다 BLOCKING의 Firestore 읽기를 쓰므로 간격을 줄이지 않는다. 상태는 `state.json`의 `follow`에 두고 백업에는 넣지 않는다 |
| `web/report.js` | 최근 오류를 모으고 보낼 글을 만듦. `scrub`이 키, 로그인 정보, 이름을 지운다. 창은 `ui.js`의 `complain`. 사용자가 누르기 전에는 보내지 않는다 |
| `web/care.js` | 연결이 끊긴 모습을 가려내고 언제 알릴지 정함. 화면과 통신을 모른다. 스스로 다시 붙는 짧은 끊김은 알리지 않는다. 문구와 해결 방법은 `ui.js`의 `careCase`. 발열 안내를 띄울 때(`Warm`)도 여기서 정한다. 온도가 아니라 켜 둔 시간만 본다 |
| `web/sim.js` | 가상 조명. 시험과 미리보기에 쓴다 |
| `web/room.js` | 불러온 벽과 가구를 배치도 바닥에 그림. 조작은 받지 않는다 |
| `web/keys.js` | 앱 안의 키보드. 아이패드 키보드가 뜨지 않을 때만 앱에서 나온다(Swift Playgrounds 4.7과 iPadOS 27의 문제). 한글 조합 `LRHangul`은 Node에서도 돌아간다 |
| `web/ui.js`, `web/index.html` | 화면 |
| `Native.swift` | 블루투스, 저장, 공유, 화면 업데이트 받기 |
| `UpdateStore.swift` | 어느 화면 버전을 쓸지 판단. 열리지 않으면 이전 버전으로 돌아간다 |

엔진, 허브, 메시, 암호, 기종, 가상 조명 파일은 브라우저와 Node 시험에서 함께 쓰므로 양쪽에서 돌아가야 한다.

## 새 Swift 기능이 필요할 때

- `Native.swift`의 `api`와 `tools/build.py`의 `API`를 함께 올린다. 그러면 옛 앱은 그 화면을 받지 않는다. 올리지 않으면 옛 앱이 없는 기능을 부르게 된다.
- `bridge.js`의 `call('...')`마다 `Native.swift`에 같은 이름의 `case`가 있어야 한다.
- Swift 코드는 자동 업데이트되지 않는다. 사용자가 앱 파일을 새로 받아야 한다고 알린다.
- 앱의 `UpdateStore` 저장 파일과 `state.json` 형식은 이미 설치된 앱이 읽는다. 형식을 바꾸면 옛 데이터도 열려야 한다.

## 깨뜨리면 안 되는 동작

- 실제 조명(`BR.real`)은 BLOCKING 로그인 뒤에만 조작한다(`ui.js`의 `barred`, `gate`, `vouch`). 한 번 로그인한 기기는 인터넷이 없어도 열려야 하고, 조작하는 중에 막지 않는다.
- 앱을 켜기만 해서는 조명이 바뀌지 않는다. 본체에서 바꾼 값은 화면이 따라간다.
- 켤 때 이전 밝기로 번쩍이지 않게 값을 먼저 보내고 켠다.
- 두 기기가 함께 조작할 때 서로 명령을 되풀이하며 다투지 않는다.
- 저장된 내용을 읽지 못하면 빈 상태로 시작하지 않고 멈춘다. 덮어쓰면 조명 키를 잃는다.
- 메시 순서 번호(`seq`)는 다시 켜도 뒤로 가지 않는다. 뒤로 가면 조명이 명령을 무시한다.
- 화면에 넣는 이름과 메모는 `esc()`를 거친다.
