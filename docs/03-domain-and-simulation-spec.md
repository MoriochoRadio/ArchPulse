# 03. 도메인 데이터 모델 & 이산 사건 시뮬레이션 수학 명세서

- **문서 버전**: `v1.0.0-draft`
- **스키마 버전**: `schemaVersion: "1.0.0"`
- **관련 ADR**: [ADR-002](adr/ADR-002-deterministic-simulation-engine.md), [ADR-003](adr/ADR-003-local-first-zero-api-architecture.md)

---

## 1. 핵심 도메인 데이터 스키마 (`.archpulse.json`)

모든 아키텍처 문서는 아래 불변 데이터 구조를 따르며, 런타임 입력 시 엄격한 스키마 검증을 거칩니다(`NFR-005`).

```ts
export type NodeCategory = 'ingress' | 'compute' | 'data' | 'ai' | 'external';

export type NodeKind =
  // Ingress & Traffic (4)
  | 'traffic-source'
  | 'cdn'
  | 'api-gateway'
  | 'load-balancer'
  // Compute (3)
  | 'api-server'
  | 'worker-service'
  | 'serverless-fn'
  // Data & Messaging (5)
  | 'cache-redis'
  | 'message-queue'
  | 'rdbms'
  | 'nosql-db'
  | 'object-storage'
  // AI / LLM Infrastructure (4)
  | 'llm-gateway'
  | 'semantic-cache'
  | 'vector-db'
  | 'agent-orchestrator'
  // External (1)
  | 'external-api';

export type TrafficPattern = 'constant' | 'ramp' | 'spike' | 'wave';

export interface CircuitBreakerConfig {
  enabled: boolean;
  errorRateThreshold: number;   // 0.05 ~ 0.95 (기본 0.50 = 50%)
  minRpsToTrip: number;         // 최소 트래픽 임계치 (기본 5 RPS)
  openDurationMs: number;       // OPEN 유지 시간 (기본 5000ms)
  halfOpenProbeRatio: number;   // HALF_OPEN 시험 통과 비율 (기본 0.1)
}

export interface LlmConfig {
  ttftMs: number;               // Time To First Token (ms)
  tpotMs: number;               // Time Per Output Token (ms)
  avgInputTokens: number;       // 요청당 평균 입력 토큰
  avgOutputTokens: number;      // 요청당 평균 출력 토큰
  rpmLimit: number;             // 분당 요청 한도 (Requests/min)
  tpmLimit: number;             // 분당 토큰 한도 (Tokens/min)
  inputCostPer1M: number;       // USD per 1M input tokens
  outputCostPer1M: number;      // USD per 1M output tokens
}

export interface NodeConfig {
  instances: number;            // 1 ~ 64
  capacityPerInstanceRps: number;
  baseLatencyMs: number;
  maxQueueSize: number;         // 0이면 무큐(즉시 드롭)
  timeoutMs: number;            // 0이면 타임아웃 미설정(위험 경고 대상)
  baseErrorRate: number;        // 0 ~ 1 (고유 기저 실패율)
  monthlyCostPerInstanceUsd: number;
  // Optional specialized fields
  trafficRps?: number;          // traffic-source 전용
  trafficPattern?: TrafficPattern;
  cacheHitRate?: number;        // cdn, cache-redis, semantic-cache (0 ~ 0.99)
  cacheWarmupSec?: number;      // Flush 후 회복 시간 상수 tau
  maxRetries?: number;          // api-gateway, api-server, agent-orchestrator (0 ~ 5)
  agentStepMultiplier?: number; // agent-orchestrator 평균 멀티스텝 호출 배수 (1 ~ 10)
  circuitBreaker?: CircuitBreakerConfig;
  llm?: LlmConfig;
}

export interface ArchNode {
  id: string;
  kind: NodeKind;
  label: string;
  position: { x: number; y: number };
  config: NodeConfig;
  notes?: string;
}

export interface ArchEdge {
  id: string;
  sourceId: string;
  targetId: string;
  label?: string;
  weight: number;               // 동일 소스 내 분기 가중치 (양수, 합계 정규화)
  networkLatencyMs: number;     // 엣지 네트워크 왕복 지연 (기본 2ms)
  mode: 'sync' | 'async';       // async(예: Queue 소비자)는 업스트림 지연 차단 안 함
  retryOnError?: boolean;       // 엣지 재시도 허용 여부
}

export interface ArchGraph {
  nodes: ArchNode[];
  edges: ArchEdge[];
}

export interface ArchDocument {
  schemaVersion: '1.0.0';
  id: string;
  name: string;
  description?: string;
  seed: number;
  createdAt: string;
  updatedAt: string;
  graph: ArchGraph;
}
```

---

## 2. 노드 카탈로그 기본 명세 (총 17종 = 클래식 12종 + AI 4종 + 외부 1종)

