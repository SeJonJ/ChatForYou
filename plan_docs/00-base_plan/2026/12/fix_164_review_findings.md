# PR #164 자체 리뷰 수정

Cycle-Stem: fix_164_review_findings
Document-Language: ko
Cycle-Mode: FAST
Risk Level: L3
Fast-Review-Level: L3
Fast-Minimum-Rounds: 1
Fast-Lens-Count: 2
Fast-Lenses: correctness, security
Fast-Reason: 자체 리뷰에 따른 코드 수정
Fast-Audit-Run: fc-1ce4882db02a
Status: IN PROGRESS
Done-Criteria-Revision: 1
ChatForYou-Component-Doc-Gate: v1
Component-Backend: N/A: 백엔드 소스 변경 없음
Component-Frontend: REQUIRED

## Phase 00 — 기본 계획

feat/162의 PR #164, 기준 커밋 306c8bf. 세 지적의 회귀를 수정한다. game 및 webrtc 경로 때문에 복합 위험은 L3다. Fast Cycle은 선택한 두 독립 렌즈를 실행하고 도메인 검토와 필수 L3 검증을 적용한다.

### Done Criteria

- [x] 참가 응답 순서가 달라도 두 명 이상 모두 준비하고 주제가 있을 때 시작할 수 있다.
- [x] 백업이 허용한 소스맵 3개를 복원하고 제외 대상 소스맵 정책을 지킨다.
- [x] 공백 경로에서 기대 파일 URL을 Electron URL과 동일한 형태로 구성한다.
- [x] 프런트 회귀, Electron 동기화 및 L3 검증을 수행하고 결과를 기록한다.

### 문서 매핑

- [x] Phase 00 context complete
- [x] Phase 01 requirements and acceptance matrix embedded
- [x] Phase 02 design and failure handling embedded
- [x] Phase 03 ownership, implementation checklist, and verification plan ready

## Phase 01 — 요구사항

### 인수 기준

| 인수 ID | 요구사항 | 검증 방법 | 담당 | 필수 |
|---|---|---|---|---|
| A1 | CatchMind의 두 응답 순서 및 시작 차단 조건 | 기존 classic 렌더러의 jQuery 이벤트와 API 호출 확인 | frontend | yes |
| A2 | 소스맵 3개 롤백과 일반 map 제외 | 임시 디렉터리에서 실제 백업 및 rollback | desktop | yes |
| A3 | 공백 경로 자식 창 탐색 | Electron 실행 환경에서 실제 URL 비교 | qa | yes |
| A4 | 공통 정적 자산 동기 및 검증 | npm sync, sync:check, L3 | frontend | yes |

## Phase 02 — 설계

- 준비 이벤트와 참가 거절에서 진행자의 시작 버튼 및 준비 문구를 동일하게 갱신한다. 선택과 준비 인원, 참여 인원을 함께 확인하며 최소 인원은 2명이다. 후속 라운드의 선택 완료도 같은 조건을 쓴다. 참가자 UI, 이벤트 payload, 카운터 갱신과 서버 상태는 기존 계약을 따른다. 한 명만 남을 때의 초기화 분기는 비활성 상태를 유지한다.
- 동기화 엔진은 복원할 때만 복사 원본의 기준 루트를 전달한다. 복사 재귀에서 같은 루트에 대한 상대 경로로 정확한 vendor map 3개를 판정한다. 일반 복사·백업·목록의 기존 제외 규칙을 유지한다.
- 자식 창 테스트가 Node의 pathToFileURL로 기대 URL을 만들고, 기존과 동일하게 열린 창의 보안 설정을 확인한다.
- game/webrtc 사전 검토는 메시지 계약·순서 및 실패·수명 주기 두 범위를 각각 확인한다.

## Phase 03 — 구현

- [x] File ownership assigned before source edits
- [x] Acceptance IDs mapped to implementation tasks
- [x] Verification command plan recorded

A1 게임, A2 복원, A3 URL, A4 전체 검증.

### 소유권과 사전 확인

- 웹 및 공유 렌더러는 catchMind.js와 기존 Vitest 테스트에 한정한다. 데스크톱은 sync-engine.js, 해당 단위 테스트, desktop.spec.js에 한정한다.
- 읽은 기준은 docs/nodejs_frontend.md, docs/chatforyou_desktop.md, sage/critical-domains/game.md와 webrtc.md다.
- 세 지적의 근거를 확인했다. 3인 방에서 거절이 마지막이면 289c315의 버튼은 활성인데 306c8bf는 비활성이다. 신규 회귀는 49건 중 이 사례 하나가 실패했다. 임시 파일의 vendor map은 백업에 존재했으나 롤백 뒤 누락됐으며, 신규 회귀는 5건 중 하나가 실패했다. 공백 경로는 원문 연결과 브라우저 표준 URL이 다르다.
- 실제 프런트 단위, 데스크톱 파일 복원, 공백 경로 Electron 창 및 L3를 확인한다. 기존 Phase 05 승인은 원래 변경의 이력이다.

검증 결과는 `.test-temp/feat_162_frontend_desktop_security_update/pr164/`에 보존한다. 변경 5파일 기준으로 프런트 122/122, 복원 5/5, macOS 공백 경로 D5 1/1, sync, scss:build, sync:check, node --check 및 L3를 통과했다. SAGE validate는 8개 훅이 통과했고 기존 CORE 스킬 중복 경고로 exit 0이다.

## Phase 04 — 분석

### 인수 증거

| 인수 ID | 확인 대상 | 상태 | 증거 | 한계 |
|---|---|---|---|---|
| A1 | 준비·거절 뒤 시작 | PASS | catchmind-red.log에서 마지막 거절 시 1건 실패. web-green.log에서 두 순서, 1인, 주제 누락, 실제 버튼의 game_setting 요청 검증. 전체 122건 통과. | JSDOM 실행이며 미디어와 외부 API는 호출하지 않는다. |
| A2 | 데스크톱 소스맵 복원 | PASS | sync-red.log에서 복원 소스맵 없음. sync-green.log에서 세 파일 내용과 일반 map 제외 확인. 전체 5건 통과. | 임시 디렉터리에서 실제 복사와 복원 실행. |
| A3 | 공백 경로의 자식 창 | PASS | 같은 공백 경로에서 원본 E2E는 자식 창 탐색 시간 초과, 수정본은 실제 macOS Electron D5 및 샌드박스 검사 1/1. | Windows E2E 미실행. |
| A4 | 동기화와 필수 검증 | PASS | sync, SCSS, sync:check, 수정 파일 구문·ESLint·L3 통과. | 별도 API·운영 환경을 사용하지 않았다. |

게임 공개 메시지와 WebRTC 시그널링 계약의 diff는 없다. 기존 PR 검토의 세 지적에 한정한다.
