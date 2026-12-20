# 02. 시스템 아키텍처 설계서 (System Architecture Specification)

- **참조 표준**: C4 Model (Context / Container / Component) + Clean Architecture 계층 격리
- **관련 ADR**: [ADR-001](adr/ADR-001-canvas-rendering-engine.md), [ADR-002](adr/ADR-002-deterministic-simulation-engine.md), [ADR-003](adr/ADR-003-local-first-zero-api-architecture.md), [ADR-004](adr/ADR-004-state-and-command-history.md)
- **문서 버전**: `v1.0.0-draft`

---

## 1. 아키텍처 핵심 원칙

1. **Pure Domain Core (`NFR-004`)**: 시뮬레이션 엔진, 린터, 비용 추정기, 입출력 파서, 그래프 커맨드 엔진(`src/core/`)은 React·DOM·브라우저 API 의존성이 **0%**인 순수 TypeScript로 작성합니다. 이를 통해 Node 환경에서 100% 결정론적 테스트가 가능하고, 향후 Web Worker나 CLI로도 즉시 재사용할 수 있습니다.
2. **Render/Simulation Decoupling**: 60fps 캔버스 렌더링(`requestAnimationFrame`)과 고정 스텝 시뮬레이션(`dt = 50ms`)을 분리합니다. 시뮬레이션 상태는 불변 스냅샷/링 버퍼로 텔레메트리 UI에 제한된 주기(10Hz)로 전달하고, 캔버스는 `requestAnimationFrame` 루프에서 고빈도 패킷 보간(interpolation)을 직접 그려 React 리렌더링 병목을 원천 차단합니다.
3. **100% Local-First (`NFR-002`)**: 네트워크 호출 없이 동작하며, 브라우저 `localStorage` 자동 저장과 파일(`.archpulse.json`) 및 URL Hash 공유로 영속성을 제공합니다.
4. **Multi-Instance Engine Readiness**: A/B 분할 레이스 모드(`FR-501~503`)를 지원하기 위해 시뮬레이션 엔진과 캔버스 컨트롤러는 전역 싱글턴이 아니라 **독립 인스턴스(`SimulationEngine`, `CanvasController`)**로 설계합니다.

---

## 2. C4 아키텍처 다이어그램

### 2.1 Level 1 — System Context

```mermaid
flowchart LR
    User["개발자 / AI 빌더 / 학습자"] -->|"편집 · 시뮬레이션 · 카오스 · A/B 비교"| App["ArchPulse Web Studio - 100% Browser Local"]
    App -->|"읽기/쓰기: .archpulse.json / Mermaid / Docker Compose"| LocalFS["로컬 파일 시스템 및 클립보드"]
    App -->|"자동 임시저장"| LocalStore["Browser localStorage & URL Hash"]
    App -->|"내보내기: PNG / SVG / Markdown 리포트"| Docs["GitHub README / 노션 / 발표 자료"]
```

### 2.2 Level 2 — Container / Runtime Modules (Single-Page Local Studio)

```mermaid
flowchart TD
    subgraph Browser["Browser Runtime - ArchPulse SPA"]
        UI["Presentation Layer: React + Tailwind Panels & HUD"]
        Canvas["Rendering Layer: HTML5 Canvas 2D Engine - 60fps"]
        Store["Application Layer: Zustand Store + Command History"]
        Core["Pure Domain Core: TypeScript Zero-DOM"]
        Storage["Persistence Adapter: localStorage / File / URL Hash"]
    end

    UI -->|"Dispatch Commands & Subscribe Throttled Telemetry"| Store
    Canvas -->|"Pointer/Wheel Events -> Graph Commands"| Store
    Store -->|"Read Graph & Live Frame Ref"| Canvas
    Store -->|"Execute Tick / Lint / Cost / IO"| Core
    Store -->|"Serialize / Hydrate"| Storage
```

### 2.3 Level 3 — Pure Domain Core Component View (`src/core/`)

```mermaid
flowchart TB
    subgraph Core["src/core - Pure TypeScript, Zero DOM/React"]
        Model["model/: ArchGraph, Catalog - 17 Nodes, Validation"]
        Commands["commands/: Command Bus, Undo/Redo Stack, Layout"]
        Sim["simulation/: Fixed-Step Engine, PRNG, Queue, CircuitBreaker, LLM Token Model"]
        Metrics["simulation/metrics.ts: Sliding P50/P95/P99 & Time-Series RingBuffer"]
        Linter["linter/: 12 Static & Dynamic Architecture Rules"]
        Cost["cost/: Cloud Infra + LLM Token Monthly Estimator"]
        IO["io/: JSON Schema, URL Codec, Mermaid, Docker Compose, SVG/Markdown Exporter"]
    end

    Commands --> Model
    Sim --> Model
    Sim --> Metrics
    Linter --> Model
    Linter --> Metrics
    Cost --> Model
    Cost --> Metrics
    IO --> Model
    IO --> Linter
    IO --> Cost
```

---

## 3. 프로젝트 디렉터리 구조