| Category | NodeKind | 기본 용량 (RPS/inst) | 기본 지연 (ms) | 기본 큐 | 월 단가 ($/inst) | 핵심 고유 동작 |
| :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| **Ingress** | `traffic-source` | ∞ (기본 120 RPS 생성) | 0 | 0 | 0 | Constant/Ramp/Spike/Wave 트래픽 발생원 |
| **Ingress** | `cdn` | 10,000 | 12 | 5,000 | 45 | 엣지 캐시 히트(기본 75%) 시 즉시 200 응답 단축 |
| **Ingress** | `api-gateway` | 1,500 | 8 | 800 | 60 | 글로벌 레이트 제한, 타임아웃/재시도/서킷브레이커 지원 |
| **Ingress** | `load-balancer` | 4,000 | 3 | 2,000 | 35 | 가중치 기반 라운드로빈/분산 라우팅 |
| **Compute** | `api-server` | 250 | 25 | 200 | 85 | 범용 동기 API 서버, 재시도·서킷브레이커 지원 |
| **Compute** | `worker-service` | 180 | 60 | 500 | 70 | 비동기 큐 소비 워커 (백그라운드 처리) |
| **Compute** | `serverless-fn` | 400 | 45 | 300 | 25 | 탄력적 확장(+콜드 스타트 지터 반영) |
| **Data** | `cache-redis` | 3,000 | 2 | 1,000 | 95 | 캐시 히트(기본 80%) 시 다운스트림 DB 호출 생략 |
| **Data** | `message-queue` | 2,500 | 5 | 10,000 | 80 | 대용량 버퍼 흡수 + 다운스트림 비동기 디커플링 |
| **Data** | `rdbms` | 120 | 35 | 150 | 220 | 쓰기/복잡 쿼리 병목 핵심, 커넥션 풀 포화 모델 |
| **Data** | `nosql-db` | 600 | 12 | 500 | 160 | 고처리량 키-값/문서 스토어 |
| **Data** | `object-storage` | 2,000 | 30 | 2,000 | 30 | 정적 파일·미디어 저장소 |
| **AI / LLM** | `llm-gateway` | 40 | TTFT 320 + TPOT*Out | 100 | 40 + 토큰비 | RPM/TPM 토큰 버킷(429 발생), 스트리밍 지연, 토큰 단가 |
| **AI / LLM** | `semantic-cache` | 900 | 18 | 600 | 110 | 유사 질의 적중(기본 35%) 시 LLM 호출·토큰 비용 절감 |
| **AI / LLM** | `vector-db` | 350 | 22 | 300 | 140 | 임베딩 Top-K 검색 지연 및 동시 쿼리 부하 모델 |
| **AI / LLM** | `agent-orchestrator` | 120 | 20 | 150 | 90 | 1회 사용자 요청당 다운스트림 호출을 `agentStepMultiplier`(기본 3x) 증폭 |
| **External** | `external-api` | 80 | 180 | 80 | 0 | 외부 결제/인증 API, 높은 지연·간헐적 장애·타임아웃 테스트용 |

---

## 3. 결정론적 시뮬레이션 수학 모델 (`dt = 50ms`)

### 3.1 결정론적 난수 (Mulberry32 PRNG)
JS 내장 `Math.random()`은 절대 사용하지 않으며, 엔진 인스턴스마다 시드(`seed`)로 초기화된 `Mulberry32` 스트림만 사용합니다.
- 고정 틱 크기: $\Delta t = 0.05\text{ s}$ (`50ms`), 초당 20틱.
- 틱 $k$의 시뮬레이션 시각: $t_k = k \cdot \Delta t$.

### 3.2 트래픽 생성 모델 (`traffic-source`)
기본 생성량 $R_{\text{base}}$와 글로벌 배율 $M_{\text{global}}$(기본 1.0, 카오스 스파이크 시 5.0)에 대해:
- **Constant**: $R(t) = R_{\text{base}} \cdot M_{\text{global}} \cdot (1 + \epsilon)$, $\epsilon \sim U(-0.04, 0.04)$
- **Ramp**: $R(t) = R_{\text{base}} \cdot M_{\text{global}} \cdot \min\left(3.0,\; 0.3 + \frac{t}{20}\right)$
- **Spike**: 매 15초 주기 중 3초간 4.5배 버스트, 평소 1.0배
- **Wave (Diurnal)**: $R(t) = R_{\text{base}} \cdot M_{\text{global}} \cdot \left(1.0 + 0.65 \cdot \sin\left(\frac{2\pi t}{24}\right)\right)$

