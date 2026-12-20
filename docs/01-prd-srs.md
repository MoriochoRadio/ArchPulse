# 01. 요구사항 명세서 (PRD / SRS) 및 추적 매트릭스 (RTM)

- **기준 표준**: ISO/IEC/IEEE 29148 경량 적용
- **우선순위 분류**: MoSCoW (`Must`, `Should`, `Could`)
- **문서 버전**: `v1.0.0-draft`

---

## 1. 타깃 사용자 페르소나 및 핵심 시나리오

| 페르소나 | 주요 니즈 | ArchPulse 활용 방식 |
| :--- | :--- | :--- |
| **P1. 풀스택/백엔드 개발자** | 새 프로젝트 구조 설계, 캐시/큐 도입 전 병목 확인, README 아키텍처 문서화 | 구조 작성 → 스파이크 시뮬레이션 → 린터 점검 → Mermaid/SVG·Markdown 내보내기 |
| **P2. AI 애플리케이션 빌더** | RAG·에이전트 서비스의 LLM 지연시간(TTFT), RPM/TPM 429 한도, 월 토큰 비용 예측 | AI 노드 배치 → Semantic Cache 전/후 A/B 레이스 비교 → 최적 구성 확정 |
| **P3. 시스템 디자인 학습자·발표자** | 장애 전파·서킷브레이커·백프레셔 원리를 직관적으로 체득하고 발표 자료로 활용 | 내장 프리셋 실행 → 카오스 스위치로 장애 유발 → 화면 데모/다이어그램 활용 |

---

## 2. 기능 요구사항 (Functional Requirements)

### 2.1 무한 캔버스 및 편집기 (`FR-1xx`)

| ID | 요구사항명 | 상세 설명 | 우선순위 | 마일스톤 |
| :--- | :--- | :--- | :---: | :---: |
| `FR-101` | 무한 캔버스 탐색 | 마우스 휠 줌(25%~250%, 커서 중심 줌), 스페이스+드래그 또는 미들클릭 팬, `Fit to View` / `Reset Zoom` 지원 | Must | v0.1 |
| `FR-102` | 노드 생성·이동·삭제 | 좌측 팔레트 드래그앤드롭 또는 클릭 생성, 격자 스냅(토글 가능), 드래그 이동, 다중 선택(박스 드래그/Shift+클릭), 일괄 이동·복제·삭제 | Must | v0.1 |
| `FR-103` | 엣지(연결선) 편집 | 노드 출력/입력 포트를 드래그해 방향성 베지어 연결선 생성, 엣지 선택·삭제, 가중치/라우팅 비율(%) 및 네트워크 지연(ms) 속성 편집 | Must | v0.1 |
| `FR-104` | 커맨드 기반 Undo/Redo | 모든 그래프 편집(추가·이동·삭제·연결·속성 변경)에 대해 최소 100단계 Undo(`Ctrl+Z`) / Redo(`Ctrl+Y`, `Ctrl+Shift+Z`) 지원 | Must | v0.1 |
| `FR-105` | 미니맵 & 캔버스 HUD | 우하단 축소 미니맵(뷰포트 사각형 클릭/드래그 이동), 현재 줌 배율, 노드/엣지 수, 격자 스냅 토글 표시 | Should | v0.1 |
| `FR-106` | 속성 인스펙터 | 선택된 노드·엣지의 이름, 인스턴스 수, 용량, 지연시간, 실패율, 캐시/큐/타임아웃/서킷브레이커/AI 파라미터를 실시간 폼으로 편집 | Must | v0.1 |
| `FR-107` | 클립보드 및 키보드 단축키 | 선택 노드 복사/붙여넣기(`Ctrl+C/V`), 전체 선택(`Ctrl+A`), 삭제(`Delete/Backspace`), 실행/일시정지(`Space`), 리셋(`R`) | Should | v0.1 |

### 2.2 노드 카탈로그 (`FR-2xx`)

