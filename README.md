# 조명 리모컨 (아이폰·아이패드)

노트북이나 DMX 장비 없이, 블루투스로 Aputure · amaran · Nanlite 조명을 직접 조작하는 앱입니다.

## 상태

- 실제 조명과 실제 기기에서는 아직 시험하지 않았습니다. 가상 조명으로만 검증했습니다.
- 제조사가 공개하지 않은 블루투스 방식을 쓰므로, 펌웨어 업데이트로 막힐 수 있습니다.
- Swift 코드는 GitHub의 맥 서버에서 시뮬레이터용으로 빌드되는지만 확인합니다.

## 아이패드에 설치 (Mac 필요 없음)

1. App Store에서 Apple의 Swift Playgrounds를 설치합니다. iPadOS 17 이상이 필요합니다.
2. 받은 zip을 파일 앱에서 눌러 풉니다.
3. 폴더 안의 LightRemote.swiftpm을 누르면 Swift Playgrounds에서 열립니다.
4. 재생 버튼을 누르고, 블루투스 사용을 허용합니다.

한 번 설치하면 화면과 조명 제어는 자동으로 업데이트됩니다. 앱을 켜면 뒤에서 새 버전을 받아 두고, 다음에 켤 때 씁니다. 인터넷이 없으면 마지막으로 받은 버전으로 열리고, 새 버전이 열리지 않으면 이전 버전으로 돌아갑니다. 지금 버전은 더보기 → 버전에서 봅니다. Swift 코드(블루투스 연결부 등)가 바뀔 때만 파일을 새로 받아야 합니다.

앱 파일을 새 것으로 바꿀 때는 먼저 더보기 → 백업과 기기 옮기기에서 백업을 내보내세요. 스태프도 아이패드가 있으면 같은 폴더를 받아 무료로 실행할 수 있고, 백업을 불러오면 같은 조명을 함께 조작합니다.

빌드가 실패하면 표시된 오류를 캡처해 두세요. 권한 관련 오류라면 앱 설정의 기능 항목에서 Bluetooth와 Camera를 직접 추가해 보세요.

## 무료로 쓰기: Bluefy 브라우저

Apple 개발자 계정이 필요 없고, 배포하면 같은 주소에서 바로 새 버전이 열립니다.

1. 아이폰·아이패드의 App Store에서 Bluefy를 설치합니다. 사파리는 블루투스를 지원하지 않습니다.
2. Bluefy로 이 저장소의 GitHub Pages 주소를 엽니다.
3. 더보기 → 조명 추가 → 주변 조명 찾기에서 조명을 고릅니다. 목록이 비어 있으면 모든 기기 보기를 누르고 조명 이름을 고릅니다.

- 앱을 다시 열면 상단 문구를 눌러 등록된 조명을 한 번 골라야 할 수 있습니다.
- 조명 키는 그 브라우저 안에만 저장됩니다. 브라우저 데이터를 지우면 사라지므로 조명을 등록한 뒤 백업하세요.
- 주소 끝에 `#preview`를 붙이면 가상 조명으로 화면만 볼 수 있습니다.
- Bluefy에서 실제로 시험해 보지는 못했습니다.

## 아이폰에 설치

Swift Playgrounds는 아이폰에서 쓸 수 없습니다. 둘 중 하나가 필요합니다.

- 유료 Apple 개발자 계정으로 TestFlight에 올려 설치
- Mac의 Xcode에서 LightRemote.swiftpm을 열어 아이폰에 직접 설치

어느 쪽이든 Package.swift의 bundleIdentifier를 본인만의 이름으로 바꿔야 합니다.

## 첫 시험 순서

1. 촬영에 쓰지 않는 B7c나 MC Pro 한 대만 켭니다.
2. 조명의 블루투스를 초기화합니다. 이때 Sidus Link에서는 빠집니다.
3. 앱에서 조명 추가 → 목록에서 선택 → 등록
4. 확인 화면에서 10%, 50%, 색온도, 색이 맞는지 봅니다.
5. 성공하면 같은 브랜드의 다른 기종, 그다음 PavoTube 한 대로 넘어갑니다.

