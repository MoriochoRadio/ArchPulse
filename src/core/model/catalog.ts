import type {
  ArchEdge,
  ArchNode,
  CircuitBreakerConfig,
  NodeCatalogEntry,
  NodeCategory,
  NodeConfig,
  NodeKind,
  Point,
} from './types';

export const CATEGORY_COLORS: Record<NodeCategory, string> = {
  ingress: '#06b6d4',
  compute: '#3b82f6',
  data: '#14b8a6',
  ai: '#8b5cf6',
  external: '#f59e0b',
};

export const CATEGORY_ORDER: readonly NodeCategory[] = [
  'ingress',
  'compute',
  'data',
  'ai',
  'external',
] as const;

const defaultCircuitBreaker = (enabled = false): CircuitBreakerConfig => ({
  enabled,
  errorRateThreshold: 0.5,
  minRpsToTrip: 5,
  openDurationMs: 5000,
  halfOpenProbeRatio: 0.1,
});

export const NODE_CATALOG: readonly NodeCatalogEntry[] = [
  // Ingress & Traffic (4)
  {
    kind: 'traffic-source',
    category: 'ingress',
    shortTag: 'SRC',
    defaultLabel: { ko: '트래픽 소스', en: 'Traffic Source' },
    description: {
      ko: '일정/상승/스파이크/주기 트래픽을 발생시키는 진입점',
      en: 'Generates constant, ramp, spike, or diurnal traffic load',
    },
    accentColor: CATEGORY_COLORS.ingress,
    defaultConfig: {
      instances: 1,
      capacityPerInstanceRps: 100000,
      baseLatencyMs: 0,
      maxQueueSize: 0,
      timeoutMs: 0,
      baseErrorRate: 0,
      monthlyCostPerInstanceUsd: 0,
      trafficRps: 120,
      trafficPattern: 'constant',
    },
  },
  {
    kind: 'cdn',
    category: 'ingress',
    shortTag: 'CDN',
    defaultLabel: { ko: 'CDN 엣지', en: 'CDN Edge' },
    description: {
      ko: '정적/캐시 가능 응답을 엣지에서 즉시 반환해 오리진 부하 절감',
      en: 'Edge caching layer that short-circuits cacheable traffic',
    },
    accentColor: CATEGORY_COLORS.ingress,
    defaultConfig: {
      instances: 1,
      capacityPerInstanceRps: 10000,
      baseLatencyMs: 12,
      maxQueueSize: 5000,
      timeoutMs: 3000,
      baseErrorRate: 0.0005,
      monthlyCostPerInstanceUsd: 45,
      cacheHitRate: 0.75,
      cacheWarmupSec: 12,
    },
  },
  {
    kind: 'api-gateway',
    category: 'ingress',
    shortTag: 'GW',
    defaultLabel: { ko: 'API 게이트웨이', en: 'API Gateway' },
    description: {
      ko: '인증·라우팅·타임아웃·서킷브레이커를 담당하는 API 진입 게이트웨이',
      en: 'API entry gateway handling auth, rate protection, and routing',
    },
    accentColor: CATEGORY_COLORS.ingress,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 1500,
      baseLatencyMs: 8,
      maxQueueSize: 800,
      timeoutMs: 3000,
      baseErrorRate: 0.001,
      monthlyCostPerInstanceUsd: 60,
      maxRetries: 1,
      circuitBreaker: defaultCircuitBreaker(false),
    },
  },
  {
    kind: 'load-balancer',
    category: 'ingress',
    shortTag: 'LB',
    defaultLabel: { ko: '로드 밸런서', en: 'Load Balancer' },
    description: {
      ko: '가중치 기반으로 다수 백엔드 노드에 트래픽 분산',
      en: 'Distributes inbound traffic across downstream instances by weight',
    },
    accentColor: CATEGORY_COLORS.ingress,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 4000,
      baseLatencyMs: 3,
      maxQueueSize: 2000,
      timeoutMs: 5000,
      baseErrorRate: 0.0002,
      monthlyCostPerInstanceUsd: 35,
    },
  },

  // Compute (3)
  {
    kind: 'api-server',
    category: 'compute',
    shortTag: 'API',
    defaultLabel: { ko: 'API 서버', en: 'API Server' },
    description: {
      ko: '비즈니스 로직을 처리하는 범용 동기 애플리케이션 서버',
      en: 'Synchronous application service handling core business logic',
    },
    accentColor: CATEGORY_COLORS.compute,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 250,
      baseLatencyMs: 25,
      maxQueueSize: 200,
      timeoutMs: 2000,
      baseErrorRate: 0.002,
      monthlyCostPerInstanceUsd: 85,
      maxRetries: 1,
      circuitBreaker: defaultCircuitBreaker(false),
    },
  },
  {
    kind: 'worker-service',
    category: 'compute',
    shortTag: 'WRK',
    defaultLabel: { ko: '워커 서비스', en: 'Worker Service' },
    description: {
      ko: '메시지 큐 이벤트를 비동기로 소비하는 백그라운드 처리기',
      en: 'Asynchronous background worker consuming queued jobs',
    },
    accentColor: CATEGORY_COLORS.compute,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 180,
      baseLatencyMs: 60,
      maxQueueSize: 500,
      timeoutMs: 5000,
      baseErrorRate: 0.003,
      monthlyCostPerInstanceUsd: 70,
      maxRetries: 2,
    },
  },
  {
    kind: 'serverless-fn',
    category: 'compute',
    shortTag: 'FN',
    defaultLabel: { ko: '서버리스 함수', en: 'Serverless Fn' },
    description: {
      ko: '탄력적 동시성을 제공하지만 콜드 스타트 지터가 발생하는 함수 런타임',
      en: 'Elastic event-driven function runtime with cold-start jitter',
    },
    accentColor: CATEGORY_COLORS.compute,
    defaultConfig: {
      instances: 3,
      capacityPerInstanceRps: 400,
      baseLatencyMs: 45,
      maxQueueSize: 300,
      timeoutMs: 3000,
      baseErrorRate: 0.002,
      monthlyCostPerInstanceUsd: 25,
    },
  },

  // Data & Messaging (5)
  {
    kind: 'cache-redis',
    category: 'data',
    shortTag: 'CACHE',
    defaultLabel: { ko: 'Redis 캐시', en: 'Redis Cache' },
    description: {
      ko: '초저지연 인메모리 캐시; 히트 시 다운스트림 DB 호출 생략',
      en: 'In-memory cache that short-circuits downstream DB reads on hit',
    },
    accentColor: CATEGORY_COLORS.data,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 3000,
      baseLatencyMs: 2,
      maxQueueSize: 1000,
      timeoutMs: 500,
      baseErrorRate: 0.0005,
      monthlyCostPerInstanceUsd: 95,
      cacheHitRate: 0.8,
      cacheWarmupSec: 15,
    },
  },
  {
    kind: 'message-queue',
    category: 'data',
    shortTag: 'MQ',
    defaultLabel: { ko: '메시지 큐', en: 'Message Queue' },
    description: {
      ko: '대용량 버퍼로 스파이크를 흡수하고 다운스트림을 비동기 분리',
      en: 'High-capacity queue buffering bursts and decoupling consumers',
    },
    accentColor: CATEGORY_COLORS.data,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 2500,
      baseLatencyMs: 5,
      maxQueueSize: 10000,
      timeoutMs: 1000,
      baseErrorRate: 0.0002,
      monthlyCostPerInstanceUsd: 80,
    },
  },
  {
    kind: 'rdbms',
    category: 'data',
    shortTag: 'SQL',
    defaultLabel: { ko: '관계형 DB (RDBMS)', en: 'RDBMS' },
    description: {
      ko: 'ACID 트랜잭션 핵심 데이터베이스; 커넥션 풀 포화 시 주요 병목 지점',
      en: 'Transactional relational database prone to connection pool saturation',
    },
    accentColor: CATEGORY_COLORS.data,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 120,
      baseLatencyMs: 35,
      maxQueueSize: 150,
      timeoutMs: 2500,
      baseErrorRate: 0.001,
      monthlyCostPerInstanceUsd: 220,
    },
  },
  {
    kind: 'nosql-db',
    category: 'data',
    shortTag: 'NoSQL',
    defaultLabel: { ko: 'NoSQL 스토어', en: 'NoSQL Store' },
    description: {
      ko: '수평 확장에 유리한 고처리량 키-값/문서 데이터베이스',
      en: 'Horizontally scalable high-throughput key-value / document store',
    },
    accentColor: CATEGORY_COLORS.data,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 600,
      baseLatencyMs: 12,
      maxQueueSize: 500,
      timeoutMs: 1500,
      baseErrorRate: 0.001,
      monthlyCostPerInstanceUsd: 160,
    },
  },
  {
    kind: 'object-storage',
    category: 'data',
    shortTag: 'OBJ',
    defaultLabel: { ko: '오브젝트 스토리지', en: 'Object Storage' },
    description: {
      ko: '대용량 파일·미디어·스냅샷용 내구성 높은 정적 스토리지',
      en: 'Durable blob storage for static assets, media, and artifacts',
    },
    accentColor: CATEGORY_COLORS.data,
    defaultConfig: {
      instances: 1,
      capacityPerInstanceRps: 2000,
      baseLatencyMs: 30,
      maxQueueSize: 2000,
      timeoutMs: 4000,
      baseErrorRate: 0.0001,
      monthlyCostPerInstanceUsd: 30,
    },
  },

  // AI / LLM Infrastructure (4)
  {
    kind: 'llm-gateway',
    category: 'ai',
    shortTag: 'LLM',
    defaultLabel: { ko: 'LLM 게이트웨이', en: 'LLM Gateway' },
    description: {
      ko: 'TTFT·TPOT 스트리밍 지연, RPM/TPM 429 한도, 토큰 비용을 모델링하는 LLM 엔드포인트',
      en: 'LLM inference endpoint modeling TTFT/TPOT, RPM/TPM 429 limits, and token costs',
    },
    accentColor: CATEGORY_COLORS.ai,
    defaultConfig: {
      instances: 1,
      capacityPerInstanceRps: 40,
      baseLatencyMs: 320,
      maxQueueSize: 100,
      timeoutMs: 15000,
      baseErrorRate: 0.005,
      monthlyCostPerInstanceUsd: 40,
      llm: {
        ttftMs: 320,
        tpotMs: 12,
        avgInputTokens: 1200,
        avgOutputTokens: 350,
        rpmLimit: 1800,
        tpmLimit: 2500000,
        inputCostPer1M: 1.25,
        outputCostPer1M: 5.0,
      },
    },
  },
  {
    kind: 'semantic-cache',
    category: 'ai',
    shortTag: 'SCACHE',
    defaultLabel: { ko: '시맨틱 캐시', en: 'Semantic Cache' },
    description: {
      ko: '유사 질의를 임베딩 비교로 적중 반환해 LLM 지연과 토큰 비용을 대폭 절감',
      en: 'Embedding-similarity cache short-circuiting repeated LLM queries and token spend',
    },
    accentColor: CATEGORY_COLORS.ai,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 900,
      baseLatencyMs: 18,
      maxQueueSize: 600,
      timeoutMs: 15000,
      baseErrorRate: 0.001,
      monthlyCostPerInstanceUsd: 110,
      cacheHitRate: 0.35,
      cacheWarmupSec: 20,
    },
  },
  {
    kind: 'vector-db',
    category: 'ai',
    shortTag: 'VEC',
    defaultLabel: { ko: '벡터 DB', en: 'Vector DB' },
    description: {
      ko: 'RAG 검색용 고차원 임베딩 Top-K 유사도 검색 인덱스',
      en: 'High-dimensional vector index for Top-K RAG retrieval',
    },
    accentColor: CATEGORY_COLORS.ai,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 350,
      baseLatencyMs: 22,
      maxQueueSize: 300,
      timeoutMs: 1200,
      baseErrorRate: 0.001,
      monthlyCostPerInstanceUsd: 140,
    },
  },
  {
    kind: 'agent-orchestrator',
    category: 'ai',
    shortTag: 'AGENT',
    defaultLabel: { ko: '에이전트 오케스트레이터', en: 'Agent Orchestrator' },
    description: {
      ko: '1회 사용자 요청당 멀티스텝 도구·LLM 호출을 배수로 증폭시키는 에이전트 루프',
      en: 'Multi-step agent loop amplifying each user request into multiple tool/LLM calls',
    },
    accentColor: CATEGORY_COLORS.ai,
    defaultConfig: {
      instances: 2,
      capacityPerInstanceRps: 120,
      baseLatencyMs: 20,
      maxQueueSize: 150,
      timeoutMs: 20000,
      baseErrorRate: 0.004,
      monthlyCostPerInstanceUsd: 90,
      maxRetries: 1,
      agentStepMultiplier: 3,
      circuitBreaker: defaultCircuitBreaker(false),
    },
  },

  // External (1)
  {
    kind: 'external-api',
    category: 'external',
    shortTag: 'EXT',
    defaultLabel: { ko: '외부 API', en: 'External API' },
    description: {
      ko: '결제·인증 등 외부 써드파티 API; 지연 스파이크·타임아웃 장애 전파 실험용',
      en: 'Third-party dependency ideal for testing timeouts and cascading failures',
    },
    accentColor: CATEGORY_COLORS.external,
    defaultConfig: {
      instances: 1,
      capacityPerInstanceRps: 80,
      baseLatencyMs: 180,
      maxQueueSize: 80,
      timeoutMs: 0,
      baseErrorRate: 0.01,
      monthlyCostPerInstanceUsd: 0,
    },
  },
];

