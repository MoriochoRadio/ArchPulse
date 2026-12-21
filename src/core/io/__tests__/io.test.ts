import { describe, expect, it } from 'vitest';
import {
  applyLayeredLayout,
  createStarterDocument,
  decodeDocumentFromHash,
  encodeDocumentToHash,
  exportGraphToMermaid,
  exportGraphToSvg,
  generateMarkdownReport,
  importDockerComposeToDocument,
  importMermaidToDocument,
  inferNodeKind,
  SimulationEngine,
  URL_HASH_PREFIX,
  validateArchDocument,
} from '../../index';

describe('ArchPulse Practical I/O Codecs (UT-IO-002 ~ UT-IO-005)', () => {
  it('UT-IO-002: encodes and decodes ArchDocument via URL Hash (UTF-8 Korean + English round-trip)', () => {
    const doc = createStarterDocument('ko');
    const hash = encodeDocumentToHash(doc);
    expect(hash.startsWith(URL_HASH_PREFIX)).toBe(true);

    const decoded = decodeDocumentFromHash(hash);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.value).toEqual(doc);
    }

    // Also supports bare payload without #arch=
    const bareDecoded = decodeDocumentFromHash(hash.slice(URL_HASH_PREFIX.length));
    expect(bareDecoded.ok).toBe(true);

    // Graceful failure on empty or malformed hash (NFR-005)
    expect(decodeDocumentFromHash('').ok).toBe(false);
    expect(decodeDocumentFromHash('#arch=!!!not-valid-base64!!!').ok).toBe(false);
  });

  it('UT-IO-003: exports valid Mermaid flowchart LR and imports Mermaid back with kind inference and layout', () => {
    const doc = createStarterDocument('en');
    const mermaid = exportGraphToMermaid(doc.graph);

    expect(mermaid).toContain('flowchart LR');
    expect(mermaid).toContain('-->');
    expect(mermaid).toContain('classDef ai');
    expect(mermaid).toContain('classDef data');

    const sampleMermaid = `
      flowchart LR
        %% Production AI pipeline
        User(["Web Users"]) --> GW[API Gateway]
        GW --> API[Order API Server]
        API -->|Read| Cache[Redis Cache]
        Cache --> DB[(Postgres SQL)]
        API -.->|Events| MQ[Kafka Queue]
        MQ -.-> Worker[Async Worker]
        API --> SC[Semantic Cache]
        SC --> LLM[Gemini LLM Gateway]
        API --> Vec[(Qdrant Vector DB)]
    `;

    const imported = importMermaidToDocument(sampleMermaid, { locale: 'en' });
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(validateArchDocument(imported.value).ok).toBe(true);
      const { nodes, edges } = imported.value.graph;
      expect(nodes.length).toBe(10);
      expect(edges.length).toBe(9);

      const kindOf = (id: string) => nodes.find((n) => n.id === `m-${id}`)?.kind;
      expect(kindOf('User')).toBe('traffic-source');
      expect(kindOf('GW')).toBe('api-gateway');
      expect(kindOf('Cache')).toBe('cache-redis');
      expect(kindOf('DB')).toBe('rdbms');
      expect(kindOf('MQ')).toBe('message-queue');
      expect(kindOf('Worker')).toBe('worker-service');
      expect(kindOf('SC')).toBe('semantic-cache');
      expect(kindOf('LLM')).toBe('llm-gateway');
      expect(kindOf('Vec')).toBe('vector-db');

      // Async dashed arrow preserved
      const mqEdge = edges.find((e) => e.sourceId === 'm-API' && e.targetId === 'm-MQ');
      expect(mqEdge?.mode).toBe('async');

      // Layered layout places downstream nodes strictly to the right of upstream roots
      const userX = nodes.find((n) => n.id === 'm-User')!.position.x;
      const dbX = nodes.find((n) => n.id === 'm-DB')!.position.x;
      expect(dbX).toBeGreaterThan(userX);
    }

    // Empty/invalid Mermaid fails gracefully
    expect(importMermaidToDocument('flowchart LR\n%% empty only').ok).toBe(false);
  });

  it('UT-IO-004: parses docker-compose.yml services, replicas, depends_on, and infers node kinds', () => {
    const composeYaml = `
version: "3.9"
services:
  nginx:
    image: nginx:1.27-alpine
    depends_on:
      - api
  api:
    build: ./api
    deploy:
      replicas: 3
    depends_on:
      redis:
        condition: service_healthy
      postgres:
        condition: service_healthy
      kafka:
        condition: service_started
      litellm:
        condition: service_started
  worker:
    image: myorg/celery-worker:latest
    depends_on: [kafka, postgres]
  redis:
    image: redis:7-alpine
  postgres:
    image: postgres:16
  kafka:
    image: bitnami/kafka:3.7
  litellm:
    image: ghcr.io/berriai/litellm:main
`;

    const res = importDockerComposeToDocument(composeYaml, { locale: 'ko' });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(validateArchDocument(res.value).ok).toBe(true);
      const { nodes, edges } = res.value.graph;
      // 7 services + 1 auto-prepended traffic-source
      expect(nodes.length).toBe(8);
      expect(nodes.some((n) => n.kind === 'traffic-source')).toBe(true);

      const byLabel = (lbl: string) => nodes.find((n) => n.label === lbl)!;
      expect(byLabel('nginx').kind).toBe('load-balancer');
      expect(byLabel('api').kind).toBe('api-server');
      expect(byLabel('api').config.instances).toBe(3);
      expect(byLabel('redis').kind).toBe('cache-redis');
      expect(byLabel('postgres').kind).toBe('rdbms');
      expect(byLabel('kafka').kind).toBe('message-queue');
      expect(byLabel('worker').kind).toBe('worker-service');
      expect(byLabel('litellm').kind).toBe('llm-gateway');

      // Worker consuming from Kafka oriented asynchronously kafka -> worker
      const consumeEdge = edges.find(
        (e) => e.sourceId === 'dc-kafka' && e.targetId === 'dc-worker',
      );
      expect(consumeEdge?.mode).toBe('async');
    }

    // Invalid YAML without services block fails cleanly
    expect(importDockerComposeToDocument('version: "3.9"\nvolumes:\n  data:').ok).toBe(false);
  });

  it('UT-IO-005: exports valid standalone SVG XML and complete KO/EN Markdown reports', () => {
    const doc = createStarterDocument('ko');
    const svgDark = exportGraphToSvg(doc.graph, { theme: 'dark', title: doc.name });
    const svgLight = exportGraphToSvg(doc.graph, { theme: 'light' });

    expect(svgDark.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svgDark).toContain('viewBox="');
    expect(svgDark).toContain('</svg>');
    expect(svgDark).toContain('LLM 게이트웨이');
    expect(svgLight).toContain('#f8fafc');

    // Empty graph SVG safety
    expect(exportGraphToSvg({ nodes: [], edges: [] })).toContain('</svg>');

    // Static Markdown report (EN)
    const mdStatic = generateMarkdownReport(doc, null, { locale: 'en' });
    expect(mdStatic).toContain('```mermaid');
    expect(mdStatic).toContain('## 2. Component Inventory');
    expect(mdStatic).toContain('## 3. Simulation Telemetry Summary');
    expect(mdStatic).toContain('## 4. Automated Architecture Linter');
    expect(mdStatic).toContain('## 5. Estimated Monthly Cost');

    // Live simulation Markdown report (KO)
    const engine = new SimulationEngine(doc.graph, doc.seed);
    let snap = engine.stepTick();
    for (let i = 0; i < 30; i++) snap = engine.stepTick();

    const mdLive = generateMarkdownReport(doc, snap, { locale: 'ko' });
    expect(mdLive).toContain('## 1. 아키텍처 다이어그램 (Mermaid)');
    expect(mdLive).toContain('총 유입 트래픽');
    expect(mdLive).toContain('P50 / P95 / P99');
    expect(mdLive).toContain('월간 LLM 토큰 추정 비용');
    expect(mdLive).toContain('100만 요청당 단가');
  });

  it('covers inferNodeKind variants and empty layout safety', () => {
    expect(inferNodeKind('Web Users')).toBe('traffic-source');
    expect(inferNodeKind('Mobile Clients')).toBe('traffic-source');
    expect(inferNodeKind('cloudfront-cdn')).toBe('cdn');
    expect(inferNodeKind('dynamodb-table')).toBe('nosql-db');
    expect(inferNodeKind('s3-bucket')).toBe('object-storage');
    expect(inferNodeKind('aws-lambda-fn')).toBe('serverless-fn');
    expect(inferNodeKind('stripe-external')).toBe('external-api');
    expect(inferNodeKind('langgraph-agent')).toBe('agent-orchestrator');
    expect(inferNodeKind('custom-service')).toBe('api-server');
    expect(applyLayeredLayout({ nodes: [], edges: [] })).toEqual({ nodes: [], edges: [] });
  });
});
