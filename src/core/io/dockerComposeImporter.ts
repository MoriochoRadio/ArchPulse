import { createEdge, createNodeFromCatalog } from '../model/catalog';
import {
  ARCH_SCHEMA_VERSION,
  type ArchDocument,
  type ArchEdge,
  type ArchNode,
} from '../model/types';
import type { ValidationResult } from '../model/validation';
import { applyLayeredLayout, inferNodeKind } from './layout';

interface ParsedService {
  name: string;
  image: string;
  dependsOn: string[];
  replicas: number;
}

function getIndent(line: string): number {
  let count = 0;
  while (count < line.length && line[count] === ' ') count++;
  return count;
}

function cleanScalar(val: string): string {
  return val
    .replace(/\s+#.*$/, '')
    .trim()
    .replace(/^["']|["']$/g, '');
}

/**
 * Zero-dependency parser for docker-compose.yml `services:` definitions (FR-604).
 * Extracts service names, images, replicas, and depends_on edges into an auto-laid-out ArchDocument.
 */
export function importDockerComposeToDocument(
  yamlText: string,
  options?: { name?: string; locale?: 'ko' | 'en' },
): ValidationResult<ArchDocument> {
  const lines = yamlText.replace(/\t/g, '  ').split(/\r?\n/);

  let inServices = false;
  let servicesIndent = -1;
  let currentService: ParsedService | null = null;
  let serviceIndent = -1;
  let inDependsOn = false;
  let dependsOnIndent = -1;
  let inDeploy = false;
  let deployIndent = -1;

  const services: ParsedService[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = getIndent(rawLine);

    if (/^services\s*:\s*$/.test(trimmed)) {
      inServices = true;
      servicesIndent = indent;
      currentService = null;
      inDependsOn = false;
      inDeploy = false;
      continue;
    }

    if (!inServices) continue;

    // Exited top-level services block
    if (indent <= servicesIndent) {
      inServices = false;
      continue;
    }

    // Detect service declaration (first indentation level inside services)
    if (serviceIndent === -1 || indent === serviceIndent) {
      const svcMatch = trimmed.match(/^([a-zA-Z0-9._-]+)\s*:\s*$/);
      if (svcMatch) {
        serviceIndent = indent;
        currentService = {
          name: svcMatch[1]!,
          image: '',
          dependsOn: [],
          replicas: 1,
        };
        services.push(currentService);
        inDependsOn = false;
        inDeploy = false;
        continue;
      }
    }

    if (!currentService) continue;

    // Exit nested sections if dedented
    if (inDependsOn && indent <= dependsOnIndent) {
      inDependsOn = false;
    }
    if (inDeploy && indent <= deployIndent) {
      inDeploy = false;
    }

    // Inside depends_on list or map
    if (inDependsOn) {
      const listMatch = trimmed.match(/^-\s+([a-zA-Z0-9._-]+)/);
      if (listMatch) {
        currentService.dependsOn.push(listMatch[1]!);
        continue;
      }
      const mapMatch = trimmed.match(/^([a-zA-Z0-9._-]+)\s*:\s*$/);
      if (mapMatch && indent === dependsOnIndent + 2) {
        currentService.dependsOn.push(mapMatch[1]!);
        continue;
      }
    }

    // Inside deploy block -> replicas
    if (inDeploy) {
      const repMatch = trimmed.match(/^replicas\s*:\s*(\d+)/);
      if (repMatch) {
        currentService.replicas = Math.max(1, Math.min(64, parseInt(repMatch[1]!, 10)));
        continue;
      }
    }

    // Direct properties under current service
    const imageMatch = trimmed.match(/^image\s*:\s*(.+)$/);
    if (imageMatch) {
      currentService.image = cleanScalar(imageMatch[1]!);
      continue;
    }

    if (/^depends_on\s*:\s*$/.test(trimmed)) {
      inDependsOn = true;
      dependsOnIndent = indent;
      continue;
    }

    // Inline array depends_on: [redis, postgres]
    const inlineDeps = trimmed.match(/^depends_on\s*:\s*\[(.+)\]/);
    if (inlineDeps) {
      const deps = inlineDeps[1]!
        .split(',')
        .map((d) => cleanScalar(d))
        .filter(Boolean);
      currentService.dependsOn.push(...deps);
      continue;
    }

    if (/^deploy\s*:\s*$/.test(trimmed)) {
      inDeploy = true;
      deployIndent = indent;
    }
  }

  if (services.length === 0) {
    return {
      ok: false,
      errors: [
        {
          path: 'services',
          message: 'No services found under a top-level "services:" block in docker-compose YAML.',
        },
      ],
    };
  }

  const locale = options?.locale ?? 'ko';
  const serviceMap = new Map<string, ArchNode>();
  const nodes: ArchNode[] = [];

  for (const svc of services) {
    const kind = inferNodeKind(`${svc.name} ${svc.image}`);
    const node = createNodeFromCatalog(kind, { x: 0, y: 0 }, {
      id: `dc-${svc.name}`,
      label: svc.name,
      locale,
      configOverrides: svc.replicas > 1 ? { instances: svc.replicas } : undefined,
    });
    if (svc.image) {
      node.notes = `image: ${svc.image}`;
    }
    serviceMap.set(svc.name, node);
    nodes.push(node);
  }

  const edges: ArchEdge[] = [];
  const inDegree = new Map<string, number>(services.map((s) => [s.name, 0]));
  let edgeSeq = 1;

  for (const svc of services) {
    const srcNode = serviceMap.get(svc.name)!;
    for (const depName of svc.dependsOn) {
      const depNode = serviceMap.get(depName);
      if (!depNode || depNode.id === srcNode.id) continue;

      // Workers depending on a message queue consume asynchronously FROM the queue
      if (srcNode.kind === 'worker-service' && depNode.kind === 'message-queue') {
        edges.push(
          createEdge(depNode.id, srcNode.id, {
            id: `dce-${edgeSeq++}`,
            label: 'consume',
            mode: 'async',
            networkLatencyMs: 3,
          }),
        );
        inDegree.set(svc.name, (inDegree.get(svc.name) ?? 0) + 1);
      } else {
        edges.push(
          createEdge(srcNode.id, depNode.id, {
            id: `dce-${edgeSeq++}`,
            mode: srcNode.kind === 'message-queue' ? 'async' : 'sync',
            networkLatencyMs: 2,
          }),
        );
        inDegree.set(depName, (inDegree.get(depName) ?? 0) + 1);
      }
    }
  }

  // Prepend a Traffic Source wired to entry nodes (in-degree 0) so simulation runs immediately!
  const entryServices = services.filter(
    (s) => (inDegree.get(s.name) ?? 0) === 0 && serviceMap.get(s.name)?.kind !== 'traffic-source',
  );
  if (entryServices.length > 0 && !nodes.some((n) => n.kind === 'traffic-source')) {
    const trafficNode = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, {
      id: 'dc-traffic',
      label: locale === 'ko' ? '외부 트래픽' : 'Inbound Traffic',
      configOverrides: { trafficRps: 120, trafficPattern: 'constant' },
    });
    nodes.unshift(trafficNode);
    for (const entry of entryServices) {
      edges.push(
        createEdge(trafficNode.id, serviceMap.get(entry.name)!.id, {
          id: `dce-${edgeSeq++}`,
          networkLatencyMs: 6,
        }),
      );
    }
  }

  const laidOut = applyLayeredLayout({ nodes, edges });
  const now = new Date().toISOString();

  return {
    ok: true,
    value: {
      schemaVersion: ARCH_SCHEMA_VERSION,
      id: `doc-compose-${Date.now().toString(36)}`,
      name: options?.name ?? (locale === 'ko' ? 'Docker Compose 아키텍처' : 'Docker Compose Architecture'),
      description: `Imported ${services.length} services from docker-compose.yml`,
      seed: 42,
      createdAt: now,
      updatedAt: now,
      graph: laidOut,
    },
  };
}
