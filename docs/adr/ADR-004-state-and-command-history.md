# ADR-004: Zustand 상태 관리 및 불변 커맨드 패턴(Undo/Redo)

- **상태**: Accepted (Implemented in v0.1~v1.0)
- **날짜**: 2026-12-20
- **관련 요구사항**: `FR-104`, `FR-501`, `FR-601`, `NFR-004`

---

## 배경 (Context)
무한 캔버스 편집기는 노드 드래그, 다중 이동, 연결, 속성 편집, 프리셋 로드 등 수많은 편집 동작에 대해 **신뢰할 수 있는 Undo/Redo 히스토리**와 **A/B 두 개 그래프 동시 편집**을 지원해야 합니다. 동시에 React UI 리렌더링을 최소화해야 합니다.

## 검토한 대안 (Options Considered)

1. **옵션 A — 순수 Command Engine (`src/core/commands/`) + 경량 Zustand Store (채택)**
   - 모든 그래프 변이는 `applyCommand(graph, cmd) -> { nextGraph, inverseCmd }` 형태의 순수 함수로 정의합니다.
   - 드래그 이동처럼 연속 발생하는 이벤트는 `beginTransaction` / `commitTransaction`으로 하나의 Undo 단위로 병합합니다.
   - Zustand는 UI 선택 상태, 현재 문서, 히스토리 스택, 그리고 10Hz 스로틀링된 텔레메트리 스냅샷만 노출합니다.
2. **옵션 B — Redux Toolkit + 매 스텝 전체 그래프 딥카피 스냅샷**
   - 단점: 보일러플레이트가 크고, 노드 속성 슬라이더 조작 시 히스토리 메모리 증가 및 트랜잭션 병합이 번거로움.
3. **옵션 C — React Context + `useReducer`**
   - 단점: 텔레메트리·인스펙터·툴바 등 세밀한 구독 분리가 어려워 불필요한 전체 트리 리렌더링 유발.

## 결정 (Decision)
**옵션 A (순수 불변 Command Pattern in `src/core/commands/` + Zustand selector store)**를 채택합니다.

## 결과 (Consequences)
- **긍정적**: Undo/Redo 로직을 UI 없이 순수 Vitest 단위 테스트로 100% 검증 가능하며, A/B 레이스 모드에서 Variant A와 Variant B가 동일한 Command Engine을 깔끔하게 공유할 수 있습니다.
- **트레이드오프**: 새 편집 기능을 추가할 때마다 대응되는 Command 타입과 역연산(또는 트랜잭션 패치)을 반드시 등록하는 규율이 필요합니다.
