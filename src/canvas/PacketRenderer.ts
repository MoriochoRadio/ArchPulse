import { getCatalogEntry } from '../core/model/catalog';
import { NODE_HEIGHT, NODE_WIDTH, type ArchGraph, type ArchNode } from '../core/model/types';
import type { SimulationSnapshot } from '../core/simulation/types';
import { evaluateCubicBezier, getEdgeBezierPoints } from './viewport';

export type PacketVisualKind = 'ok' | 'ai' | 'err5xx' | 'err429';

interface VisualPacket {
  edgeId: string;
  t: number; // [0, 1] along Bezier curve
  speed: number; // progress units per second
  kind: PacketVisualKind;
  radius: number;
}

interface NodeRipple {
  nodeId: string;
  progress: number; // [0, 1]
  color: string;
}

const MAX_ACTIVE_PACKETS = 420;
const MAX_ACTIVE_RIPPLES = 36;

const PACKET_COLORS: Record<PacketVisualKind, { core: string; glow: string }> = {
  ok: { core: '#6ee7b7', glow: '#10b981' },
  ai: { core: '#c4b5fd', glow: '#8b5cf6' },
  err429: { core: '#fde68a', glow: '#f59e0b' },
  err5xx: { core: '#fda4af', glow: '#f43f5e' },
};

/**
 * High-performance 60fps canvas particle engine decoupled from React state.
 * Each canvas owns an instance (enabling synchronized dual A/B Race views).
 */
export class PacketParticleSystem {
  private packets: VisualPacket[] = [];
  private ripples: NodeRipple[] = [];
  private spawnDebt = new Map<string, number>();
  private rippleDebt = new Map<string, number>();
  private seq = 1;

  reset(): void {
    this.packets = [];
    this.ripples = [];
    this.spawnDebt.clear();
    this.rippleDebt.clear();
  }

  private pseudoNext(): number {
    // Lightweight visual-only hash (never affects deterministic core simulation)
    this.seq = (this.seq * 1664525 + 1013904223) >>> 0;
    return this.seq / 4294967296;
  }

