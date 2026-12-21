import { applyLayeredLayout } from '../io/layout';
import { createEdge, createNodeFromCatalog, generateId } from '../model/catalog';
import {
  ARCH_SCHEMA_VERSION,
  type ArchDocument,
  type ArchEdge,
  type ArchNode,
} from '../model/types';

export type ServiceArchetype = 'web-app' | 'ecommerce' | 'ai-assistant' | 'content-media';
export type TrafficScale = 'small' | 'medium' | 'large';

export interface WizardGoals {
  fastRead: boolean;
  asyncJobs: boolean;
  highAvailability: boolean;
  aiFeatures: boolean;
  aiCostSaving: boolean;
}

export interface WizardSpec {
  archetype: ServiceArchetype;
  scale: TrafficScale;
  goals: WizardGoals;
  customName?: string;
}

export interface WizardBlueprintSummary {
  doc: ArchDocument;
  nodeCount: number;
  edgeCount: number;
  estMonthlyInfraUsd: number;
  targetRps: number;
  flowLabels: string[];
}

export const ARCHETYPE_DEFAULTS: Record<ServiceArchetype, WizardGoals> = {
  'web-app': {
    fastRead: true,
    asyncJobs: false,
    highAvailability: true,
    aiFeatures: false,
    aiCostSaving: false,
  },
  ecommerce: {
    fastRead: true,
    asyncJobs: true,
    highAvailability: true,
    aiFeatures: false,
    aiCostSaving: false,
  },
  'ai-assistant': {
    fastRead: true,
    asyncJobs: false,
    highAvailability: true,
    aiFeatures: true,
    aiCostSaving: true,
  },
  'content-media': {
    fastRead: true,
    asyncJobs: true,
    highAvailability: true,
    aiFeatures: false,
    aiCostSaving: false,
  },
};

export function getDefaultGoalsForArchetype(archetype: ServiceArchetype): WizardGoals {
  return { ...ARCHETYPE_DEFAULTS[archetype] };
}

const SCALE_PROFILES: Record<
  TrafficScale,
  {
    rps: number;
    apiInstances: number;
    dbInstances: number;
    cacheInstances: number;
    workerInstances: number;
    llmRpm: number;
    llmTpm: number;
  }
> = {
  small: {
    rps: 40,
    apiInstances: 1,
    dbInstances: 1,
    cacheInstances: 1,
    workerInstances: 1,
    llmRpm: 1200,
    llmTpm: 1_800_000,
  },
  medium: {
    rps: 140,
    apiInstances: 2,
    dbInstances: 2,
    cacheInstances: 2,
    workerInstances: 2,
    llmRpm: 3000,
    llmTpm: 4_500_000,
  },
  large: {
    rps: 420,
    apiInstances: 4,
    dbInstances: 3,
    cacheInstances: 3,
    workerInstances: 3,
    llmRpm: 8000,
    llmTpm: 12_000_000,
  },
};

const ARCHETYPE_TITLES: Record<ServiceArchetype, { ko: string; en: string; descKo: string; descEn: string }> = {
  'web-app': {
    ko: '웹/모바일 백엔드 아키텍처',
    en: 'Web & Mobile Backend Architecture',
    descKo: '3단계 자동 조립으로 생성된 실전 웹/앱 서비스 구성',
    descEn: 'Auto-assembled web & mobile backend blueprint',
  },
  ecommerce: {
    ko: '이커머스 주문·결제 아키텍처',
    en: 'E-Commerce Order & Checkout Architecture',
    descKo: '상품 조회 캐싱과 안전한 비동기 결제/주문 파이프라인 구성',
    descEn: 'Auto-assembled catalog caching and resilient checkout pipeline',
  },
  'ai-assistant': {
    ko: 'AI 챗봇 · RAG 파이프라인',
    en: 'AI Assistant & RAG Pipeline',
    descKo: '벡터 검색과 LLM 추론, 시맨틱 캐시가 결합된 AI 아키텍처',
    descEn: 'Auto-assembled vector retrieval and LLM inference pipeline',
  },
  'content-media': {
    ko: '콘텐츠 · SNS 대용량 조회 아키텍처',
    en: 'High-Read Content & Social Architecture',
    descKo: 'CDN 엣지와 다계층 캐시로 읽기 트래픽을 흡수하는 구성',
    descEn: 'Auto-assembled edge CDN and multi-tier read-heavy architecture',
  },
};

/**
 * Pure deterministic 3-step Architecture Builder (zero external APIs).
 * Produces an immediately runnable, simulation-calibrated, auto-laid-out ArchDocument.
 */