원래 앱으로 돌아가려면 조명 칸을 꾹 눌러 "조명 삭제"를 누르거나 조명 본체에서 블루투스를 초기화한 뒤, 제조사 앱에서 다시 등록합니다.

여러 대를 한꺼번에 관리하려면 조명 화면 오른쪽 위의 "선택"을 누르고 조명을 고릅니다. 켜고 끄기, 깜빡이기, 그룹, 회로, 다시 설정, 삭제를 한 번에 할 수 있습니다. 삭제할 때 응답하지 않은 조명은 목록에 남고, 다시 시도하거나 목록에서만 지울 수 있습니다.

조명을 두 번 누르면 그 조명만 선택됩니다. 꾹 눌러 "밝기와 색 복사"를 고르면 다른 조명에 붙여넣을 수 있습니다. 밝기 옆의 − + 는 1%씩 바꿉니다.

쓰던 조명을 초기화했다면 목록에서 지우지 말고 다시 등록하세요. "전에 쓰던 조명인가요?"에서 그 조명을 고르면 이름, 씬, 그룹, 배치도를 그대로 이어 씁니다.

조절판의 화이트, 컬러 탭은 열어 보기만 해서는 조명이 바뀌지 않습니다. 점이 찍힌 탭이 지금 조명에 적용 중인 값입니다. 효과를 끄려면 효과 탭에서 "없음"을 누르세요.

조명 화면 아래 버튼에는 지금 씬과 다음 씬이 나오고, 전환하는 동안 남은 시간도 나옵니다. 씬 순서는 씬 편집의 "순서 바꾸기"에서 끌어서 바꿉니다. 테이크를 기록하면 알림에서 바로 OK와 메모를 넣을 수 있습니다.

씬, 기록, 그룹을 지우거나 씬을 덮어쓴 뒤에는 알림의 "되돌리기"나 위쪽 되돌리기 버튼으로 살릴 수 있습니다. 앱을 닫으면 되돌릴 수 없습니다. 조명 순서는 더보기 → 조명 관리 → 순서 바꾸기에서 끌어 옮깁니다.

## 고를 수 있는 기종

- **Aputure** (34): LS 600c Pro, LS 600d, STORM 700x, LS 1200d Pro, STORM 1200x, MC Pro, B7c, LS 60d, LS 60x, LS 300d II, LS 300x, LS 600d Pro, LS 600x Pro, LS 600c Pro II, STORM 80c, STORM 400x, STORM 1000c, Electro Storm CS15, Electro Storm XT26, STORM XT52, Nova P300c, Nova P600c, NOVA II 1x1, NOVA II 2x1, MC, MT Pro, INFINIBAR PB3, INFINIBAR PB6, INFINIBAR PB12, INFINIMAT 1x2, INFINIMAT 1x4, INFINIMAT 2x4, INFINIMAT 4x4, INFINIMAT 8x8
- **amaran** (34): F21c, 150c, 300c, 60d S, 60x S, 100d, 100x, 100d S, 100x S, 200d, 200x, 200d S, 200x S, Ray 60c, Ray 120c, Ray 360c, Ray 660c, Pano 60c, Pano 120c, P60c, P60x, F21x, F22c, F22x, T2c, T4c, PT1c, PT2c, PT4c, SM5c, Ace 25c, Ace 25x, Verge, Verge Max
- **Nanlite** (79): PavoTube II 15X, PavoTube II 15XR, PavoTube II 30X, Forza 60B, Forza 60 II, Forza 60B II, Forza 60C, Forza 60CR, Forza 150, Forza 150B, Forza 200, Forza 300 II, Forza 300B, Forza 300B II, Forza 500 II, Forza 500B II, Forza 720, Forza 720B, FS-60B, FS-150, FS-150B, FS-200, FS-200B, FS-200BD, FS-300, FS-300B, FS-300BD, FS-300C, FS-300CD, FS-500, FC-60B, FC-120B, FC-120C, FC-300B, FC-500B, FC-500C, FC-720B, FC-720C, FC-1200B, FC-1200C, Vela 30b, Vela 30c, Vela 150b, Vela 150c, Vela 300b, Vela 300c, Alien 150C, Alien 300C, PavoTube II 6C, PavoTube II 6C-SE, PavoTube II 6CP, PavoTube II 6X, PavoTube II 6XR, PavoTube II 15C, PavoTube II 30C, PavoTube II 60X, PavoTube II 30XR, PavoTube II 60XR, PavoTube T8-7X, PavoTube T8-7X SE, PavoBulb 10C, PavoSlim 60B, PavoSlim 60C, PavoSlim 60CL, PavoSlim 120B, PavoSlim 120C, PavoSlim 240B, PavoSlim 240C, PavoSlim 240CL, PavoSlim 360C, MixPad II 11C, MixPad II 27C, LitoLite 5C, Miro 30c, Miro 60c, LumiPad 28b, LumiPad 30b, Pico, Wand
- **Nanlux** (15): Dyno 650C, Dyno 1200C, Evoke 5C, Evoke 80C, Evoke 150C, Evoke 600C, Evoke 900C, Evoke 1200, Evoke 1200B, Evoke 2400B, Evoke 5000B, TK-140B, TK-200, TK-280B, TK-450