| ID | 요구사항명 | 상세 설명 | 우선순위 | 마일스톤 |
| :--- | :--- | :--- | :---: | :---: |
| `FR-201` | 클래식 인프라 노드 (12종) | `Traffic Source`, `CDN`, `API Gateway`, `Load Balancer`, `API Server`, `Worker Service`, `Serverless Function`, `Redis Cache`, `Message Queue`, `RDBMS`, `NoSQL DB`, `Object Storage` | Must | v0.1~v0.2 |
| `FR-202` | 외부 서비스 노드 (1종) | `External API`: 외부 써드파티 호출 지연, 간헐적 실패, 타임아웃 시뮬레이션용 노드 | Must | v0.2 |
| `FR-203` | AI/LLM 인프라 노드 (4종) | `LLM Gateway` (TTFT·TPOT·RPM/TPM 한도·토큰 단가), `Semantic Cache` (유사도 적중률·임베딩 지연), `Vector DB` (Top-K 검색 지연·인덱스 부하), `Agent Orchestrator` (평균 도구 호출 스텝 배수·재시도 증폭) | Must | v0.3 |
| `FR-204` | 실전 아키텍처 프리셋 (6종) | 원클릭 로드 가능한 내장 프리셋 6종 (기본 3-Tier, 고트래픽 티켓팅 대기열, URL 단축기+캐시, 장애 전파 카오스 랩, 프로덕션 RAG & AI 에이전트, LLM Semantic Cache A/B 비교) | Must | v0.2~v0.3 |

### 2.3 실시간 시뮬레이션 및 카오스 엔지니어링 (`FR-3xx`)

| ID | 요구사항명 | 상세 설명 | 우선순위 | 마일스톤 |
| :--- | :--- | :--- | :---: | :---: |
| `FR-301` | 결정론적 시뮬레이션 실행 제어 | `Play`, `Pause`, `Step (+1 tick)`, `Reset`, 배속(`0.5x`, `1x`, `2x`, `4x`), 난수 시드(`Seed`) 입력 및 고정 재현 | Must | v0.2 |
| `FR-302` | 트래픽 프로파일 시나리오 | `Constant`(일정 RPS), `Ramp`(점진 상승), `Spike`(순간 폭주), `Wave/Diurnal`(주기 변동) 프로파일 및 실시간 슬라이더 배율 조절 | Must | v0.2 |
| `FR-303` | 패킷 흐름 & 열지도 시각화 | 엣지를 따라 이동하는 요청 패킷(정상/캐시히트/에러/429 색상 구분) 애니메이션 및 노드 가동률에 따른 실시간 상태 링·열지도 글로우(초록/노랑/빨강) | Must | v0.2 |
| `FR-304` | 큐잉·백프레셔·타임아웃·재시도 | 노드별 유한 큐 용량, 초과 시 503 드롭, 응답 지연 초과 시 504 타임아웃, 제한된 재시도(Retry) 및 재시도 폭주(Retry Storm) 모델링 | Must | v0.2 |
| `FR-305` | 서킷 브레이커 상태 머신 | 노드/엣지별 서킷 브레이커 활성화 옵션; 오류율 임계치 초과 시 `CLOSED → OPEN → HALF_OPEN` 전이 및 캔버스 배지 표시 | Must | v0.2 |
| `FR-306` | 카오스 엔지니어링 제어 패널 | 실행 중 특정 노드 `Kill (Down)` / `Revive`, `Latency Injection (+ms)`, `Cache Flush (Stampede 유발)`, `Global Traffic Spike (x5)` 버튼 즉시 적용 및 이벤트 타임라인 기록 | Must | v0.2 |

### 2.4 계측 대시보드, 로컬 린터 및 비용 모델 (`FR-4xx`)

| ID | 요구사항명 | 상세 설명 | 우선순위 | 마일스톤 |
| :--- | :--- | :--- | :---: | :---: |
| `FR-401` | 실시간 텔레메트리 대시보드 | 전체/선택 노드의 실시간 RPS, 성공률(%), 에러율(4xx/429/5xx), 지연시간(P50/P95/P99), 평균 큐 깊이 시계열 스파크라인/차트 표시 | Must | v0.2 |
| `FR-402` | 로컬 규칙 기반 아키텍처 린터 | API 없이 그래프 구조 + 시뮬레이션 상태를 분석해 12개 규칙(`AP-001`~`AP-012`) 기반 경고/오류/개선 제안과 관련 노드 하이라이트 제공 | Must | v0.3 |
| `FR-403` | 월간 인프라 + LLM 토큰 비용 추정 | 인스턴스/스토리지 월 단가 + 실제 시뮬레이션 RPS 기반 LLM 입력/출력 토큰 월 추정 비용($/mo) 및 노드별 비용 비중 Breakdown 표시 | Must | v0.3 |
| `FR-404` | 이벤트 타임라인 로그 | 서킷 브레이커 개방, 카오스 주입, 큐 포화, 429 한도 초과 등 주요 사건을 시뮬레이션 타임스탬프와 함께 실시간 로그로 표시 | Should | v0.2 |

