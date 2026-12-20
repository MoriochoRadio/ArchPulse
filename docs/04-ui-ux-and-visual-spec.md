# 04. UI/UX 설계서 & 비주얼 디자인 시스템

- **디자인 컨셉**: **Precision Telemetry Studio** — 항공 관제/APM 대시보드의 정밀함과 Figma급 무한 캔버스의 쾌적함을 결합
- **문서 버전**: `v1.0.0-draft`
- **관련 요구사항**: `FR-101`~`FR-107`, `FR-303`, `FR-401`, `FR-501`~`FR-503`, `FR-701`~`FR-702`

---

## 1. 비주얼 디자인 토큰 (Color & Typography)

### 1.1 기본 다크 스튜디오 테마 (`theme: 'dark'`, 기본값)
| 용도 | HEX | 설명 |
| :--- | :---: | :--- |
| Canvas Background | `#090D16` | 무한 캔버스 배경 + 미세 도트 그리드(`#1E293B`) |
| Panel Surface | `#111827` | 좌/우/하단 패널 표면 (반투명 글래스 HUD 보조) |
| Card / Node Surface | `#161F31` | 캔버스 노드 카드 배경 |
| Subtle Border | `#243047` | 패널 및 비선택 노드 테두리 |
| Primary Text | `#F1F5F9` | 핵심 라벨 및 제목 |
| Secondary / Muted Text | `#94A3B8` | 보조 지표, 단위, 힌트 |

### 1.2 시맨틱 상태 및 카테고리 컬러
| 의미 | HEX | 적용 대상 |
| :--- | :---: | :--- |
| **Healthy / Success** | `#10B981` (Emerald) | 정상 노드 가동률(<70%), 정상 응답 패킷 |
| **Warning / Throttled** | `#F59E0B` (Amber) | 높은 부하(70~89%), 429 Rate Limit, `HALF_OPEN` 배지 |
| **Critical / Error / Killed** | `#F43F5E` (Rose) | 포화(≥90%), 503/504 에러 패킷, 장애 노드, `OPEN` 배지 |
| **Cache Hit Short-Circuit** | `#38BDF8` (Sky) | CDN / Redis / Semantic Cache 적중 반환 펄스 |
| **AI / LLM Accent** | `#8B5CF6` (Violet) | AI 인프라 카테고리 배지 및 토큰 스트림 패킷 |
| **Ingress / Compute / Data** | `#06B6D4` / `#3B82F6` / `#14B8A6` | 카테고리 구분 왼쪽 컬러 스트라이프 |

### 1.3 라이트 블루프린트 테마 (`theme: 'light'`)
- README·논문·발표 슬라이드 캡처 시 인쇄 친화적 배경(`#F8FAFC`), 선명한 슬레이트 테두리(`#CBD5E1`)와 고대비 상태 배지를 제공합니다.

### 1.4 타이포그래피
- **UI/라벨**: `Inter`, `Pretendard`, system-ui sans-serif
- **수치/텔레메트리/코드**: `JetBrains Mono`, monospace (`tabular-nums` 필수 적용으로 실시간 수치 떨림 방지)

---

## 2. 메인 워크스페이스 레이아웃 와이어프레임

```text
+---------------------------------------------------------------------------------------------------+
| [ArchPulse] [Preset v] | [▶ Play] [⏸] [⏭ Step] [↺ Reset] [1x v] [Seed: 42] [⚡ Spike x5]        |
|                        | [Single | A/B Race] [Import/Export] [KO/EN] [🌙/☀]                      |
+-------------------+---------------------------------------------------------+---------------------+
| NODE PALETTE      |                                                         | INSPECTOR / CHAOS   |
| [Search nodes...] |              INFINITE INTERACTIVE CANVAS                | [Props][Lint][Cost] |
|                   |                  (HTML5 Canvas 2D)                      |                     |
| ▸ Ingress (4)     |     +-----------+       (packets)     +------------+    | Selected:           |
|   • Traffic Src   |     | Traffic   |=====> • • • =======>| API Server |    |  API Server (x2)    |
|   • CDN           |     +-----------+                     +------------+    |                     |
|   • API Gateway   |                                          |      |       | Instances  [==o--]2 |
|   • Load Balancer |                                   +------+      +----+  | Capacity   250 RPS  |
|                   |                                   v                  v  | Base Lat   25 ms    |
| ▸ Compute (3)     |                            +------------+     +------+  | Timeout    1500 ms  |
| ▸ Data (5)        |                            | Sem. Cache |     | LLM  |  | Retries    [ 1 ]    |
| ▸ AI / LLM (4)    |                            +------------+     +------+  | [x] Circuit Breaker |
|   • LLM Gateway   |                                                         |                     |
|   • Semantic Cache|                                                         | --- CHAOS PANEL --- |
|   • Vector DB     |                                     +----------------+  | [☠ Kill Node]       |
|   • Agent Orch.   |   [Zoom 100%][Fit][Snap]            |   MINIMAP      |  | [+500ms Latency]    |
| ▸ External (1)    |                                     +----------------+  | [💧 Flush Cache]    |
+-------------------+---------------------------------------------------------+---------------------+
| TELEMETRY DOCK [▲/▼]  | RPS: 240/s | OK: 99.1% | P50: 42ms P95: 118ms P99: 210ms | Est: $1,240/mo |
| [Live Latency Chart (P50/P95/P99)]  [Throughput & Error Rate Chart]  [Event Log: 00:14 CB OPEN..] |
+---------------------------------------------------------------------------------------------------+
```

---

## 3. 캔버스 노드 카드 해부도 & 시각 문법

