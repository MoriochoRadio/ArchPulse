import { createEdge, createNodeFromCatalog } from './catalog';
import { ARCH_SCHEMA_VERSION, type ArchDocument } from './types';

export function createStarterDocument(locale: 'ko' | 'en' = 'ko'): ArchDocument {
  const now = new Date().toISOString();

  const src = createNodeFromCatalog('traffic-source', { x: 48, y: 192 }, {
    id: 'n-src',
    label: locale === 'ko' ? '사용자 트래픽' : 'User Traffic',
    configOverrides: { trafficRps: 120, trafficPattern: 'constant' },
  });

  const gw = createNodeFromCatalog('api-gateway', { x: 336, y: 192 }, {
    id: 'n-gw',
    locale,
    configOverrides: { timeoutMs: 6000 },
  });

  const api = createNodeFromCatalog('api-server', { x: 624, y: 192 }, {
    id: 'n-api',
    locale,
    configOverrides: { instances: 2, timeoutMs: 5000 },
  });

  const cache = createNodeFromCatalog('cache-redis', { x: 960, y: 72 }, {
    id: 'n-cache',
    locale,
  });

  const db = createNodeFromCatalog('rdbms', { x: 1272, y: 72 }, {
    id: 'n-db',
    locale,
  });

  const semCache = createNodeFromCatalog('semantic-cache', { x: 960, y: 312 }, {
    id: 'n-scache',
    locale,
    configOverrides: { cacheHitRate: 0.4 },
  });

  const llm = createNodeFromCatalog('llm-gateway', { x: 1272, y: 312 }, {
    id: 'n-llm',
    locale,
    configOverrides: {
      llm: {
        ttftMs: 280,
        tpotMs: 5,
        avgInputTokens: 1100,
        avgOutputTokens: 260,
        rpmLimit: 1800,
        tpmLimit: 2500000,
        inputCostPer1M: 1.25,
        outputCostPer1M: 5.0,
      },
    },
  });

  return {
    schemaVersion: ARCH_SCHEMA_VERSION,
    id: 'doc-starter-hybrid',
    name: locale === 'ko' ? '하이브리드 웹 + AI 아키텍처' : 'Hybrid Web + AI Architecture',
    description:
      locale === 'ko'
        ? 'API 게이트웨이 뒤로 전통 캐시/DB 경로와 시맨틱 캐시/LLM 경로가 분기되는 기본 템플릿'
        : 'Starter blueprint combining classic cache/DB and semantic-cache/LLM paths',
    seed: 42,
    createdAt: now,
    updatedAt: now,
    graph: {
      nodes: [src, gw, api, cache, db, semCache, llm],
      edges: [
        createEdge(src.id, gw.id, { id: 'e-src-gw', networkLatencyMs: 8 }),
        createEdge(gw.id, api.id, { id: 'e-gw-api', networkLatencyMs: 2 }),
        createEdge(api.id, cache.id, { id: 'e-api-cache', weight: 0.7, label: '70% Web', networkLatencyMs: 2 }),
        createEdge(cache.id, db.id, { id: 'e-cache-db', label: 'Cache Miss', networkLatencyMs: 3 }),
        createEdge(api.id, semCache.id, { id: 'e-api-scache', weight: 0.3, label: '30% AI', networkLatencyMs: 3 }),
        createEdge(semCache.id, llm.id, { id: 'e-scache-llm', label: 'LLM Fallback', networkLatencyMs: 12 }),
      ],
    },
  };
}

export function createEmptyDocument(locale: 'ko' | 'en' = 'ko'): ArchDocument {
  const now = new Date().toISOString();
  return {
    schemaVersion: ARCH_SCHEMA_VERSION,
    id: `doc-${Date.now().toString(36)}`,
    name: locale === 'ko' ? '새 아키텍처' : 'Untitled Architecture',
    seed: 42,
    createdAt: now,
    updatedAt: now,
    graph: {
      nodes: [],
      edges: [],
    },
  };
}
