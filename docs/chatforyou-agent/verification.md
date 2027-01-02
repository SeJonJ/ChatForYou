# ChatForYou Verification Extension

`scripts/verify-changes.sh` is a project-local deterministic gate and must survive SAGE upgrades unchanged. It collects tracked and untracked changes, classifies component and risk impact, runs per-file checks, supports URL-prefix and base selection, and preserves the existing degraded/block exit behavior.

Required regression commands:

```bash
bash scripts/test-verify-changes.sh
bash scripts/test-verify-committed-tree.sh
bash scripts/test-verify-doc-mapping.sh
```

For L2/L3 work, run the project gate at the declared level and record the exact result in Phase 03 and Phase 04.

## 검증 출력과 공유 빌드 산출물

- 키 생성, 로그인, 인증 파일 정리 검증의 원문 출력은 작업자만 접근할 수 있고 Git에서 추적하지 않는 임시 파일로 수집한다. 자격 증명과 사용자가 표시 금지한 값은 공유 출력 전에 가린다. 공개 기본값에도 사용자가 정한 출력 범위를 적용한다. 공유 보고에는 판정과 정리된 증거 경로를 기록한다.
- `dist` 같은 공유 경로를 재생성하는 작업과 같은 경로를 읽는 테스트를 순서대로 실행한다. 재생성 명령의 성공과 산출물 준비를 확인한 뒤 읽는 테스트를 실행한다.