이 가운데 실제 조명으로 확인한 기종은 거의 없습니다. 같은 블루투스 방식을 쓰는 것으로 알려져 넣은 것이며, 새 기종은 등록한 뒤 켜기, 밝기, 색을 먼저 확인하세요. 목록에 없는 기종은 "그 밖의 조명"에서 컬러, 색온도 조절, 단색 중 하나를 고릅니다.

블루투스가 없어 넣지 않은 것: 리모컨(2.4G)만 되는 옛 기종, PavoTube III 15C·30C(NANLINK 자료에 블루투스 표시가 없음). 이런 조명은 Sidus Link나 NANLINK에서도 휴대폰과 바로 연결되지 않습니다.

## 연결이 끊길 때

잠깐 끊긴 연결은 앱이 스스로 다시 잇습니다. 다음 경우에는 "연결이 끊기나요?" 알림이 뜨고, "해결 방법"을 누르면 그 경우에 맞는 순서가 나옵니다. 더보기의 "연결이 끊길 때"에서 언제든 볼 수 있고 알림을 끌 수도 있습니다.

- 블루투스가 꺼졌거나 권한이 없을 때
- 연결이 끊긴 뒤 12초가 지나도 다시 붙지 않을 때
- 3분 안에 세 번 이상 끊겼다가 붙을 때
- 연결은 되어 있는데 일부 조명이 답하지 않을 때

다른 앱에 다녀온 직후 15초 동안은 다시 붙는 중이므로 제조사 연결 끊김은 알리지 않습니다.

## BLOCKING 도면 불러오기

BLOCKING에서 그린 조명 도면을 배치도와 씬으로 가져옵니다.

1. 이 앱의 더보기 → BLOCKING 도면 불러오기에서 BLOCKING 계정(이메일)으로 로그인합니다. 구글로 가입했다면 같은 창의 "비밀번호 메일 받기"로 비밀번호를 먼저 만듭니다.
2. 프로젝트와 도면을 고릅니다. 로그인하지 않으려면 BLOCKING 도면의 "리모컨" → "코드 복사"로 만든 코드를 "코드로 불러오기"에 붙여넣습니다.
3. 도면의 조명이 실제로 어느 조명인지 고르고 "불러오기"를 누릅니다.