### 3.1 노드 카드 (`210px × 96px` 월드 좌표 기준)
```text
+------------------------------------------+
|▌ [Icon] LLM Gateway            [x2] [AI] |  <- 좌측 카테고리 컬러바 + 인스턴스 배지
|------------------------------------------|
|  Load [██████████░░░] 78%     Q: 14/100  |  <- 실시간 가동률 바 + 큐 적체 표시
|  34.2 rps   |   612 ms   |   429: 2.1%   |  <- tabular-nums 실시간 핵심 지표
+------------------------------------------+
   (In Port ○)                  (Out Port ○)
```
- **외곽 열지도 글로우(Heat Glow)**:
  - 가동률 `< 70%`: 은은한 기본 테두리
  - `70% ~ 89%`: Amber 외곽 글로우
  - `≥ 90%` 또는 에러율 `> 10%`: Rose 맥동(Pulse) 글로우
  - `Killed`: 대각선 해치 패턴 + `OFFLINE` 붉은 리본
  - 서킷 브레이커 `OPEN`: 상단 플로팅 배지 `CB: OPEN`

### 3.2 패킷 파티클 시각 문법 (`PacketRenderer.ts`)
- 엣지 베지어 곡선을 따라 부드러운 꼬리(trail)가 있는 발광 입자가 이동합니다.
- **색상 규칙**:
  - 일반 요청: Emerald/Cyan (`#34D399`)
  - AI/LLM 토큰 요청: Violet (`#A78BFA`)
  - 캐시 히트 단축 펄스: 노드 주변 Sky 파동 링 (`#38BDF8`)
  - 429 Rate Limit: Amber 점멸 입자 (`#FBBF24`)
  - 503/504 실패·드롭: Rose 폭발/소멸 입자 (`#FB7185`)

---

## 4. A/B 분할 비교 레이스 모드 UI (`FR-501`~`FR-503`)

```text
+---------------------------------------------------------------------------------------------------+
| [A/B RACE SCOREBOARD — Seed: 42 | T=00:25.0]                                                      |
|  P99 Latency: 1,420ms -> 290ms (-79.6% ▼) | Error: 18.4% -> 0.2% (-18.2pp ▼) | Cost: -34% ($-410) |
+-------------------------------------------------+-------------------------------------------------+
| VARIANT A (Baseline)              [Edit][Clone] | VARIANT B (Candidate)             [Edit][Apply] |
|                                                 |                                                 |
|      [Synced Canvas A — Same Traffic/Chaos]     |      [Synced Canvas B — Same Traffic/Chaos]     |
|                                                 |                                                 |
+-------------------------------------------------+-------------------------------------------------+
| Overlay Comparison Chart: Solid Line (Variant A) vs Dashed Line (Variant B)                       |
+---------------------------------------------------------------------------------------------------+
```
- 사용자는 Variant B만 수정해 캐시·큐·서킷브레이커·Semantic Cache를 붙인 뒤, **원클릭 `▶ Race`**로 양쪽 결과를 동시에 비교하고 승자(`Apply B to Main`)를 메인 보드로 채택할 수 있습니다.

---

## 5. 인터랙션 및 키보드 단축키

| 단축키 / 제스처 | 동작 |
| :--- | :--- |
| `Wheel` | 커서 기준 줌 인/아웃 (25%~250%) |
| `Space + Drag` / `Middle Drag` | 캔버스 팬(이동) |
| `Click` / `Drag Box` / `Shift+Click` | 단일 선택 / 영역 다중 선택 / 선택 토글 |
| `Port Drag → Target Port` | 새 엣지 연결 |
| `Ctrl+Z` / `Ctrl+Y` (`Ctrl+Shift+Z`) | Undo / Redo |
| `Ctrl+C` / `Ctrl+V` / `Ctrl+D` | 선택 노드 복사 / 붙여넣기 / 복제 |
| `Delete` / `Backspace` | 선택 노드·엣지 삭제 |
| `Space` (캔버스 포커스 시) | 시뮬레이션 Play / Pause 토글 |
| `R` | 시뮬레이션 Reset |
| `F` | Fit to View (전체 그래프 화면 맞춤) |
| `G` | 격자 스냅(Grid Snap) 토글 |

---

## 6. 내장 실전 프리셋 6종 (`src/presets/`)

1. **기본 3-Tier 웹 서비스 (`basic-3tier`)**: Traffic → LB → API Server(x2) → Redis + RDBMS. 처음 열어 바로 실행하기 좋은 기준 템플릿.
2. **고트래픽 티켓팅 대기열 (`ticketing-queue`)**: Traffic(Spike) → API Gateway → Message Queue → Worker(x3) → RDBMS. 큐가 스파이크를 흡수하는 과정을 시각화.
3. **URL 단축기 + 다계층 캐시 (`url-shortener`)**: Traffic → CDN → LB → API → Redis → NoSQL. Cache Flush 카오스를 누르면 DB 부하가 급증하는 Cache Stampede 체감.
4. **장애 전파 카오스 실험실 (`chaos-cascade`)**: API Gateway → API Server(타임아웃 미설정, 재시도 3회) → External API. 의도적으로 린터 경고(`AP-002`, `AP-003`, `AP-004`)를 포함해 사용자가 직접 고치며 차이를 확인.
5. **프로덕션 RAG & AI 에이전트 (`ai-rag-agent`)**: Traffic → API Gateway → Agent Orchestrator(x3 steps) → Vector DB + Semantic Cache + LLM Gateway. TTFT 지연, 429 한도, 토큰 월 비용을 한눈에 관찰.
6. **LLM Semantic Cache A/B 레이스 프리셋 (`ab-llm-cache`)**: A안(직접 LLM 호출) vs B안(Semantic Cache + Rate Limit 보호)을 A/B 레이스 모드에서 바로 실행해 비용·지연 절감을 3초 만에 증명하는 시그니처 데모!