### 3.3 노드 처리량·큐잉·지연시간·백프레셔 모델
각 노드 $v$의 현재 틱에서:
1. **유효 처리 용량**:
   - 카오스 장애(`isKilled === true`)이면 $C_{\text{eff}}(v) = 0$.
   - 정상 상태이면 $C_{\text{eff}}(v) = \text{instances} \times \text{capacityPerInstanceRps}$.
2. **큐 유입 및 오버플로 (HTTP 503)**:
   - 틱 유입 요청 수: $A_v = \lambda_{\text{in}}(v) \cdot \Delta t$
   - 틱 최대 처리 가능 수: $S_{\max}(v) = C_{\text{eff}}(v) \cdot \Delta t$
   - 가용 버퍼 고려 후:
     $$\text{totalDemand} = Q_v(t - \Delta t) + A_v$$
     $$\text{processed} = \min(\text{totalDemand},\; S_{\max}(v))$$
     $$\text{remaining} = \text{totalDemand} - \text{processed}$$
     $$\text{dropped}_{503} = \max(0,\; \text{remaining} - Q_{\max}(v))$$
     $$Q_v(t) = \min(\text{remaining},\; Q_{\max}(v))$$
3. **가동률 및 비선형 지연시간**:
   - 가동률: $\rho_v = \begin{cases} 1 & C_{\text{eff}}(v) = 0 \land \text{totalDemand} > 0 \\ \min\left(1.5,\; \frac{\text{totalDemand}}{\max(10^{-6},\; S_{\max}(v))}\right) & \text{otherwise} \end{cases}$
   - 큐 대기 지연: $L_{\text{queue}}(v) = \frac{Q_v(t)}{\max(1,\; C_{\text{eff}}(v))} \times 1000\text{ ms}$
   - 부하 포화 비선형 페널티(M/M/1 근사, 상한 클램프):
     $$L_{\text{load}}(v) = L_{\text{base}}(v) \cdot \left(1 + 2.5 \cdot \max(0,\; \rho_v - 0.65)^2 \cdot 10\right)$$
   - 노드 총 지연시간:
     $$L_{\text{node}}(v) = L_{\text{load}}(v) + L_{\text{queue}}(v) + L_{\text{chaosInjected}}(v)$$
4. **타임아웃 (HTTP 504) & 재시도 폭주 (Retry Storm)**:
   - 누적 동기 경로 지연시간 $L_{\text{path}} > \text{timeoutMs}$ (`timeoutMs > 0`)이면 요청의 초과분이 `504 Timeout`으로 실패 처리됩니다.
   - `maxRetries > 0`인 업스트림 노드는 실패(503/504/429) 비율 중 `retryFraction`을 다음 틱에 재주입합니다(단, 안전 상한 `3x` 클램프). 이로 인해 **타임아웃·서킷브레이커 없는 구조에서 재시도 폭주로 큐가 순식간에 포화되는 현상**을 사실적으로 재현합니다.

### 3.4 서킷 브레이커 상태 머신
```mermaid
stateDiagram-v2
    [*] --> CLOSED
    CLOSED --> OPEN: errorRate >= threshold AND rps >= minRpsToTrip
    OPEN --> HALF_OPEN: elapsed >= openDurationMs
    HALF_OPEN --> CLOSED: probeErrorRate < threshold * 0.5
    HALF_OPEN --> OPEN: probeErrorRate >= threshold * 0.5
```
- `OPEN` 상태에서는 다운스트림 호출을 즉시 차단(Fast-Fail, 지연 1ms)하여 다운스트림 큐 회복 시간을 벌어 주고, 업스트림 스레드 고갈을 막습니다.

### 3.5 캐시 & AI/LLM 특화 모델
1. **Cache / Semantic Cache 단축 및 Flush 회복**:
   - Cache Flush 카오스 발동 후 경과 시간 $t_{\text{sinceFlush}}$에 대해 유효 적중률:
     $$h_{\text{eff}}(t) = h_{\text{target}} \cdot \left(1 - e^{-t_{\text{sinceFlush}} / \tau_{\text{warmup}}}\right)$$
   - 적중 요청($h_{\text{eff}} \cdot \text{processed}$)은 다운스트림(DB 또는 LLM Gateway)으로 전달되지 않고 즉시 성공 응답합니다.
2. **LLM Gateway 토큰 버킷(RPM/TPM) & 스트리밍 지연**:
   - 틱당 요청 수 $N_{\text{req}}$와 토큰 수 $N_{\text{tok}} = N_{\text{req}} \cdot (\text{avgInputTokens} + \text{avgOutputTokens})$에 대해 각각 분당 한도(`rpmLimit`, `tpmLimit`) 기반 토큰 버킷을 차감합니다.
   - 버킷 부족분은 **HTTP 429 (Rate Limited)** 로 반환됩니다.
   - 정상 처리 시 기본 지연시간: $L_{\text{llm}} = \text{TTFT} + \text{avgOutputTokens} \times \text{TPOT}$.