export function buildDocumentFromWizard(
  spec: WizardSpec,
  locale: 'ko' | 'en' = 'ko',
): ArchDocument {
  const { archetype, scale, goals } = spec;
  const profile = SCALE_PROFILES[scale];
  const minHaInst = goals.highAvailability ? 2 : 1;
  const now = new Date().toISOString();

  const nodes: ArchNode[] = [];
  const edges: ArchEdge[] = [];

  const apiInst = Math.max(profile.apiInstances, minHaInst);
  const dbInst = Math.max(profile.dbInstances, minHaInst);
  const cacheInst = Math.max(profile.cacheInstances, minHaInst);
  const workerInst = Math.max(profile.workerInstances, minHaInst);

  const includeAi = archetype === 'ai-assistant' || goals.aiFeatures;
  const includeSemCache = includeAi && goals.aiCostSaving;
  const includeCdn = archetype === 'content-media' || goals.fastRead;
  const includeRedis = goals.fastRead || archetype === 'content-media';
  const includeAsync = goals.asyncJobs || archetype === 'ecommerce';

  // 1. Traffic Source
  const trafficLabel =
    archetype === 'ecommerce'
      ? locale === 'ko'
        ? '쇼핑몰 사용자'
        : 'Shopper Traffic'
      : archetype === 'ai-assistant'
        ? locale === 'ko'
          ? 'AI 챗봇 사용자'
          : 'AI Chat Users'
        : archetype === 'content-media'
          ? locale === 'ko'
            ? '피드/콘텐츠 조회'
            : 'Feed Viewers'
          : locale === 'ko'
            ? '웹/앱 사용자'
            : 'Web/App Users';

  const isAiPrimary = archetype === 'ai-assistant';
  const effectiveRps = isAiPrimary
    ? scale === 'small'
      ? 20
      : scale === 'medium'
        ? 60
        : 150
    : profile.rps;

  const traffic = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
    id: 'w-src',
    locale,
    label: trafficLabel,
    configOverrides: {
      trafficRps: effectiveRps,
      trafficPattern: archetype === 'ecommerce' ? 'wave' : 'constant',
    },
  });
  nodes.push(traffic);

  // 2. Ingress Layer (optional CDN -> API Gateway -> optional Load Balancer)
  let currentEntry = traffic;

  if (includeCdn) {
    const cdn = createNodeFromCatalog('cdn', { x: 0, y: 0 }, {
      id: 'w-cdn',
      locale,
      configOverrides: {
        instances: Math.max(1, minHaInst),
        cacheHitRate: archetype === 'content-media' ? 0.65 : 0.35,
      },
    });
    nodes.push(cdn);
    edges.push(
      createEdge(currentEntry.id, cdn.id, {
        id: 'w-e-src-cdn',
        label: 'HTTPS',
        networkLatencyMs: 6,
      }),
    );
    currentEntry = cdn;
  }

  const gw = createNodeFromCatalog('api-gateway', { x: 0, y: 0 }, {
    id: 'w-gw',
    locale,
    configOverrides: {
      instances: Math.max(1, minHaInst),
      timeoutMs: includeAi ? 15000 : 3000,
      circuitBreaker: {
        enabled: goals.highAvailability,
        errorRateThreshold: 0.45,
        minRpsToTrip: 8,
        openDurationMs: 5000,
        halfOpenProbeRatio: 0.1,
      },
    },
  });
  nodes.push(gw);
  edges.push(
    createEdge(currentEntry.id, gw.id, {
      id: 'w-e-entry-gw',
      label: includeCdn ? 'Origin' : 'HTTPS',
      networkLatencyMs: 4,
    }),
  );
  currentEntry = gw;

  if (goals.highAvailability && scale === 'large') {
    const lb = createNodeFromCatalog('load-balancer', { x: 0, y: 0 }, {
      id: 'w-lb',
      locale,
      configOverrides: { instances: 2 },
    });
    nodes.push(lb);
    edges.push(
      createEdge(currentEntry.id, lb.id, {
        id: 'w-e-gw-lb',
        networkLatencyMs: 2,
      }),
    );
    currentEntry = lb;
  }

  // 3. Core Compute Tier
  const coreLabel =
    archetype === 'ecommerce'
      ? locale === 'ko'
        ? '주문 · 상품 API'
        : 'Commerce API'
      : archetype === 'ai-assistant'
        ? locale === 'ko'
          ? 'RAG 오케스트레이터'
          : 'RAG Orchestrator'
        : archetype === 'content-media'
          ? locale === 'ko'
            ? '피드 API 서버'
            : 'Feed API Server'
          : locale === 'ko'
            ? '코어 API 서버'
            : 'Core API Server';

  const coreKind = archetype === 'ai-assistant' ? 'agent-orchestrator' : 'api-server';
  const api = createNodeFromCatalog(coreKind, { x: 0, y: 0 }, {
    id: 'w-api',
    locale,
    label: coreLabel,
    configOverrides: {
      instances: apiInst,
      timeoutMs: includeAi ? 15000 : 2500,
      maxRetries: goals.highAvailability ? 1 : 0,
      agentStepMultiplier: coreKind === 'agent-orchestrator' ? 2 : undefined,
      circuitBreaker: {
        enabled: goals.highAvailability,
        errorRateThreshold: 0.45,
        minRpsToTrip: 8,
        openDurationMs: 5000,
        halfOpenProbeRatio: 0.1,
      },
    },
  });
  nodes.push(api);
  edges.push(
    createEdge(currentEntry.id, api.id, {
      id: 'w-e-gw-api',
      networkLatencyMs: 3,
    }),
  );

  // 4. Primary Data Tier (Read/Write Path)
  const dbKind = archetype === 'content-media' ? 'nosql-db' : 'rdbms';
  const dbLabel =
    archetype === 'ecommerce'
      ? locale === 'ko'
        ? '주문 DB (RDBMS)'
        : 'Orders DB (RDBMS)'
      : archetype === 'content-media'
        ? locale === 'ko'
          ? '피드 스토어 (NoSQL)'
          : 'Feed Store (NoSQL)'
        : locale === 'ko'
          ? '메인 DB (RDBMS)'
          : 'Primary DB (RDBMS)';

  const primaryDb = createNodeFromCatalog(dbKind, { x: 0, y: 0 }, {
    id: 'w-db',
    locale,
    label: dbLabel,
    configOverrides: { instances: dbInst },
  });

  const dataWeight = includeAi ? (archetype === 'ai-assistant' ? 0.35 : 0.7) : 1;

  if (archetype !== 'ai-assistant' || includeRedis) {
    nodes.push(primaryDb);
    if (includeRedis) {
      const redis = createNodeFromCatalog('cache-redis', { x: 0, y: 0 }, {
        id: 'w-redis',
        locale,
        configOverrides: {
          instances: cacheInst,
          cacheHitRate: archetype === 'content-media' ? 0.85 : 0.78,
        },
      });
      nodes.push(redis);
      edges.push(
        createEdge(api.id, redis.id, {
          id: 'w-e-api-redis',
          label: locale === 'ko' ? '조회 캐시' : 'Read Cache',
          weight: dataWeight,
          networkLatencyMs: 2,
        }),
      );
      edges.push(
        createEdge(redis.id, primaryDb.id, {
          id: 'w-e-redis-db',
          label: 'Cache Miss',
          networkLatencyMs: 3,
        }),
      );
    } else {
      edges.push(
        createEdge(api.id, primaryDb.id, {
          id: 'w-e-api-db',
          label: locale === 'ko' ? '직접 조회' : 'Direct Query',
          weight: dataWeight,
          networkLatencyMs: 4,
        }),
      );
    }
  }

  // 5. Async Background Jobs / Checkout Queue
  if (includeAsync) {
    const mq = createNodeFromCatalog('message-queue', { x: 0, y: 0 }, {
      id: 'w-mq',
      locale,
      label:
        archetype === 'ecommerce'
          ? locale === 'ko'
            ? '주문·결제 큐'
            : 'Order Queue'
          : locale === 'ko'
            ? '이벤트 메시지 큐'
            : 'Event Queue',
      configOverrides: { instances: Math.max(1, minHaInst) },
    });
    const worker = createNodeFromCatalog('worker-service', { x: 0, y: 0 }, {
      id: 'w-worker',
      locale,
      label:
        archetype === 'ecommerce'
          ? locale === 'ko'
            ? '결제·알림 워커'
            : 'Checkout Worker'
          : locale === 'ko'
            ? '비동기 워커'
            : 'Async Worker',
      configOverrides: {
        instances: workerInst,
        timeoutMs: 3000,
        circuitBreaker: {
          enabled: goals.highAvailability,
          errorRateThreshold: 0.45,
          minRpsToTrip: 5,
          openDurationMs: 5000,
          halfOpenProbeRatio: 0.1,
        },
      },
    });
    nodes.push(mq, worker);

    edges.push(
      createEdge(api.id, mq.id, {
        id: 'w-e-api-mq',
        label: locale === 'ko' ? '비동기 발행' : 'Async Publish',
        mode: 'async',
        weight: 0.3,
        networkLatencyMs: 3,
      }),
    );
    edges.push(
      createEdge(mq.id, worker.id, {
        id: 'w-e-mq-worker',
        label: locale === 'ko' ? '작업 소비' : 'Consume',
        mode: 'async',
        networkLatencyMs: 3,
      }),
    );

    if (archetype === 'ecommerce') {
      const pg = createNodeFromCatalog('external-api', { x: 0, y: 0 }, {
        id: 'w-pg',
        locale,
        label: locale === 'ko' ? '결제 PG 연동' : 'Payment PG API',
        configOverrides: { instances: Math.max(1, workerInst) },
      });
      nodes.push(pg);
      edges.push(
        createEdge(worker.id, pg.id, {
          id: 'w-e-worker-pg',
          label: 'Charge',
          networkLatencyMs: 12,
        }),
      );
    } else if (archetype === 'content-media') {
      const storage = createNodeFromCatalog('object-storage', { x: 0, y: 0 }, {
        id: 'w-obj',
        locale,
        label: locale === 'ko' ? '미디어 스토리지' : 'Media Storage',
      });
      nodes.push(storage);
      edges.push(
        createEdge(worker.id, storage.id, {
          id: 'w-e-worker-obj',
          label: 'Archive',
          networkLatencyMs: 8,
        }),
      );
    }
  }

  // 6. AI / LLM Inference Pipeline
  if (includeAi) {
    const llm = createNodeFromCatalog('llm-gateway', { x: 0, y: 0 }, {
      id: 'w-llm',
      locale,
      configOverrides: {
        instances: scale === 'large' ? 4 : scale === 'medium' ? 2 : 1,
        llm: {
          ttftMs: 260,
          tpotMs: 14,
          avgInputTokens: 900,
          avgOutputTokens: 280,
          rpmLimit: profile.llmRpm,
          tpmLimit: profile.llmTpm,
          inputCostPer1M: 1.25,
          outputCostPer1M: 5.0,
        },
      },
    });
    nodes.push(llm);

    const aiWeight = archetype === 'ai-assistant' ? 0.65 : 0.3;

    if (archetype === 'ai-assistant') {
      const vec = createNodeFromCatalog('vector-db', { x: 0, y: 0 }, {
        id: 'w-vec',
        locale,
        configOverrides: { instances: Math.max(1, minHaInst) },
      });
      nodes.push(vec);
      edges.push(
        createEdge(api.id, vec.id, {
          id: 'w-e-api-vec',
          label: locale === 'ko' ? '문서 검색' : 'RAG Search',
          weight: 0.4,
          networkLatencyMs: 5,
        }),
      );
    }

    if (includeSemCache) {
      const sc = createNodeFromCatalog('semantic-cache', { x: 0, y: 0 }, {
        id: 'w-sc',
        locale,
        configOverrides: {
          instances: cacheInst,
          cacheHitRate: 0.6,
          timeoutMs: 15000,
        },
      });
      nodes.push(sc);
      edges.push(
        createEdge(api.id, sc.id, {
          id: 'w-e-api-sc',
          label: 'AI Query',
          weight: aiWeight,
          networkLatencyMs: 3,
        }),
      );
      edges.push(
        createEdge(sc.id, llm.id, {
          id: 'w-e-sc-llm',
          label: 'Cache Miss',
          networkLatencyMs: 8,
        }),
      );
    } else {
      edges.push(
        createEdge(api.id, llm.id, {
          id: 'w-e-api-llm',
          label: 'Direct LLM',
          weight: aiWeight,
          networkLatencyMs: 8,
        }),
      );
    }
  }

  const laidOut = applyLayeredLayout({ nodes, edges });
  const meta = ARCHETYPE_TITLES[archetype];

  return {
    schemaVersion: ARCH_SCHEMA_VERSION,
    id: generateId('wizard'),
    name: spec.customName?.trim() || meta[locale],
    description: locale === 'ko' ? meta.descKo : meta.descEn,
    seed: 42,
    createdAt: now,
    updatedAt: now,
    graph: laidOut,
  };
}

export function summarizeWizardBlueprint(
  spec: WizardSpec,
  locale: 'ko' | 'en' = 'ko',
): WizardBlueprintSummary {
  const doc = buildDocumentFromWizard(spec, locale);
  const estMonthlyInfraUsd = doc.graph.nodes.reduce(
    (sum, n) => sum + n.config.instances * n.config.monthlyCostPerInstanceUsd,
    0,
  );
  const flowLabels = doc.graph.nodes.map((n) =>
    n.config.instances > 1 ? `${n.label} (×${n.config.instances})` : n.label,
  );

  const targetRps =
    doc.graph.nodes.find((n) => n.kind === 'traffic-source')?.config.trafficRps ??
    SCALE_PROFILES[spec.scale].rps;

  return {
    doc,
    nodeCount: doc.graph.nodes.length,
    edgeCount: doc.graph.edges.length,
    estMonthlyInfraUsd,
    targetRps,
    flowLabels,
  };
}
