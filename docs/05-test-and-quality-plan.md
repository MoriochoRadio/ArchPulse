# 05. 테스트 전략 및 품질 보증(QA) 계획서

- **문서 버전**: `v1.0.0-draft`
- **관련 요구사항**: `NFR-001`~`NFR-008`, RTM (`docs/01-prd-srs.md` §4)

---

## 1. 품질 보증 목표 및 테스트 피라미드

ArchPulse는 시뮬레이션 수치의 신뢰성과 캔버스 편집의 무결성이 핵심이므로 아래 3계층 검증 체계를 적용합니다.

```mermaid
flowchart TD
    E2E["Layer 3: 실제 브라우저 시각·인터랙션 검증 - 마일스톤 종료 게이트"]
    INT["Layer 2: Store + Simulation + A/B Race 통합 테스트 - Vitest"]
    UNIT["Layer 1: Pure Core 단위 테스트 - Simulation / Commands / Linter / Cost / IO"]

    UNIT --> INT --> E2E
```

### 품질 게이트 기준 (CI 강제)
| 항목 | 도구 | 통과 기준 |
| :--- | :--- | :--- |
| 정적 타입 검사 | `tsc --noEmit` (`strict: true`) | 0 errors |
| 코드 품질 / 계층 격리 | `eslint` (`src/core` 내 React/DOM import 금지 규칙 포함) | 0 errors |
| 단위·통합 테스트 | `vitest run` | 100% pass |
| 핵심 커버리지 | `vitest run --coverage` (`src/core/**`) | Statements ≥ 85%, Branches ≥ 80% |
| 프로덕션 빌드 | `vite build` | 0 errors, 초기 gzip 번들 ≤ 300 KB |

---

## 2. 핵심 테스트 케이스 명세

### 2.1 그래프 커맨드 & Undo/Redo (`UT-CMD-*`)
- `UT-CMD-001`: 노드 추가·이동·삭제·속성 수정 후 `Undo` 시 원본 그래프와 깊은 동등성(`toEqual`) 일치.
- `UT-CMD-002`: 노드 삭제 시 연결된 모든 엣지가 함께 제거되고, `Undo` 시 노드와 엣지가 모두 복원.
- `UT-CMD-003`: 연속 드래그 트랜잭션(`begin`/`commit`)이 단일 Undo 단계로 병합.
- `UT-CMD-004`: 100단계 초과 히스토리에서도 메모리 상한 유지 및 정상 Undo/Redo.

### 2.2 결정론적 시뮬레이션 & 카오스 (`UT-SIM-*`, `IT-CHAOS-*`)
- `UT-SIM-001` (**결정론성 검증**): 동일 그래프 + `seed=42`로 200틱(10초) 2회 실행 시 모든 노드 메트릭과 P50/P95/P99가 비트 단위로 완전 일치(`NFR-003`).
- `UT-SIM-002` (**큐 포화 & 503 드롭**): 용량 100 RPS, 큐 50인 노드에 300 RPS 지속 투입 시 큐가 포화되고 `dropped503 > 0` 발생.
- `UT-SIM-003` (**타임아웃 504 & 재시도 폭주**): 지연 2000ms 외부 API에 타임아웃 500ms 설정 시 504 발생; `maxRetries=3`일 때 유입 트래픽 증폭 확인.
- `UT-SIM-004` (**서킷 브레이커 전이**): 에러율 ≥ 50% 도달 시 `CLOSED → OPEN` 전이 및 다운스트림 유입 차단, `openDurationMs` 경과 후 `HALF_OPEN` 복구 시험, 정상화 후 `CLOSED` 복귀.
- `UT-SIM-005` (**캐시 단축 & Cache Flush Stampede**): 캐시 적중률 80%에서 다운스트림 DB 부하가 약 20%로 감소; `Flush` 직후 적중률이 0%에서 지수 곡선으로 서서히 회복.
- `UT-SIM-006` (**순환 그래프 안전성**): 의도적 Cycle이 포함된 그래프에서도 무한 루프 없이 정상 틱 완료.