3. **Agent Orchestrator 호출 증폭**:
   - 다운스트림 전달 유량을 `agentStepMultiplier`배 증폭시키고, 각 스텝 지연을 직렬 합산 반영합니다.

### 3.6 결정론적 슬라이딩 윈도우 백분위수 (P50 / P95 / P99)
- 매 틱마다 완료된 요청 배치를 **로그 스케일 지연시간 히스토그램(48개 버킷: 1ms ~ 30,000ms)**에 기록하고, 최근 60틱(3초 윈도우) 링 버퍼를 합산해 P50/P95/P99를 O(48) = O(1) 상수 시간에 결정론적으로 계산합니다.

### 3.7 월간 비용 추정 수식 (`src/core/cost/`)
$$\text{MonthlyInfraCost} = \sum_{v \in V} \left(\text{instances}_v \times \text{monthlyCostPerInstanceUsd}_v\right)$$
$$\text{MonthlyLlmTokenCost} = \sum_{v \in V_{\text{llm}}} \left(\text{effectiveRps}_v \times 2{,}592{,}000 \times \frac{\text{inTok}_v \cdot P_{\text{in},v} + \text{outTok}_v \cdot P_{\text{out},v}}{1{,}000{,}000}\right)$$
(1개월 = 30일 = 2,592,000초 기준; 캐시 적중으로 차단된 트래픽은 자동으로 LLM 토큰 비용에서 절감 반영됨)

---

## 4. 로컬 규칙 기반 아키텍처 린터 12대 규칙 (`src/core/linter/`)

API 호출 없이 정적 토폴로지 + 최근 시뮬레이션 텔레메트리를 검사해 즉시 개선안을 제시합니다.

| 규칙 ID | 심각도 | 유형 | 탐지 조건 | 권장 개선안 |
| :---: | :---: | :---: | :--- | :--- |
| `AP-001` | Warning | 정적 | 프로덕션 핵심 노드(`api-server`, `rdbms`, `load-balancer`)의 `instances === 1` | 단일 장애점(SPOF): 인스턴스를 2대 이상으로 이중화 |
| `AP-002` | Error | 정적 | `external-api` 또는 `llm-gateway` 호출 경로의 업스트림 노드에 `timeoutMs === 0` | 타임아웃 미설정 시 지연 장애가 연쇄 스레드 고갈 유발 |
| `AP-003` | Warning | 정적 | `external-api` / `llm-gateway` 연결 업스트림에 서킷 브레이커 미활성화 | 서킷 브레이커를 활성화해 연쇄 장애 차단 |
| `AP-004` | Error | 정적 | `maxRetries >= 3`이면서 서킷 브레이커 미설정 또는 타임아웃 미설정 | 재시도 폭주(Retry Storm) 위험: 재시도 횟수 축소 또는 서킷 브레이커 추가 |
| `AP-005` | Error | 정적 | 그래프 내 순환 참조(Cycle) 존재 | 무한 트래픽 증폭 위험: 단방향 DAG 또는 비동기 큐로 분리 |
| `AP-006` | Info | 정적 | `api-server`가 `rdbms`를 직접 호출하며 중간에 `cache-redis` 없음 | 읽기 부하 절감을 위해 Redis 캐시 계층 도입 검토 |
| `AP-007` | Warning | 정적 | `llm-gateway`가 있으나 업스트림에 `semantic-cache` 없음 | 반복 질의의 토큰 비용과 TTFT 절감을 위해 Semantic Cache 배치 권장 |
| `AP-008` | Warning | 정적 | `agent-orchestrator`가 `llm-gateway`를 `multiplier >= 3`으로 호출하며 `api-gateway`/레이트 리밋 보호 없음 | 에이전트 루프 폭주로 RPM/TPM 429 급증 위험 |
| `AP-009` | Info | 정적 | `traffic-source`로부터 도달 불가능한 고립(Orphan) 노드 존재 | 연결 누락 확인 또는 불필요 노드 정리 |
| `AP-010` | Error | 동적 | 시뮬레이션 중 특정 노드의 큐 점유율 ≥ 85% 또는 503 드롭 > 5% 지속 | 병목 노드 스케일아웃 또는 앞단에 `message-queue` 버퍼 도입 |
| `AP-011` | Error | 동적 | `llm-gateway`의 HTTP 429 Rate Limit 비율 > 5% | RPM/TPM 한도 상향, Semantic Cache 도입 또는 멀티 리전 분산 |
| `AP-012` | Warning | 동적 | `api-server`→`worker-service` 연결이 `mode: 'sync'`이며 워커 지연 > 100ms | 동기 블로킹 안티패턴: `message-queue`를 경유한 비동기(`async`)로 전환 |