도면 하나가 프로젝트 하나가 됩니다. 불러오기만 해서는 조명이 바뀌지 않고, 만들어진 씬을 눌러야 도면 값으로 켜집니다. 도면에 없는 조명은 그 씬에서 꺼집니다. 도면을 고쳤으면 다시 불러오세요. 배치만 새로 바뀌고, 현장에서 맞춰 저장한 밝기와 색은 따로 고르지 않는 한 그대로입니다. 높이·틸트·젤은 씬 메모에 들어갑니다.

로그인해서 불러오면 벽, 바닥, 창문, 문, 가구, 장비, 카메라 이동 경로까지 실제 크기 비율로 배치도 바닥에 그려집니다. 이것들은 리모컨에서 옮기거나 고칠 수 없고, 배치도 위의 "벽·가구"로 감추거나 다시 보입니다. 조명, 사람, 카메라는 옮길 수 있습니다. 코드로 불러오면 벽과 나머지 물건은 넘어오지 않습니다.

## 알려진 한계

- PavoTube 15X·15XR·30X의 명령은 소형 모델 6C의 공개 자료를 따랐습니다. 다른 점이 있을 수 있습니다.
- 등록 뒤 버튼을 눌러도 조명이 반응하지 않으면 조명 편집의 "다시 설정"를 누릅니다. 설정이 멈추면 화면에 남는 [단계] 문구를 알려 주면 원인을 찾기 쉽습니다.
- PavoTube의 그린/마젠타는 값의 형식을 확인하지 못해 뺐습니다. STORM 1200x는 컬러를 지원하지 않는 것으로 처리했습니다.
- 앱이 직접 만드는 효과와 페이드는 앱을 켜 둔 동안만 움직입니다.
- Nanlite Wand는 공개 분석에서 컬러를 바꾸지 못했으므로 흰빛만 조작합니다.
- 나중에 넣은 기종은 내장 효과 대신 앱이 직접 효과를 만들고, Nanlite·Nanlux의 그린/마젠타는 조작하지 않습니다. 색온도 범위도 추정값이 섞여 있습니다.
- 전력 계산의 소비전력은 대부분 추정값입니다. 제품 라벨을 보고 조명 편집에서 고치세요.
- 아이폰과 아이패드에서 함께 쓰려면 한쪽에서 백업을 내보내 다른 쪽에서 불러옵니다. 그 뒤 새로 만든 씬과 기록은 자동으로 옮겨지지 않습니다.

## 고치는 방법

화면과 제어 코드는 web 폴더에 있습니다. `tools/deploy.sh "바뀐 내용"`을 실행하면 앱을 묶고 시험한 뒤 GitHub에 올립니다. main에 올라가면 GitHub Actions가 다시 시험하고, 통과한 버전만 웹 주소에 배포합니다. iOS 앱이 빌드되는지도 함께 확인합니다.

아이패드 앱은 배포된 `app.json`과 `app.html`을 받아 갑니다. 버전 번호는 내용이 바뀔 때 `tools/build.py`가 올립니다. 화면이 새 Swift 기능을 써야 하면 `Native.swift`의 `api`와 `tools/build.py`의 `API`를 함께 올리세요. 그러면 옛 앱은 그 버전을 받지 않습니다.

## 참고한 공개 자료

화면은 awesome-design-md(MIT)의 Apple 분석 문서에 있는 원칙(물러난 화면 요소, 큰 숫자, 어두운 바탕)을 참고했습니다. Apple이 만들거나 인증한 앱이 아닙니다.

명령 형식은 amaran-mcp·amaran-hacs(MIT), nanlite-reverse-engineering(MIT), nanparty의 문서를 참고해 새로 작성했습니다. 등록 뒤 설정 순서는 OpenClapper와 nicholasmullikin/nanlite의 공개 설명을 참고했습니다. Nanlite·Nanlux 기종 이름은 companion-module-nanlite-nanlink의 목록에서, Wand의 밝기 단위는 nanlite-wand-bridge의 실측에서 확인했습니다.