### 2.5 A/B 분할 비교 레이스 모드 (`FR-5xx`)

| ID | 요구사항명 | 상세 설명 | 우선순위 | 마일스톤 |
| :--- | :--- | :--- | :---: | :---: |
| `FR-501` | 스냅샷 복제 & 분할 화면 | 현재 보드를 `Variant A (Baseline)`와 `Variant B (Candidate)`로 복제해 좌/우 분할 캔버스로 독립 편집 | Must | v0.3 |
| `FR-502` | 동기화 동시 레이스 실행 | **동일한 Seed, 동일한 트래픽 프로파일, 동일한 카오스 시나리오**를 A/B 두 엔진 인스턴스에 동기화 실행 | Must | v0.3 |
| `FR-503` | A/B 비교 스코어카드 | P99 지연시간 개선율(%), 에러율 변화(pp), 처리량 변화(%), 월 비용 증감($/%)을 실시간 델타 배지로 요약 표시 | Must | v0.3 |

### 2.6 실무 입출력 및 공유 (`FR-6xx`)

| ID | 요구사항명 | 상세 설명 | 우선순위 | 마일스톤 |
| :--- | :--- | :--- | :---: | :---: |
| `FR-601` | `.archpulse.json` 저장/불러오기 | 버전 명시(`schemaVersion`) JSON 파일 다운로드/드래그앤드롭 로드 및 `localStorage` 자동 임시저장(Auto-save) | Must | v0.1 |
| `FR-602` | 압축 URL 공유 | 그래프 JSON을 압축 인코딩(URL Hash)하여 서버 없이 링크만으로 아키텍처 공유 | Should | v1.0 |
| `FR-603` | Mermaid 내보내기 & 가져오기 | 현재 그래프를 `flowchart LR` Mermaid 코드로 복사/내보내기 및 기본 Mermaid flowchart 파싱하여 캔버스 노드로 자동 배치 | Must | v1.0 |
| `FR-604` | Docker Compose 가져오기 | `docker-compose.yml`의 `services`/`depends_on`/이미지명(postgres, redis, nginx, kafka 등)을 파싱해 ArchPulse 노드로 자동 추론·배치 | Should | v1.0 |
| `FR-605` | SVG / PNG / Markdown 리포트 내보내기 | 고해상도 캔버스 이미지(PNG/SVG) 다운로드 및 아키텍처 요약·노드 명세·시뮬레이션 결과·린터 진단·비용표가 포함된 Markdown 리포트 생성 | Must | v1.0 |

### 2.7 다국어(i18n) 및 테마 (`FR-7xx`)

| ID | 요구사항명 | 상세 설명 | 우선순위 | 마일스톤 |
| :--- | :--- | :--- | :---: | :---: |
| `FR-701` | 한국어/영어 실시간 전환 | 헤더 토글로 UI 라벨, 노드 설명, 린터 메시지, 리포트 템플릿을 즉시 한국어(`ko`) / 영어(`en`) 전환 및 사용자 설정 저장 | Must | v0.1 (전 단계 확장) |
| `FR-702` | 다크 스튜디오 / 라이트 테마 | 기본값 "Precision Telemetry Dark" + 문서 캡처용 클린 "Light Blueprint" 테마 전환 | Should | v0.1 / v1.0 |

---

## 3. 비기능 요구사항 (Non-Functional Requirements)

