import type { ArchGraph, NodeKind } from '../model/types';

/**
 * Infers the most fitting ArchPulse NodeKind from a label, service name, or container image.
 */
export function inferNodeKind(hint: string): NodeKind {
  const s = hint.toLowerCase();

  if (/\b(user|users|client|clients|browser|browsers|visitor|visitors|traffic|internet|caller|callers|mobile)\b|트래픽|사용자|클라이언트/.test(s)) {
    return 'traffic-source';
  }
  if (/\b(cdn|cloudfront|fastly|akamai|cloudflare)\b/.test(s)) {
    return 'cdn';
  }
  if (/\b(semantic[-_\s]?cache|gptcache)\b|시맨틱/.test(s)) {
    return 'semantic-cache';
  }
  if (/\b(llm|openai|gemini|claude|anthropic|vllm|ollama|litellm|bedrock|vertex|inference)\b/.test(s)) {
    return 'llm-gateway';
  }
  if (/\b(vector|pinecone|qdrant|weaviate|milvus|chroma|pgvector|faiss)\b|벡터/.test(s)) {
    return 'vector-db';
  }
  if (/\b(agent|orchestrat|langgraph|crewai|autogen)\b|에이전트/.test(s)) {
    return 'agent-orchestrator';
  }
  if (/\b(api[-_\s]?gateway|gateway|kong|apigee|apigw|bff)\b|게이트웨이/.test(s)) {
    return 'api-gateway';
  }
  if (/\b(nginx|traefik|haproxy|envoy|caddy|alb|nlb|elb|lb|load[-_\s]?balanc|proxy|ingress)\b|로드/.test(s)) {
    return 'load-balancer';
  }
  if (/\b(redis|memcached|dragonfly|valkey|elasticache|cache)\b|캐시/.test(s)) {
    return 'cache-redis';
  }
  if (/\b(kafka|rabbitmq|rabbit|sqs|sns|nats|pulsar|redpanda|activemq|queue|broker|mq)\b|큐|대기열/.test(s)) {
    return 'message-queue';
  }
  if (/\b(postgres|postgresql|mysql|mariadb|oracle|mssql|cockroach|rds|aurora|sql|rdbms)\b|관계형/.test(s)) {
    return 'rdbms';
  }
  if (/\b(mongo|mongodb|dynamo|dynamodb|cassandra|scylla|firestore|couchbase|nosql)\b/.test(s)) {
    return 'nosql-db';
  }
  if (/\b(s3|minio|gcs|blob|bucket|r2|object[-_\s]?storage|storage)\b|스토리지/.test(s)) {
    return 'object-storage';
  }
  if (/\b(worker|celery|sidekiq|bull|consumer|cron|job|batch|processor)\b|워커/.test(s)) {
    return 'worker-service';
  }
  if (/\b(lambda|serverless|cloud[-_\s]?run|function|faas)\b|서버리스/.test(s)) {
    return 'serverless-fn';
  }
  if (/\b(external|stripe|paypal|twilio|sendgrid|oauth|third[-_\s]?party|pg)\b|외부/.test(s)) {
    return 'external-api';
  }
  return 'api-server';
}

/**
 * Deterministic BFS/longest-path layered layout (left-to-right columns) for imported graphs.
 */
export function applyLayeredLayout(graph: ArchGraph): ArchGraph {
  if (graph.nodes.length === 0) return graph;

  const adj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();

  for (const n of graph.nodes) {
    adj.set(n.id, []);
    inDeg.set(n.id, 0);
  }
  for (const e of graph.edges) {
    if (!adj.has(e.sourceId) || !adj.has(e.targetId)) continue;
    adj.get(e.sourceId)!.push(e.targetId);
    inDeg.set(e.targetId, (inDeg.get(e.targetId) ?? 0) + 1);
  }

  const layer = new Map<string, number>();
  const queue: string[] = [];

  for (const n of graph.nodes) {
    if ((inDeg.get(n.id) ?? 0) === 0 || n.kind === 'traffic-source') {
      layer.set(n.id, 0);
      queue.push(n.id);
    }
  }
  if (queue.length === 0 && graph.nodes[0]) {
    layer.set(graph.nodes[0].id, 0);
    queue.push(graph.nodes[0].id);
  }

  const maxLayerCap = graph.nodes.length;
  let head = 0;
  let safety = 0;
  const maxIterations = graph.nodes.length * (graph.edges.length + 2);

  while (head < queue.length && safety < maxIterations) {
    safety += 1;
    const u = queue[head++]!;
    const uLayer = layer.get(u) ?? 0;
    for (const v of adj.get(u) ?? []) {
      const candidate = Math.min(maxLayerCap, uLayer + 1);
      if (candidate > (layer.get(v) ?? -1)) {
        layer.set(v, candidate);
        queue.push(v);
      }
    }
  }

  for (const n of graph.nodes) {
    if (!layer.has(n.id)) layer.set(n.id, 0);
  }

  // Group nodes per layer column
  const columns = new Map<number, string[]>();
  for (const n of graph.nodes) {
    const col = layer.get(n.id) ?? 0;
    const bucket = columns.get(col) ?? [];
    bucket.push(n.id);
    columns.set(col, bucket);
  }

  const maxRows = Math.max(1, ...Array.from(columns.values()).map((c) => c.length));
  const colSpacingX = 300;
  const rowSpacingY = 144;
  const totalHeight = maxRows * rowSpacingY;

  const posMap = new Map<string, { x: number; y: number }>();
  for (const [col, ids] of columns.entries()) {
    const colHeight = ids.length * rowSpacingY;
    const startY = Math.round((totalHeight - colHeight) / 2) + 72;
    ids.forEach((id, rowIdx) => {
      posMap.set(id, {
        x: 48 + col * colSpacingX,
        y: startY + rowIdx * rowSpacingY,
      });
    });
  }

  return {
    nodes: graph.nodes.map((n) => ({
      ...n,
      position: posMap.get(n.id) ?? n.position,
    })),
    edges: graph.edges,
  };
}
