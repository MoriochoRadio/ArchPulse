import {
  ARCH_SCHEMA_VERSION,
  createEdge,
  createNodeFromCatalog,
  createStarterDocument,
  type ArchDocument,
} from '../core';

export interface PresetDefinition {
  id: string;
  tag: string;
  title: { ko: string; en: string };
  summary: { ko: string; en: string };
  build: (locale: 'ko' | 'en') => ArchDocument;
}

export const BUILTIN_PRESETS: readonly PresetDefinition[] = [
  {
    id: 'hybrid-web-ai',
    tag: 'HYBRID',
    title: { ko: '하이브리드 웹 + AI 아키텍처', en: 'Hybrid Web + AI Architecture' },
    summary: {
      ko: '전통 Redis/DB 경로와 시맨틱 캐시/LLM 경로가 공존하는 기본 블루프린트',
      en: 'Default blueprint combining classic cache/DB and semantic-cache/LLM paths',
    },
    build: (locale) => createStarterDocument(locale),
  },
  {
    id: 'basic-3tier',
    tag: '3-TIER',
    title: { ko: '기본 3-Tier 웹 서비스', en: 'Classic 3-Tier Web App' },
    summary: {
      ko: 'LB → API 서버(×2) → Redis 캐시 → RDBMS 정석 웹 서비스 구조',
      en: 'Standard web tier with Load Balancer, API Server, Redis Cache, and RDBMS',
    },
    build: (locale) => {
      const now = new Date().toISOString();
      const src = createNodeFromCatalog('traffic-source', { x: 48, y: 192 }, {
        id: 'p3-src',
        label: locale === 'ko' ? '웹 사용자' : 'Web Users',
        configOverrides: { trafficRps: 220, trafficPattern: 'wave' },
      });
      const lb = createNodeFromCatalog('load-balancer', { x: 336, y: 192 }, {
        id: 'p3-lb',
        locale,
      });
      const api = createNodeFromCatalog('api-server', { x: 624, y: 192 }, {
        id: 'p3-api',
        locale,
        configOverrides: { instances: 2 },
      });
      const cache = createNodeFromCatalog('cache-redis', { x: 936, y: 192 }, {
        id: 'p3-cache',
        locale,
        configOverrides: { cacheHitRate: 0.78 },
      });
      const db = createNodeFromCatalog('rdbms', { x: 1248, y: 192 }, {
        id: 'p3-db',
        locale,
        configOverrides: { instances: 1, capacityPerInstanceRps: 120 },
      });

      return {
        schemaVersion: ARCH_SCHEMA_VERSION,
        id: 'preset-basic-3tier',
        name: locale === 'ko' ? '기본 3-Tier 웹 서비스' : 'Classic 3-Tier Web App',
        description:
          locale === 'ko'
            ? '주기적(Wave) 트래픽 아래 Redis 캐시가 RDBMS 병목을 방어하는 기본 구조'
            : 'Classic web architecture where Redis shields RDBMS under diurnal wave load',
        seed: 42,
        createdAt: now,
        updatedAt: now,
        graph: {
          nodes: [src, lb, api, cache, db],
          edges: [
            createEdge(src.id, lb.id, { id: 'p3-e1', networkLatencyMs: 6 }),
            createEdge(lb.id, api.id, { id: 'p3-e2', networkLatencyMs: 2 }),
            createEdge(api.id, cache.id, { id: 'p3-e3', label: 'Read', networkLatencyMs: 2 }),
            createEdge(cache.id, db.id, { id: 'p3-e4', label: 'Miss', networkLatencyMs: 4 }),
          ],
        },
      };
    },
  },
  {
    id: 'ticketing-queue',
    tag: 'QUEUE',
    title: { ko: '고트래픽 티켓팅 대기열', en: 'High-Traffic Ticketing Queue' },
    summary: {
      ko: '스파이크 트래픽을 메시지 큐가 흡수하고 워커가 비동기(Async) 처리하는 구조',
      en: 'Message Queue buffers burst spikes while async workers drain writes to RDBMS',
    },
    build: (locale) => {
      const now = new Date().toISOString();
      const src = createNodeFromCatalog('traffic-source', { x: 48, y: 192 }, {
        id: 'pt-src',
        label: locale === 'ko' ? '티켓 예매 폭주' : 'Ticket Rush Traffic',
        configOverrides: { trafficRps: 240, trafficPattern: 'spike' },
      });
      const gw = createNodeFromCatalog('api-gateway', { x: 336, y: 192 }, {
        id: 'pt-gw',
        locale,
      });
      const api = createNodeFromCatalog('api-server', { x: 624, y: 192 }, {
        id: 'pt-api',
        label: locale === 'ko' ? '주문 접수 API' : 'Order Intake API',
        configOverrides: { instances: 4, capacityPerInstanceRps: 300 },
      });
      const mq = createNodeFromCatalog('message-queue', { x: 936, y: 192 }, {
        id: 'pt-mq',
        label: locale === 'ko' ? '예매 대기열 (Kafka)' : 'Order Queue (Kafka)',
        configOverrides: { maxQueueSize: 12000 },
      });
      const worker = createNodeFromCatalog('worker-service', { x: 1248, y: 120 }, {
        id: 'pt-wrk',
        locale,
        configOverrides: { instances: 3, capacityPerInstanceRps: 160 },
      });
      const db = createNodeFromCatalog('rdbms', { x: 1536, y: 120 }, {
        id: 'pt-db',
        locale,
        configOverrides: { instances: 2, capacityPerInstanceRps: 180 },
      });

      return {
        schemaVersion: ARCH_SCHEMA_VERSION,
        id: 'preset-ticketing-queue',
        name: locale === 'ko' ? '고트래픽 티켓팅 대기열' : 'High-Traffic Ticketing Queue',
        description:
          locale === 'ko'
            ? '주기적 x4.5 스파이크가 몰려도 비동기(async) 큐가 API 지연시간을 일정하게 유지합니다'
            : 'Periodic 4.5x spikes are buffered by Kafka so sync intake API latency stays low',
        seed: 77,
        createdAt: now,
        updatedAt: now,
        graph: {
          nodes: [src, gw, api, mq, worker, db],
          edges: [
            createEdge(src.id, gw.id, { id: 'pt-e1', networkLatencyMs: 8 }),
            createEdge(gw.id, api.id, { id: 'pt-e2', networkLatencyMs: 2 }),
            createEdge(api.id, mq.id, { id: 'pt-e3', label: 'Enqueue', networkLatencyMs: 3 }),
            createEdge(mq.id, worker.id, {
              id: 'pt-e4',
              label: 'Async Pull',
              mode: 'async',
              networkLatencyMs: 4,
            }),
            createEdge(worker.id, db.id, { id: 'pt-e5', label: 'Commit', networkLatencyMs: 5 }),
          ],
        },
      };
    },
  },
  {
    id: 'url-shortener',
    tag: 'CACHE',
    title: { ko: 'URL 단축기 + 다계층 캐시', en: 'URL Shortener + Multi-Tier Cache' },
    summary: {
      ko: 'CDN + Redis 다계층 캐시; Cache Flush 카오스 시 Cache Stampede 체감',
      en: 'CDN + Redis layered cache; trigger Cache Flush chaos to observe Cache Stampede',
    },
    build: (locale) => {
      const now = new Date().toISOString();
      const src = createNodeFromCatalog('traffic-source', { x: 48, y: 192 }, {
        id: 'pu-src',
        label: locale === 'ko' ? '리다이렉트 트래픽' : 'Redirect Traffic',
        configOverrides: { trafficRps: 600, trafficPattern: 'constant' },
      });
      const cdn = createNodeFromCatalog('cdn', { x: 336, y: 192 }, {
        id: 'pu-cdn',
        locale,
        configOverrides: { cacheHitRate: 0.65 },
      });
      const lb = createNodeFromCatalog('load-balancer', { x: 624, y: 192 }, {
        id: 'pu-lb',
        locale,
      });
      const api = createNodeFromCatalog('api-server', { x: 912, y: 192 }, {
        id: 'pu-api',
        locale,
        configOverrides: { instances: 2 },
      });
      const redis = createNodeFromCatalog('cache-redis', { x: 1200, y: 192 }, {
        id: 'pu-redis',
        locale,
        configOverrides: { cacheHitRate: 0.85, cacheWarmupSec: 12 },
      });
      const nosql = createNodeFromCatalog('nosql-db', { x: 1488, y: 192 }, {
        id: 'pu-nosql',
        locale,
        configOverrides: { instances: 1, capacityPerInstanceRps: 180 },
      });

      return {
        schemaVersion: ARCH_SCHEMA_VERSION,
        id: 'preset-url-shortener',
        name: locale === 'ko' ? 'URL 단축기 + 다계층 캐시' : 'URL Shortener + Multi-Tier Cache',
        description:
          locale === 'ko'
            ? 'CDN이나 Redis를 클릭해 캐시 비우기(Flush)를 누르면 NoSQL에 스탬피드 부하가 집중됩니다'
            : 'Flush CDN or Redis cache during simulation to see Cache Stampede hit NoSQL',
        seed: 101,
        createdAt: now,
        updatedAt: now,
        graph: {
          nodes: [src, cdn, lb, api, redis, nosql],
          edges: [
            createEdge(src.id, cdn.id, { id: 'pu-e1', networkLatencyMs: 5 }),
            createEdge(cdn.id, lb.id, { id: 'pu-e2', label: 'Origin', networkLatencyMs: 8 }),
            createEdge(lb.id, api.id, { id: 'pu-e3', networkLatencyMs: 2 }),
            createEdge(api.id, redis.id, { id: 'pu-e4', label: 'Lookup', networkLatencyMs: 1 }),
            createEdge(redis.id, nosql.id, { id: 'pu-e5', label: 'Miss', networkLatencyMs: 3 }),
          ],
        },
      };
    },
  },
  {
    id: 'chaos-cascade',
    tag: 'CHAOS',
    title: { ko: '장애 전파 카오스 실험실', en: 'Cascading Failure Chaos Lab' },
    summary: {
      ko: '외부 결제 API 지연·장애 시 재시도 폭주와 서킷 브레이커 차단 효과를 직접 실험',
      en: 'Test retry storms and circuit breaker protection when External API degrades',
    },
    build: (locale) => {
      const now = new Date().toISOString();
      const src = createNodeFromCatalog('traffic-source', { x: 48, y: 192 }, {
        id: 'pc-src',
        label: locale === 'ko' ? '결제 요청' : 'Checkout Traffic',
        configOverrides: { trafficRps: 90, trafficPattern: 'constant' },
      });
      const gw = createNodeFromCatalog('api-gateway', { x: 336, y: 192 }, {
        id: 'pc-gw',
        locale,
        configOverrides: { timeoutMs: 2500, maxRetries: 1 },
      });
      const api = createNodeFromCatalog('api-server', { x: 648, y: 192 }, {
        id: 'pc-api',
        label: locale === 'ko' ? '결제 API (재시도 ×3)' : 'Payment API (Retries ×3)',
        configOverrides: {
          instances: 2,
          capacityPerInstanceRps: 140,
          timeoutMs: 1200,
          maxRetries: 3,
          circuitBreaker: {
            enabled: false,
            errorRateThreshold: 0.4,
            minRpsToTrip: 5,
            openDurationMs: 5000,
            halfOpenProbeRatio: 0.15,
          },
        },
      });
      const ext = createNodeFromCatalog('external-api', { x: 984, y: 192 }, {
        id: 'pc-ext',
        label: locale === 'ko' ? '외부 PG 결제 API' : 'External Payment PG',
        configOverrides: {
          instances: 1,
          capacityPerInstanceRps: 120,
          baseLatencyMs: 180,
          baseErrorRate: 0.01,
        },
      });

      return {
        schemaVersion: ARCH_SCHEMA_VERSION,
        id: 'preset-chaos-cascade',
        name: locale === 'ko' ? '장애 전파 카오스 실험실' : 'Cascading Failure Chaos Lab',
        description:
          locale === 'ko'
            ? '외부 PG 노드에 +1500ms 지연이나 Kill을 주입한 뒤, 결제 API의 서킷 브레이커를 켜서 비교해 보세요'
            : 'Inject +1500ms latency or Kill External PG, then toggle Circuit Breaker on Payment API',
        seed: 404,
        createdAt: now,
        updatedAt: now,
        graph: {
          nodes: [src, gw, api, ext],
          edges: [
            createEdge(src.id, gw.id, { id: 'pc-e1', networkLatencyMs: 6 }),
            createEdge(gw.id, api.id, { id: 'pc-e2', networkLatencyMs: 2 }),
            createEdge(api.id, ext.id, { id: 'pc-e3', label: 'Charge', networkLatencyMs: 25, retryOnError: true }),
          ],
        },
      };
    },
  },
];

export function getPresetById(id: string): PresetDefinition | undefined {
  return BUILTIN_PRESETS.find((p) => p.id === id);
}