### 2.3 AI/LLM 인프라 & 비용 모델 (`UT-LLM-*`, `UT-COST-*`)
- `UT-LLM-001`: `rpmLimit` / `tpmLimit` 초과 트래픽 투입 시 HTTP 429 발생.
- `UT-LLM-002`: `semantic-cache` 적중률 40% 적용 시 `llm-gateway` 실제 유입 RPS 및 월 토큰 비용이 비례 절감.
- `UT-LLM-003`: `agent-orchestrator` (`agentStepMultiplier=3`) 경유 시 다운스트림 호출량 3배 증폭 및 직렬 지연 반영.
- `UT-COST-001`: 고정 인프라 비용 + 동적 LLM 토큰 월 비용 수식 경계값(0 RPS, 고RPS, 멀티 인스턴스) 검증.

### 2.4 로컬 아키텍처 린터 12대 규칙 (`UT-LINT-001` ~ `UT-LINT-012`)
- `AP-001`부터 `AP-012`까지 각 규칙마다 **양성(위반 탐지) 케이스 1건 + 음성(정상 통과) 케이스 1건** 총 최소 24개 테스트 케이스 작성.

### 2.5 A/B 분할 비교 레이스 (`IT-RACE-*`)
- `IT-RACE-001`: 동일한 그래프를 A/B에 넣고 동일 Seed로 100틱 실행 시 A와 B의 모든 메트릭 델타가 정확히 `0`.
- `IT-RACE-002`: Variant B에만 Redis 캐시 또는 Semantic Cache 추가 시, 동일 스파이크에서 Variant B의 P99 지연·비용이 유의미하게 개선됨을 검증.

### 2.6 실무 입출력 & 스키마 무결성 (`UT-IO-*`)
- `UT-IO-001`: `.archpulse.json` 직렬화 → 역직렬화 라운드트립 무손실 검증 및 손상된 JSON 입력 시 안전한 오류 객체 반환(`NFR-005`).
- `UT-IO-002`: URL Hash 압축 인코딩/디코딩 라운드트립 검증.
- `UT-IO-003`: Mermaid 내보내기 문법 유효성 및 기본 `flowchart LR` 임포트 노드/엣지 복원 검증.
- `UT-IO-004`: `docker-compose.yml` 샘플(nginx + api + redis + postgres + worker) 파싱 및 노드 유형 자동 매핑 검증.
- `UT-IO-005`: SVG 내보내기(유효 XML/viewBox) 및 Markdown 리포트 필수 섹션(요약·노드표·시뮬레이션 지표·린터·비용) 포함 검증.

### 2.7 성능 및 브라우저 검증 (`PERF-*`, 마일스톤 게이트)
- `PERF-001`: 노드 60개·엣지 90개 합성 그래프에서 `SimulationEngine.stepTick()` 200회 실행 평균 소요 시간 `< 3ms/tick` (60fps 여유 확보).
- **브라우저 육안/인터랙션 QA**: 각 마일스톤 종료 시 개발 서버를 기동해 실제 브라우저에서 캔버스 렌더링, 줌/팬, 시뮬레이션 패킷 흐름, 카오스 주입, A/B 레이스, 다국어 전환, 레이아웃 깨짐 없음을 직접 확인합니다.

---

## 3. CI/CD 파이프라인 설계 (`.github/workflows/`)

### 3.1 `ci.yml` (모든 PR 및 `main` push 시 자동 실행)
1. Node.js 24 셋업 & `npm ci`
2. `npm run typecheck`
3. `npm run lint`
4. `npm run test:coverage` (커버리지 임계치 미달 시 실패)
5. `npm run build`

### 3.2 `deploy-pages.yml` (`main` push 및 Release 태그 시 자동 배포)
1. `VITE_BASE_PATH=/ArchPulse/` 환경으로 프로덕션 빌드
2. GitHub Pages 공식 액션(`actions/upload-pages-artifact` + `actions/deploy-pages`)으로 `https://moriochoradio.github.io/ArchPulse/` 자동 배포