  update(
    frameDtSec: number,
    graph: ArchGraph,
    snapshot: SimulationSnapshot | null,
    isRunning: boolean,
    speedMultiplier: number,
  ): void {
    if (!snapshot || snapshot.tick === 0) {
      if (this.packets.length > 0 || this.ripples.length > 0) {
        this.reset();
      }
      return;
    }

    const dt = Math.min(0.05, Math.max(0, frameDtSec)) * (isRunning ? speedMultiplier : 0);
    if (dt <= 0) return;

    const nodeMap = new Map<string, ArchNode>(graph.nodes.map((n) => [n.id, n]));
    const validEdgeIds = new Set(graph.edges.map((e) => e.id));

    // Advance existing packets
    const alive: VisualPacket[] = [];
    for (const p of this.packets) {
      if (!validEdgeIds.has(p.edgeId)) continue;
      p.t += p.speed * dt;
      if (p.t < 1.0) {
        alive.push(p);
      }
    }
    this.packets = alive;

    // Advance node ripples
    const aliveRipples: NodeRipple[] = [];
    for (const r of this.ripples) {
      if (!nodeMap.has(r.nodeId)) continue;
      r.progress += dt * 1.45;
      if (r.progress < 1.0) {
        aliveRipples.push(r);
      }
    }
    this.ripples = aliveRipples;

    // Spawn sampled packets proportionally to each edge's live RPS
    for (const edge of graph.edges) {
      const eStat = snapshot.edgeStats[edge.id];
      if (!eStat || eStat.blockedByCircuit || eStat.flowRps <= 0.1) continue;

      const targetNode = nodeMap.get(edge.targetId);
      const sourceNode = nodeMap.get(edge.sourceId);
      if (!sourceNode || !targetNode) continue;

      // Logarithmic visual rate so 20 RPS and 20,000 RPS both look informative & fluid
      const visualRatePerSec = Math.min(18, 1.4 + Math.log10(1 + eStat.flowRps) * 4.8);
      const debt = (this.spawnDebt.get(edge.id) ?? 0) + visualRatePerSec * dt;
      const toSpawn = Math.floor(debt);
      this.spawnDebt.set(edge.id, debt - toSpawn);

      const isAiEdge =
        getCatalogEntry(targetNode.kind).category === 'ai' ||
        getCatalogEntry(sourceNode.kind).category === 'ai';
      const total = Math.max(0.001, eStat.flowRps);
      const pErr5xx = eStat.errorRps / total;
      const pErr429 = eStat.rateLimitedRps / total;

      for (let i = 0; i < toSpawn && this.packets.length < MAX_ACTIVE_PACKETS; i++) {
        const roll = this.pseudoNext();
        let kind: PacketVisualKind = isAiEdge ? 'ai' : 'ok';
        if (roll < pErr5xx) {
          kind = 'err5xx';
        } else if (roll < pErr5xx + pErr429) {
          kind = 'err429';
        }

        // Higher edge latency moves slightly slower for intuitive bottleneck reading
        const baseSpeed = Math.max(0.45, Math.min(1.6, 1.25 - edge.networkLatencyMs * 0.004));
        const speed = baseSpeed * (0.88 + this.pseudoNext() * 0.24);
        this.packets.push({
          edgeId: edge.id,
          t: this.pseudoNext() * 0.06,
          speed,
          kind,
          radius: kind === 'err5xx' || kind === 'err429' ? 3.8 : 3.2,
        });
      }
    }

    // Spawn cache short-circuit ripples (Sky) & failure ripples (Rose)
    for (const node of graph.nodes) {
      const nStat = snapshot.nodeStats[node.id];
      if (!nStat) continue;

      if (nStat.cacheHitRps > 1 && this.ripples.length < MAX_ACTIVE_RIPPLES) {
        const key = `cache:${node.id}`;
        const rate = Math.min(2.6, 0.7 + Math.log10(1 + nStat.cacheHitRps) * 0.65);
        const debt = (this.rippleDebt.get(key) ?? 0) + rate * dt;
        if (debt >= 1) {
          this.rippleDebt.set(key, debt - 1);
          this.ripples.push({ nodeId: node.id, progress: 0, color: '#38bdf8' });
        } else {
          this.rippleDebt.set(key, debt);
        }
      }

      if ((nStat.error503Rps > 2 || nStat.error504Rps > 2) && this.ripples.length < MAX_ACTIVE_RIPPLES) {
        const key = `err:${node.id}`;
        const debt = (this.rippleDebt.get(key) ?? 0) + 1.4 * dt;
        if (debt >= 1) {
          this.rippleDebt.set(key, debt - 1);
          this.ripples.push({ nodeId: node.id, progress: 0, color: '#f43f5e' });
        } else {
          this.rippleDebt.set(key, debt);
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, graph: ArchGraph): void {
    if (this.packets.length === 0 && this.ripples.length === 0) return;

    const nodeMap = new Map<string, ArchNode>(graph.nodes.map((n) => [n.id, n]));
    const edgeMap = new Map(graph.edges.map((e) => [e.id, e]));

    // 1. Render expanding node ripples (cache hits / drop pulses)
    for (const ripple of this.ripples) {
      const node = nodeMap.get(ripple.nodeId);
      if (!node) continue;
      const expand = ripple.progress * 20;
      const alpha = Math.max(0, (1 - ripple.progress) * 0.55);

      ctx.save();
      ctx.strokeStyle = ripple.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(
        node.position.x - expand,
        node.position.y - expand * 0.7,
        NODE_WIDTH + expand * 2,
        NODE_HEIGHT + expand * 1.4,
        12 + expand * 0.4,
      );
      ctx.stroke();
      ctx.restore();
    }

    // 2. Render glowing packets with comet tails along cubic Bezier edges
    const bezierCache = new Map<string, ReturnType<typeof getEdgeBezierPoints>>();

    for (const p of this.packets) {
      let bezier = bezierCache.get(p.edgeId);
      if (!bezier) {
        const edge = edgeMap.get(p.edgeId);
        if (!edge) continue;
        const src = nodeMap.get(edge.sourceId);
        const dst = nodeMap.get(edge.targetId);
        if (!src || !dst) continue;
        bezier = getEdgeBezierPoints(src, dst);
        bezierCache.set(p.edgeId, bezier);
      }

      const head = evaluateCubicBezier(bezier, p.t);
      const tail = evaluateCubicBezier(bezier, Math.max(0, p.t - 0.055));
      const palette = PACKET_COLORS[p.kind];

      ctx.save();
      // Comet tail gradient
      const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, palette.glow);
      ctx.strokeStyle = grad;
      ctx.lineWidth = p.radius * 1.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.stroke();

      // Glowing packet core
      ctx.shadowColor = palette.glow;
      ctx.shadowBlur = 10;
      ctx.fillStyle = palette.core;
      ctx.beginPath();
      ctx.arc(head.x, head.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
