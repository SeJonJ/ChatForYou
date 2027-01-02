# SAGE 1.3.14 갱신 기본 계획

Document-Language: ko
Cycle-Stem: `sage_upgrade_1_3_14`
Risk Level: L2
Done-Criteria-Revision: 1
ChatForYou-Component-Doc-Gate: v1
Component-Backend: N/A: 백엔드 제품 코드는 변경 범위 밖입니다.
Component-Frontend: N/A: 웹과 데스크톱 제품 코드는 변경 범위 밖입니다.

## 1. 배경

#162 병합을 포함하는 `030f7bf`에서 공식 트랜잭션으로 SAGE를 갱신합니다. Python 3.15.3에서 1.3.14와 두 호스트의 재개 훅을 복제본으로 검증했습니다.

## 2. 목표

사용자 pipx CLI, 프로젝트 프로필, Claude Code와 Codex의 관리 자산을 1.3.6에서 1.3.14로 맞춥니다.

## 3. 인수 기준

패키지 무결성, 설치와 생성 버전, 재개 훅 실행 결과, 프로젝트 고유 파일의 보존을 확인합니다.

## 4. 최종 결론 및 UX 가이드

공개 wheel 해시와 예상한 버전 차이를 확인한 뒤 공식 업그레이드를 사용합니다.

## 5. Done Criteria

- [x] pipx CLI, required, installed, generated 버전이 모두 1.3.14입니다.
- [x] 두 재개 훅, 자산 검사와 프로젝트 검증을 실행합니다.
- [x] 프로젝트 고유 설정과 검증 스크립트가 보존됩니다.

## 6. Done Criteria Revision Log

초기 revision 1. 재계획 기록 없음.
