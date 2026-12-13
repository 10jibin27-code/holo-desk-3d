# 🖐️ HoloDesk 3D — 손짓·음성으로 조작하는 3D 홀로그램 작업실

웹캠 손짓(스와이프·핀치·손바닥)과 음성 명령으로 **3D 홀로그램 태스크 카드**, **포모도로 타이머**,
**집중 사운드**를 조작하는 100% 브라우저 실행 웹앱. 카메라가 없어도 마우스·터치·키보드로 모든
기능이 동작한다.

- 예정 도메인: `https://holo.trendtopichub.com`
- 서버·DB·로그인 없음. 정적 배포(Vercel 무료)로 유지비 0원.
- 카메라 영상은 기기 안에서만 처리되고 전송되지 않는다. (음성 인식만 브라우저 정책상 구글 서버 처리)

## 스택

- Vite 7 + React 19 + TypeScript 5.9
- Tailwind CSS v4 (`@tailwindcss/vite`)
- **Three.js 0.187** (순수 Three.js, r3f 미사용) — `src/three/HoloScene.ts`
- **MediaPipe Tasks Vision 1.3** (`HandLandmarker`, wasm+모델 로컬 번들, 버튼을 눌러야 로드)
- Web Speech API(`ko-KR`) + 텍스트 입력 폴백
- **Web Audio API 자체 합성** — 로파이·화이트노이즈·빗소리, 외부 음원 파일 0
- Vitest 3 (손짓 상태 머신·음성 파서·스토어/타이머 = 55 테스트)

## 명령

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # tsc -b && vite build
npm run preview   # 빌드 결과 미리보기
npm test          # vitest run (55 tests)
```

## 폴더

```
src/
  lib/
    gesture.ts        # 손짓 상태 머신 (순수, 시간 기반) + 임계값 표
    handPose.ts       # 합성 손 landmark (테스트 fixture + 가상 손)
    handSim.ts        # 카메라 없이 손짓을 연습·시연하는 가상 손 (30Hz 가상 시간)
    handTracker.ts    # MediaPipe HandLandmarker 지연 로드 + getUserMedia
    voice.ts          # 한국어/영어 음성 명령 파서 (순수)
    store.ts          # React 밖 외부 스토어 + reducer, endsAt 기반 타이머
    audio.ts          # Web Audio 합성 (로파이 코드 진행, 노이즈, 빗방울)
    cardTexture.ts    # 3D 카드 CanvasTexture 렌더러
  components/         # HoloStage · GesturePanel · VoicePanel · TaskBoard · TimerPanel · SoundPanel · DemoHud
  three/HoloScene.ts  # 우주 배경·그리드·프로젝터 빔·카드 캐러셀·포모도로 링·파티클
  pages/              # Home · About · Privacy · Terms · NotFound
public/
  mediapipe/          # vision_wasm_internal.{js,wasm} (15MB) + hand_landmarker.task (7.8MB)
  fonts/              # Pretendard 400/700/900 (self-hosted)
  og-cover.png        # 1200×630
scripts/
  visual-check.cjs    # 데스크톱·모바일·카메라 실브라우저 검수 (스크린샷 포함)
  hand-e2e.cjs        # 손 사진 Y4M을 가상 카메라로 넣어 인식→타이머까지 확인
  shot.cjs            # 빠른 스크린샷
  og-shot.cjs         # OG 이미지 재생성
  og.html             # OG 이미지 원본