```text
ArchPulse/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── pull_request_template.md
│   └── workflows/
│       ├── ci.yml                  # typecheck, lint, test, build on PR
│       └── deploy-pages.yml        # GitHub Pages auto deploy on main
├── docs/
│   ├── 00-project-charter-and-sdlc.md
│   ├── 01-prd-srs.md
│   ├── 02-system-architecture.md
│   ├── 03-domain-and-simulation-spec.md
│   ├── 04-ui-ux-and-visual-spec.md
│   ├── 05-test-and-quality-plan.md
│   └── adr/
│       ├── ADR-001-canvas-rendering-engine.md
│       ├── ADR-002-deterministic-simulation-engine.md
│       ├── ADR-003-local-first-zero-api-architecture.md
│       └── ADR-004-state-and-command-history.md
├── src/
│   ├── core/                       # 순수 TypeScript (React/DOM 금지)
│   │   ├── model/                  # 스키마, 17종 노드 카탈로그, 검증기
│   │   ├── commands/               # 불변 그래프 커맨드 & Undo/Redo 스택
│   │   ├── simulation/             # PRNG, 큐잉, 서킷브레이커, LLM 모델, 텔레메트리
│   │   ├── linter/                 # 12대 규칙 기반 진단 엔진
│   │   ├── cost/                   # 인프라 + 토큰 월간 비용 추정기
│   │   └── io/                     # JSON, URL 압축, Mermaid, Docker Compose, SVG/MD
│   ├── canvas/                     # HTML5 Canvas 2D 렌더링 & 인터랙션 엔진
│   │   ├── CanvasViewport.ts       # 카메라 행렬(pan/zoom), 좌표 변환, 히트 테스트
│   │   ├── GraphRenderer.ts        # 그리드, 노드 카드, 포트, 베지어 엣지, 열지도 글로우
│   │   ├── PacketRenderer.ts       # 60fps 요청 패킷 파티클 & 장애 파동 이펙트
│   │   └── MinimapRenderer.ts      # 미니맵 렌더링
│   ├── store/                      # Zustand 상태 저장소 & 시뮬레이션 루프 브리지
│   │   ├── workspaceStore.ts       # 그래프, 선택 상태, 커맨드 히스토리, UI 설정
│   │   ├── simulationStore.ts      # 단일/A-B 듀얼 엔진 러너 & 10Hz 텔레메트리 구독
│   │   └── persistence.ts          # localStorage 자동 저장 & URL hash 복원
│   ├── features/                   # UI 기능 모듈 (React + Tailwind)
│   │   ├── toolbar/                # 상단 제어바 (실행, 배속, 시드, 모드, 입출력)
│   │   ├── palette/                # 좌측 노드 카탈로그 & 프리셋 선택기
│   │   ├── inspector/              # 우측 노드/엣지 속성 편집 & 카오스 주입기
│   │   ├── telemetry/              # 하단 실시간 차트(Canvas/SVG 경량 차트) & 이벤트 로그
│   │   ├── linter/                 # 진단 결과 목록, 필터, 노드 점프
│   │   ├── cost/                   # 월간 비용 Breakdown 패널
│   │   ├── race/                   # A/B 분할 비교 레이스 뷰 & 스코어카드
│   │   └── export/                 # 내보내기/가져오기 모달 (JSON/Mermaid/Compose/SVG/MD)
│   ├── presets/                    # 6종 내장 실전 아키텍처 프리셋 정의
│   ├── i18n/                       # 한국어(ko) / 영어(en) 사전 및 훅
│   ├── components/                 # 공통 원자 UI 컴포넌트 (Button, Slider, Badge, Modal)
│   ├── styles/                     # Tailwind 설정 및 테마 토큰
│   ├── App.tsx
│   └── main.tsx
├── tests/                          # 통합/시나리오 테스트 (단위 테스트는 src/**/*.test.ts 공존)
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

---

## 4. 핵심 런타임 데이터 흐름

### 4.1 60fps 렌더링 vs 10Hz React 텔레메트리 분리
React 상태 트리를 매 16ms마다 갱신하면 프레임 드롭이 발생합니다. 이를 방지하기 위해 이중 경로(Dual-Path)를 사용합니다.

```mermaid
sequenceDiagram
    participant RAF as requestAnimationFrame - 60Hz
    participant Engine as SimulationEngine - dt=50ms
    participant Canvas as Canvas2D Renderer
    participant Store as Zustand Telemetry Store - 10Hz
    participant ReactUI as Telemetry Charts & HUD

    RAF->>Engine: accumulator += frameDelta * speedMultiplier
    loop while accumulator >= 50ms
        Engine->>Engine: stepTick(50ms) - deterministic PRNG
    end
    RAF->>Canvas: render(graph, engine.getVisualState(), alpha)
    Note over Canvas: Zero React re-render for packets & heat glow
    opt every 100ms - 10Hz
        Engine->>Store: publishTelemetrySnapshot(metrics, nodeStats, events)
        Store->>ReactUI: selective Zustand selector update
    end
```

### 4.2 A/B 분할 레이스 모드 듀얼 엔진 동기화
A/B 모드 진입 시 `RaceCoordinator`가 동일한 `seed`와 동일한 `TrafficProfile`·`ChaosSchedule`을 두 개의 독립 `SimulationEngine` 인스턴스(`engineA`, `engineB`)에 매 틱 동기화 호출(`stepTick`)합니다.

- **공정성 보장**: 동일한 난수 스트림으로 트래픽 도착 패턴과 글로벌 스파이크가 양쪽에 동일 시각에 발생하므로, 두 아키텍처의 P99 지연시간·에러율·비용 차이는 **100% 구조 차이에서만 기인**합니다.

---

## 5. 확장성 및 미래 연동 경계

- **선택적 BYOK AI 어댑터 경계**: `src/core/linter/types.ts`의 `ArchitectureAdvisor` 인터페이스를 통해 현재는 `LocalRuleLinter`만 바인딩하되, 향후 사용자가 원하면 브라우저에서 직접 LLM API 키를 입력해 추가 리뷰어를 붙일 수 있도록 확장점을 열어 둡니다.
- **Web Worker 확장**: `SimulationEngine`이 순수 TypeScript로 격리되어 있으므로, 추후 500+ 노드 규모의 초대형 시뮬레이션이 필요해질 경우 엔진만 Web Worker로 무수정 이동 가능합니다.
