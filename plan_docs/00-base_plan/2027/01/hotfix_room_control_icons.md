# [핫픽스] 회의실 상단 버튼 아이콘이 보이지 않는 현상

Cycle-Stem: hotfix_room_control_icons
Document-Language: ko
Cycle-Mode: FAST
Risk Level: L2
Fast-Review-Level: L2
Fast-Minimum-Rounds: 1
Fast-Lens-Count: 2
Fast-Lenses: correctness, error_handling
Fast-Reason: #162 배포 후 회의실 상단 버튼이 보이지 않는 운영 장애 긴급 수정
Fast-Audit-Run: fc-74fa9fb9bb9d
Status: IN PROGRESS
Done-Criteria-Revision: 1
ChatForYou-Component-Doc-Gate: v1
Component-Backend: N/A: 버전 문자열만 변경하고 백엔드 소스는 바꾸지 않음
Component-Frontend: REQUIRED

## Phase 00 — 기본 계획

### 배경

v1.1.6(#162) 배포 뒤 회의실 상단 버튼 7개 중 자막 버튼만 보인다는 사용자 제보가 있었다. 기준 커밋은 810e0ddb다.

### 선행 지식

- #162에서 Bootstrap을 4.5.2에서 5.3.8로 올렸다. 버튼 줄은 `.row` 안에 `col-md-1` 이미지 7개가 있는 구조다.
- Bootstrap 4의 `col-md-1`은 `flex: 0 0 8.33%`로 폭을 정해 `.icon_wrap img { width: 24px }`의 영향을 받지 않았다.
- Bootstrap 5의 `col-md-1`은 `flex: 0 0 auto; width: 8.33%`다. 프로젝트 CSS가 폭을 24px로 덮어쓰고, `.row > *`의 좌우 패딩 12px씩이 그 안에 포함되어 그림 폭이 0이 된다.
- 자막 버튼은 `#subtitleBtn { padding: 4px }`가 있어 16px이 남는다.
- 24px 클릭 영역은 남아 있어 기존 e2e의 `click()`은 통과했다.

### 영향과 위험

- 웹과 데스크톱 앱이 같은 프론트엔드 산출물을 쓰므로 둘 다 대상이다.
- CSS는 L1이지만 e2e 테스트와 `build.gradle` 버전 변경이 L2이므로 전체를 L2로 본다.
- 메인 브랜치에 push하면 웹이 자동 배포된다. 커밋, push, 태그는 Phase 05 보고 뒤 사용자 승인을 받아 실행한다.

### 결론

`.icon_wrap` 이미지의 열 폭을 `flex-basis`로 지정해 Bootstrap 4 때의 배치를 복원한다. 버전은 1.1.7로 올린다.

### Done Criteria

- [x] 회의실 상단 버튼 7개의 그림이 화면 폭 1280, 800, 390px에서 모두 그려진다.
- [x] 그림 폭을 재는 e2e 회귀가 수정 전 코드에서 실패하고 수정 후 통과한다.
- [x] SCSS 소스와 커밋된 CSS가 일치한다.
- [x] Gradle, 두 npm 패키지와 잠금 파일 루트가 1.1.7을 사용한다.
- [x] L2 결정론 검증과 프론트엔드 단위 테스트가 통과한다.

### 문서 매핑

- [x] Phase 00 context complete
- [x] Phase 01 requirements and acceptance matrix embedded
- [x] Phase 02 design and failure handling embedded
- [x] Phase 03 ownership, implementation checklist, and verification plan ready

## Phase 01 — 요구사항

### 인수 기준

| 인수 ID | 요구사항 | 실행 입력과 판정 조건 | 담당 | 필수 |
|---|---|---|---|---|
| A1 | 버튼 7개의 그림이 보인다 | 빌드 산출물의 회의실 화면을 1280, 800, 390px로 열어 이미지가 로드되고 패딩을 뺀 폭이 16px 이상이면 PASS | frontend | yes |
| A2 | 회귀 테스트가 결함을 잡는다 | 같은 테스트를 수정 전 CSS로 실행해 실패하면 PASS | qa | yes |
| A3 | #162 이전 배치로 돌아온다 | 768px 이상에서 버튼 칸 폭이 Bootstrap 4와 1px 이내로 같으면 PASS | frontend | yes |
| A4 | 릴리즈 버전이 일치한다 | 버전 파일 5개에서 1.1.7을 확인하면 PASS | frontend | yes |
| A5 | 필수 검증을 통과한다 | L2 검증, 프론트엔드 단위 테스트, 빌드가 exit 0이면 PASS | qa | yes |

### 범위 밖

- 버튼 디자인 변경, 다른 화면의 배치 변경
- 커밋, push, v1.1.7 태그와 릴리즈 산출물 확인. Phase 05 보고 뒤 별도 승인으로 진행한다.

## Phase 02 — 설계

- `static/scss/_layout.scss`의 `.body-kurentoroom .icon_wrap img`에 `flex: 0 0 48px`를 두고, 768px 이상에서는 `flex-basis: 8.333333%`로 바꾼다.
- 48px은 좌우 패딩 24px을 빼고 그림 폭 24px을 남기는 값이다. 768px 미만은 Bootstrap 4에서도 그림 폭이 0이던 구간이라 함께 고쳐진다.
- `static/css/chatroom/common.css`는 SCSS 컴파일 결과와 같게 맞춘다. HTML과 JS는 바꾸지 않는다.
- 좁은 화면에서 7개 칸이 한 줄에 들어가지 않으면 `.row`의 줄바꿈으로 다음 줄에 표시된다.
- 회귀 테스트는 스크립트를 끄고 화면을 열어 로그인과 백엔드 없이 실행한다. 이미지 로드 실패와 그림 폭 0을 각각 구분해 실패시킨다.
- 롤백은 해당 CSS 규칙을 되돌리는 것으로 충분하다. 데이터와 API 변경은 없다.

## Phase 03 — 구현

- [x] File ownership assigned before source edits
- [x] Acceptance IDs mapped to implementation tasks
- [x] Verification command plan recorded

### 소유권

| 담당 | 파일 | 인수 ID |
|---|---|---|
| frontend | `nodejs-frontend/static/scss/_layout.scss`, `nodejs-frontend/static/css/chatroom/common.css`, `nodejs-frontend/static/css/chatroom/common.css.map` | A1, A3 |
| qa | `nodejs-frontend/test/e2e/room-controls.spec.js` | A1, A2 |
| frontend | `springboot-backend/build.gradle`, `nodejs-frontend/package.json`, `nodejs-frontend/package-lock.json`, `chatforyou-desktop/package.json`, `chatforyou-desktop/package-lock.json` | A4 |
| frontend | `sage/project-profile.yaml`, `sage/project-profile.json`, `docs/sage_harness/.manifest.json` | 리뷰 실행 환경 |

### 검증 계획

| 검증 | 명령 | 인수 ID |
|---|---|---|
| 빌드 | `npm run build` | A5 |
| 회귀 (수정 전과 후) | `npm run test:e2e -- room-controls.spec.js` | A1, A2, A3 |
| 버전 일치 | 버전 파일 5개 조회 | A4 |
| 단위 | `bash scripts/verify-frontend-test.sh` | A5 |
| 필수 게이트 | `bash scripts/verify-changes.sh --level L2` | A5 |

### 구현 기록

- `_layout.scss`와 `common.css`에 열 폭 규칙을 추가하고 소스맵을 다시 만들었다.
- `room-controls.spec.js`를 추가했다.
- 버전 파일 5개를 1.1.7로 올렸다. 의존성 변경은 없다.
- 리뷰 중 교차 리뷰어로 지정된 `gpt-5.6-sol`이 계정에서 지원되지 않아 Codex가 비정상 종료했다. 사용자 결정(2027-01-03)에 따라 프로필의 리뷰어 모델을 `gpt-6.2-sol`로 바꾸고 다시 컴파일했다. 리뷰 기준은 바꾸지 않았다.
- 첫 리뷰 run(`rl-212146ac82ec`)은 차단 지적 없이 실측 사용량 250,270이 L2 예산 150,000을 넘어 `BLOCKED/BUDGET_TOK`으로 닫혔다. 사용자 결정(2027-01-03)에 따라 재리뷰 run에만 예산 300,000을 적용하고, L2 기본 예산 150,000은 유지한다. 예산은 run을 열 때 저장되므로 여는 동안만 프로필 값을 바꾼다.
- 1차 렌즈 리뷰의 P3 지적을 반영해 회귀 테스트에 표시 여부, 투명도, 그림 높이, 열 폭 확인을 추가하고 외부 요청을 차단했다.
- Codex 교차 리뷰의 P3 지적을 반영해 768px 미만의 칸 폭(48px)도 확인하고, 버튼 하나가 빠져도 나머지 버튼 검사를 계속하게 했다. SCSS 주석의 패딩 설명도 바로잡았다.

증거 로그는 Git에서 추적하지 않는 `.test-temp/hotfix_room_control_icons/`에 있다. Node 24.22.2로 실행했다.

| 검증 | 결과 |
|---|---|
| 수정 전 회귀 | 3건 중 3건 실패. 자막 버튼을 뺀 6개가 세 화면 폭 모두 그림 폭 0 (`e2e-red.log`) |
| 결함 주입 | 768px 규칙 제거 시 2건, 그림 높이 0이면 3건, 모바일 칸 폭 40px이면 1건, 버튼 제거 시 3건 실패 (`e2e-mut-nomedia.log`, `e2e-mut-zeroheight.log`, `e2e-mut-mobile40.log`, `e2e-mut-missing.log`) |
| 수정 후 회귀 | 3건 중 3건 통과 (`e2e-green.log`) |
| 빌드 | exit 0 (`build.log`) |
| L2 게이트 | exit 0. 백엔드 컴파일과 테스트, 프론트엔드 구문, ESLint, SCSS 통과 (`verify-L2.log`) |
| 프론트엔드 단위 | 122건 중 122건 통과 (`unit.log`) |
| 데스크톱 동기화 | sync와 sync:check exit 0. 동기화된 CSS에 수정 규칙 포함 (`desktop-sync-check.log`) |
| 검증 스크립트 회귀 | test-verify-changes, test-verify-doc-mapping exit 0 |
| 훅 회귀 | Claude와 Codex 각각 4건 실패, exit 1 (`test-claude-hooks.log`, `codex-hooks.log`) |

훅 회귀의 실패 4건(capture_l3, capture_meta_noise, capture_none, post_source_logged)은 기준 커밋 810e0ddb의 깨끗한 복제본에서도 같은 목록으로 실패한다(`base-claude-hooks.log`, `base-codex-hooks.log`). 오류는 `overlay_delivery.validator_unavailable`이며 이번 변경 파일과 관련이 없다. 이번 범위에서 고치지 않는다.

## Phase 04 — 분석

### 설계와 구현의 차이

설계대로 구현했다. 계획에 없던 소스맵 갱신과 리뷰어 모델 설정 변경을 소유권에 추가했다.

### 인수 증거

| 인수 ID | 확인 대상 | 상태 | 증거 | 한계 |
|---|---|---|---|---|
| A1 | 버튼 7개의 그림 | PASS | `e2e-green.log`에서 1280, 800, 390px 모두 이미지 로드와 그림 폭 16px 이상 확인 | 스크립트를 끈 정적 화면이다 |
| A2 | 회귀가 결함을 잡는지 | PASS | `e2e-red.log`에서 수정 전 CSS로 3건 실패, 그림 폭 0 | 없음 |
| A3 | 기존 배치 복원 | PASS | `layout-compare.log`에서 버튼 칸 폭이 1288px에서 110 대 109, 800px에서 69 대 69 | 정수로 반올림한 값이다. 회귀 테스트는 칸 폭과 줄 폭의 1/12 차이가 1px 이내인지 확인한다 |
| A4 | 버전 1.1.7 | PASS | 버전 파일 5개에서 1.1.6이 남지 않았고 1.1.7을 확인 | 태그와 릴리즈는 범위 밖이다 |
| A5 | 필수 검증 | PASS | `verify-L2.log`, `unit.log`, `build.log` 모두 exit 0 | 훅 회귀 4건은 기준 커밋에서도 실패하는 기존 문제다 |

### 커버리지 공백

- 로그인한 실제 회의실과 운영 서버에서는 확인하지 않았다(NOT TESTED). 로컬 백엔드를 띄우지 않았다.
- 회귀 테스트는 `dist`를 검사하므로 빌드를 먼저 실행해야 한다. 기존 e2e 전체의 전제이며 이번에 바꾸지 않는다.
- 패키징한 데스크톱 앱에서는 확인하지 않았다(NOT TESTED). 동기화된 CSS가 같다는 것까지 확인했다.
- 실행 중 스크립트가 버튼에 주는 인라인 스타일은 투명도, 필터, 커서, 포인터 이벤트, 애니메이션이며 폭과 flex는 바꾸지 않는다(`recording.js:598`, `kurento-subtitle-ui.js:81`, `speechSubtitleManager.js:1053`).

### 외부 리뷰 맥락

- 확인할 질문: 768px 경계와 좁은 화면에서 열 폭 규칙이 맞는가. 회귀 테스트가 실패 형태를 놓치지 않는가. 버전 변경이 빠진 곳이 있는가.