```

## 손짓 판정 (핵심)

| 항목 | 값 | 비고 |
| --- | --- | --- |
| 좌표 | 화면 좌표(거울 반전) + 종횡비 보정 | 손목 정규화는 손 모양 판정에만 |
| 손 크기 P | `max(d(0,9), d(5,17))` | 기울어져도 안정 |
| 스와이프 | 260ms 창, `|dx| ≥ 0.18(폭)`, `0.9폭/초`, `|dy| ≤ 0.6|dx|`, 샘플 2+ | 프레임 수 아닌 시간 기준 |
| 스와이프 쿨다운 | 450ms, 반대 방향은 600ms 동안 임계값 ×1.5 | 손을 되돌리는 동작 차단 |
| 손 진입 | 첫 150ms는 이력에 넣지 않음 | 가장 흔한 오탐 제거 |
| 핀치 | `r = d(4,8)/P` < 0.28(60ms·2프레임) 시작, > 0.42 해제 | 히스테리시스, 원본 좌표 사용 |
| 핀치 탭 | 완료 전에 놓으면 확대 토글 | 중간 무동작 구간 없음 |
| 핀치 유지 | 1.1초 + 이동 < 0.05폭 → 완료, 진행 링 표시 | 350ms부터 링 |
| 손바닥 | 4/5 손가락 펴짐(검지·중지 필수), 손목 이동 < 0.12폭/초, 1초 유지 | 손바닥 접힘 300ms 뒤 재무장 |
| 손 소실 | 200ms 이상 → handLost 1회 | 66ms 끊김은 무시 |
| 전역 쿨다운 | 동작 후 300ms | 동작 간 충돌 방지 |

방향 규칙은 터치 관례를 따른다: **손을 오른쪽으로 → 이전 카드, 왼쪽으로 → 다음 카드**.

## 검수 결과

- `npm run build` 통과 (tsc + vite)
- `npm test` **59 tests 통과** — 손짓 18(15·30·60fps 포함), 음성 23, 스토어/타이머 18

### 2026-12-13 보완 (시연 HUD)

- **시연 중 광고 가드**: Auto ads의 좌우 200×600 레일·앵커 광고는 `<html>` 아래에
  `position: fixed !important; z-index: 2147483647 !important; display: block !important`로 붙어
  HUD를 가렸다. `src/lib/demoAds.ts`가 시연 중 그 인라인 display를 `none !important`로 바꾸고
  (600ms마다 재확인), 시연을 닫으면 원래 값으로 되돌린다. `index.css`의 `html.holo-demo` 규칙은
  인라인 !important가 없는 광고 자리용 보조 장치다.
- **시연은 카메라 없이 연다**: `setDemo`가 `gestureMode`를 끄고 `gestureStatus`를 `off`로 바꾼다.
  시연을 닫아도 카메라는 다시 요청하지 않고, 손짓은 사용자가 따로 켠다(권한 팝업으로 흐름을 끊지 않음).
- **카메라 없을 때 라벨 동기화**: 트래커 상태(`no-camera`·`permission-denied`·`error`·`virtual`)를
  스토어에 올려 헤더 버튼이 `손짓 켜짐` 대신 `가상 손 모드`/`카메라 권한 거부`로 바뀌고,
  패널 배지는 `CAM.X`, 칩은 `가상 손 모드`가 된다.
- **메모리 고지·완료 토스트**: 카드를 추가하면 `브라우저 메모리에만 저장되며 새로고침하면 초기화됩니다`
  안내가 보드 안에 8초간 뜨고, 핀치 유지·버튼으로 완료하면 `✅ '카드명' 완료 — 다음 카드로` 토스트가 뜬다.
- 실브라우저 검수(Playwright, 카메라 없는 환경): 헤더 `가상 손 모드`·`CAM.X` 전환, 시연 진입 시
  `html.holo-demo` + 인라인 !important 광고 `display: none` → 시연 종료 후 `display: block` 복원,
  카메라 재요청 없음, 메모리 고지·완료 토스트 표시, 콘솔 에러 0건.
- **실제 손 사진을 가상 카메라(Y4M)로 넣은 엔드투엔드 검증**: MediaPipe가 손을 인식해
  스켈레톤·TRACKING 표시 → 손바닥 1초 유지 → 포모도로 타이머 자동 시작(24:59→24:54)까지 확인.
  증거: `screenshots/desktop-12-hand-tracking-live.png`, `screenshots/desktop-13-camera-hand-page.png`
- Playwright 실브라우저 (데스크톱 1280×800 / 모바일 390×844 / 가상 카메라)
  - WebGL2 컨텍스트 생성, 캔버스 애니메이션 변화 확인
  - 카드 넘기기·확대·태스크 추가/완료·타이머 카운트다운·사운드 토글·음성 텍스트 명령
  - 가상 손으로 스와이프/핀치/손바닥 → 카드 이동·확대·타이머 토글
  - 카메라 권한 → getUserMedia 640×480 스트림 + MediaPipe 모델 로드 + 프리뷰 표시
  - 모바일 드래그 카드 넘김, 시연 HUD 9:16
- 콘솔 에러 0건 (데스크톱·모바일·카메라)
- 스크린샷: `screenshots/`

### 손 사진으로 카메라 경로 재현하기

```bash
# 1) 손 사진을 640×480 YUV420 Y4M으로 변환 (ffmpeg 이미지 디코더가 없는 환경 대비 Python 사용)
python3 tools/make-hand-y4m.py palm.jpg palm.y4m
# 2) 가상 카메라로 앱 실행 + 검증
HAND_Y4M=$PWD/palm.y4m node scripts/hand-e2e.cjs
```
(검수 환경에서 사용한 변환 스크립트는 `tools/make-hand-y4m.py`)

## 배포 (아직 실행하지 않음 — 승인 후)

1. GitHub 새 레포 생성 후 push (작성자 `박지빈 <10jibin27@gmail.com>`)
2. Vercel 프로젝트 연결 (Framework: Vite, Output: dist, `vercel.json` 포함)
3. 가비아 DNS에 `holo` CNAME → `cname.vercel-dns.com`
4. Google Search Console·네이버 서치어드바이저·빙에 사이트맵 제출
5. AdSense 슬롯 연결 (현재 `1577792542` — holo 전용 슬롯으로 교체 권장)

예상 비용: **0원** (Vercel 무료 플랜 + 기존 trendtopichub.com 서브도메인)

## 성능·개인정보 메모

- 첫 로딩 JS: three 약 131KB(gzip) + 앱 약 118KB(gzip). MediaPipe(약 23MB)는 손짓 모드를 켤 때만.
- 모바일: DPR 1.5 상한, 파티클 절반, 안티앨리어싱 off. 손 인식은 데스크톱 30Hz / 모바일 20Hz.
- 손 인식은 브라우저 WebAssembly에서만 실행. 마이크는 ‘누르고 말하기’ 동안만, Chrome 음성 인식은
  오디오를 구글 서버에서 처리(개인정보처리방침에 명시).
- 할 일·타이머는 브라우저 메모리에만 저장(새로고침 시 초기화).

## 면책

생산성 도구이며 의료·법률·재무 조언이 아니다. 손 인식·음성 인식의 정확도와 모든 기기에서의
동작을 보장하지 않는다.
