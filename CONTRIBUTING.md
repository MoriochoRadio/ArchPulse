# Contributing & Configuration Management Guide

ArchPulse는 일관된 품질과 추적 가능성을 유지하기 위해 아래 형상관리 규칙을 준수합니다.

## 1. 브랜치 전략 (GitHub Flow)

- `main`: 항상 빌드·테스트가 통과하고 배포 가능한 안정 브랜치입니다.
- 작업 브랜치는 반드시 `main`에서 분기하며 아래 접두사를 사용합니다.
  - `docs/<topic>` — 설계 산출물, ADR, 가이드 문서 작업
  - `feat/<issue-id>-<short-name>` — 신규 기능 개발
  - `fix/<issue-id>-<short-name>` — 버그 수정
  - `refactor/<topic>` — 기능 변화 없는 구조 개선
  - `test/<topic>` — 테스트 보강 및 QA 작업
  - `chore/<topic>` — 빌드, CI/CD, 의존성, 거버넌스 설정

## 2. 커밋 컨벤션 (Conventional Commits)

```text
<type>(<scope>): <subject>

[optional body]

[optional footer(s): Refs #12 / Closes #12]
```

- **허용 Type**: `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `style`
- **주요 Scope**: `canvas`, `sim`, `linter`, `io`, `race`, `ui`, `i18n`, `presets`, `prd`, `arch`, `adr`, `repo`

## 3. Pull Request 및 머지 기준 (Definition of Done)

1. 관련 GitHub Issue 및 요구사항 ID(`FR-xxx`, `NFR-xxx`)가 PR 설명에 연결되어 있어야 합니다.
2. `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`가 모두 오류 없이 통과해야 합니다. (Phase 0 문서 PR은 링크·일관성 검토로 대체)
3. 핵심 도메인/시뮬레이션 로직 변경 시 결정론적 단위 테스트가 함께 추가·갱신되어야 합니다.
4. 설계 변경이 발생한 경우 해당 `docs/` 문서 또는 `docs/adr/`가 동기화되어야 합니다.
