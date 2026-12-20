import { describe, expect, it } from 'vitest';
import { createEdge, createNodeFromCatalog, NODE_HEIGHT, NODE_WIDTH } from '../../core';
import {
  computeFitToViewCamera,
  evaluateCubicBezier,
  getEdgeBezierPoints,
  getNodePorts,
  getNodesInWorldRect,
  hitTestEdge,
  hitTestNode,
  hitTestPort,
  screenToWorld,
  snapPointToGrid,
  worldToScreen,
  zoomAtScreenPoint,
  type CameraState,
} from '../viewport';

describe('Canvas Viewport & Geometry Math (IT-CANVAS)', () => {
  it('round-trips screenToWorld and worldToScreen accurately', () => {
    const camera: CameraState = { x: 140, y: -60, zoom: 1.5 };
    const world = { x: 240, y: 180 };
    const screen = worldToScreen(world, camera);
    const back = screenToWorld(screen, camera);

    expect(back.x).toBeCloseTo(world.x, 6);
    expect(back.y).toBeCloseTo(world.y, 6);
  });

  it('keeps the world point under cursor stationary when zooming', () => {
    const camera: CameraState = { x: 50, y: 80, zoom: 1.0 };
    const cursor = { x: 420, y: 310 };
    const worldBefore = screenToWorld(cursor, camera);

    const zoomed = zoomAtScreenPoint(camera, cursor, 1.8);
    const worldAfter = screenToWorld(cursor, zoomed);

    expect(zoomed.zoom).toBe(1.8);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x, 6);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y, 6);
  });

  it('snaps coordinates to grid when enabled and leaves free coordinates when disabled', () => {
    expect(snapPointToGrid({ x: 35, y: 61 }, true, 24)).toEqual({ x: 24, y: 72 });
    expect(snapPointToGrid({ x: 35.4, y: 61.2 }, false, 24)).toEqual({ x: 35, y: 61 });
  });

  it('performs accurate port, node, edge, and marquee hit tests', () => {
    const n1 = createNodeFromCatalog('api-gateway', { x: 100, y: 100 }, { id: 'n1' });
    const n2 = createNodeFromCatalog('api-server', { x: 420, y: 100 }, { id: 'n2' });
    const edge = createEdge('n1', 'n2', { id: 'e1' });
    const graph = { nodes: [n1, n2], edges: [edge] };

    const ports1 = getNodePorts(n1);
    expect(hitTestPort(ports1.output, graph.nodes)?.port).toBe('out');
    expect(hitTestNode({ x: 100 + NODE_WIDTH / 2, y: 100 + NODE_HEIGHT / 2 }, graph.nodes)?.id).toBe('n1');

    const mid = evaluateCubicBezier(getEdgeBezierPoints(n1, n2), 0.5);
    expect(hitTestEdge(mid, graph)?.id).toBe('e1');
    expect(hitTestEdge({ x: 0, y: 900 }, graph)).toBeNull();

    const inside = getNodesInWorldRect({ x: 80, y: 80, width: 250, height: 150 }, graph.nodes);
    expect(inside).toEqual(['n1']);
  });

  it('computes a centered Fit-to-View camera bounding all nodes', () => {
    const n1 = createNodeFromCatalog('traffic-source', { x: 0, y: 0 }, { id: 'n1' });
    const n2 = createNodeFromCatalog('rdbms', { x: 900, y: 400 }, { id: 'n2' });
    const cam = computeFitToViewCamera([n1, n2], 1200, 700);

    expect(cam.zoom).toBeGreaterThanOrEqual(0.25);
    expect(cam.zoom).toBeLessThanOrEqual(1.15);

    const topLeftScreen = worldToScreen({ x: 0, y: 0 }, cam);
    const bottomRightScreen = worldToScreen({ x: 900 + NODE_WIDTH, y: 400 + NODE_HEIGHT }, cam);
    expect(topLeftScreen.x).toBeGreaterThan(0);
    expect(bottomRightScreen.x).toBeLessThan(1200);
  });
});