export const NODE_CATALOG_MAP: ReadonlyMap<NodeKind, NodeCatalogEntry> = new Map(
  NODE_CATALOG.map((entry) => [entry.kind, entry]),
);

export const VALID_NODE_KINDS: ReadonlySet<string> = new Set(
  NODE_CATALOG.map((entry) => entry.kind),
);

export function getCatalogEntry(kind: NodeKind): NodeCatalogEntry {
  const entry = NODE_CATALOG_MAP.get(kind);
  if (!entry) {
    throw new Error(`Unknown node kind: ${String(kind)}`);
  }
  return entry;
}

export function cloneNodeConfig(config: NodeConfig): NodeConfig {
  return {
    ...config,
    circuitBreaker: config.circuitBreaker ? { ...config.circuitBreaker } : undefined,
    llm: config.llm ? { ...config.llm } : undefined,
  };
}

let idCounter = 1;

export function generateId(prefix: string): string {
  const randomPart = Math.floor((idCounter++ * 2654435761) % 1000000)
    .toString(36)
    .padStart(4, '0');
  return `${prefix}-${Date.now().toString(36)}-${randomPart}`;
}

export function createNodeFromCatalog(
  kind: NodeKind,
  position: Point,
  options?: { id?: string; label?: string; locale?: 'ko' | 'en'; configOverrides?: Partial<NodeConfig> },
): ArchNode {
  const entry = getCatalogEntry(kind);
  const locale = options?.locale ?? 'en';
  const baseConfig = cloneNodeConfig(entry.defaultConfig);
  const config: NodeConfig = {
    ...baseConfig,
    ...options?.configOverrides,
    circuitBreaker:
      options?.configOverrides?.circuitBreaker !== undefined
        ? { ...options.configOverrides.circuitBreaker }
        : baseConfig.circuitBreaker,
    llm:
      options?.configOverrides?.llm !== undefined
        ? { ...options.configOverrides.llm }
        : baseConfig.llm,
  };

  return {
    id: options?.id ?? generateId('node'),
    kind,
    label: options?.label ?? entry.defaultLabel[locale],
    position: { x: position.x, y: position.y },
    config,
  };
}

export function createEdge(
  sourceId: string,
  targetId: string,
  options?: Partial<Omit<ArchEdge, 'sourceId' | 'targetId'>>,
): ArchEdge {
  return {
    id: options?.id ?? generateId('edge'),
    sourceId,
    targetId,
    label: options?.label,
    weight: options?.weight ?? 1,
    networkLatencyMs: options?.networkLatencyMs ?? 2,
    mode: options?.mode ?? 'sync',
    retryOnError: options?.retryOnError ?? false,
  };
}