| ID | 카테고리 | 요구사항 명세 | 검증 기준 |
| :--- | :--- | :--- | :--- |
| `NFR-001` | 렌더링 성능 | 노드 60개, 엣지 90개, 활성 패킷 400개 시뮬레이션 중 UI 버벅임 없음 | Chrome 기준 평균 ≥ 55 FPS, 프레임 드롭 최소화 |
| `NFR-002` | 완전 로컬 동작 | 외부 백엔드/API 키/네트워크 없이 모든 핵심 기능 100% 동작 | 오프라인/비행기 모드에서 전체 시나리오 통과 |
| `NFR-003` | 시뮬레이션 결정론성 | 동일 `ArchGraph` + 동일 `seed` + 동일 입력 이벤트 시 매번 동일한 텔레메트리 생성 | Vitest 반복 실행 시 소수점 오차 0 (`toEqual`) |
| `NFR-004` | 계층 격리 | `src/core/*`는 `react`, `window`, `document`에 대한 의존성이 0이어야 함 | ESLint/TS import 제약 + 순수 Node 환경 테스트 통과 |
| `NFR-005` | 데이터 무결성 | 잘못된 JSON/Mermaid/Compose 입력 시 앱 크래시 없이 명확한 검증 오류 메시지 표시 | 스키마 검증기(Zod 또는 타입 가드) 단위 테스트 통과 |
| `NFR-006` | 테스트 커버리지 | 핵심 비즈니스 로직(`src/core/`) 단위 테스트 커버리지 ≥ 85% | Vitest coverage report 기준 |
| `NFR-007` | 초기 로딩 및 번들 | 초기 프로덕션 번들 gzip 크기 ≤ 300 KB (외부 무거운 그래픽/차트 라이브러리 남용 금지) | `vite build` 번들 분석 확인 |
| `NFR-008` | 반응형 데스크톱 지원 | 1280×720 이상 데스크톱 뷰포트에서 모든 패널이 겹치지 않고 조작 가능 | 브라우저 레이아웃 시각 검증 |

---

## 4. 요구사항 추적 매트릭스 (RTM — Requirements Traceability Matrix)

| Req ID | 설계 문서 참조 | 핵심 구현 모듈 | 마일스톤 | 검증 테스트 ID |
| :--- | :--- | :--- | :---: | :--- |
| `FR-101`~`FR-107` | `02-arch`, `04-ui-ux`, `ADR-001`, `ADR-004` | `src/canvas/`, `src/core/commands/`, `src/store/` | v0.1 | `UT-CMD-*`, `IT-CANVAS-*` |
| `FR-201`~`FR-202` | `03-domain-sim` §2 | `src/core/model/catalog.ts` | v0.1~v0.2 | `UT-MODEL-*` |
| `FR-203` | `03-domain-sim` §2.4, §3.5 | `src/core/model/catalog.ts`, `src/core/simulation/llm.ts` | v0.3 | `UT-LLM-*` |
| `FR-204` | `04-ui-ux` §6 | `src/presets/` | v0.2~v0.3 | `UT-PRESET-*` |
| `FR-301`~`FR-306` | `03-domain-sim` §3, `ADR-002` | `src/core/simulation/` | v0.2 | `UT-SIM-*`, `IT-CHAOS-*` |
| `FR-401`, `FR-404` | `03-domain-sim` §3.6, `04-ui-ux` §3 | `src/core/simulation/metrics.ts`, `src/features/telemetry/` | v0.2 | `UT-METRICS-*` |
| `FR-402` | `03-domain-sim` §4 | `src/core/linter/` | v0.3 | `UT-LINT-001`~`012` |
| `FR-403` | `03-domain-sim` §3.7 | `src/core/cost/` | v0.3 | `UT-COST-*` |
| `FR-501`~`FR-503` | `02-arch` §4, `04-ui-ux` §4 | `src/features/race/` | v0.3 | `IT-RACE-*` |
| `FR-601`~`FR-605` | `02-arch` §5, `03-domain-sim` §1 | `src/core/io/` | v0.1, v1.0 | `UT-IO-*` |
| `FR-701`~`FR-702` | `04-ui-ux` §1, §5 | `src/i18n/`, `src/styles/` | v0.1~v1.0 | `UT-I18N-*` |
| `NFR-001`~`NFR-008` | `05-qa-plan` | 전 계층 + `.github/workflows/` | 전 단계 | `PERF-*`, `CI-*` |
