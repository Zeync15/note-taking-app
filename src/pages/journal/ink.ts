import { getStroke } from 'perfect-freehand';
import { useSyncExternalStore } from 'react';
import type { InkPoint, Stroke } from '@/lib/types';

export type InkTool = 'pen' | 'hl' | 'eraser' | 'lasso';

// ─── toolbar state shared by every page ──────────────────────────────────────
let state = { tool: 'pen' as InkTool, color: '#111111', activeDay: null as string | null };
const listeners = new Set<() => void>();

export const inkTools = {
  get: () => state,
  set(patch: Partial<typeof state>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export function useInkTools() {
  return useSyncExternalStore(inkTools.subscribe, inkTools.get);
}

// ─── geometry ─────────────────────────────────────────────────────────────────
/** Stroke widths follow the page width so ink looks the same at any size. */
export const inkScale = (w: number) => w / 520;

/**
 * Ink is stored as fractions of a unit half as wide as the page (x runs 0 to 2
 * across the full width, the span of the two pages a day used to have) and of a
 * box INK_BOX units tall, not of the area's real height: pages get shorter or
 * taller with the screen, and handwriting must keep its shape (and its place on
 * the width-scaled lines) when they do. 1.05 was the writing area's shape on the
 * old 530 : 660 page, kept so older ink stays where it was.
 */
export const INK_BOX = 1.05;

export const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

export function pointInPolygon(x: number, y: number, poly: [number, number][]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Does the stroke pass within r px of (x, y)? Coordinates in px. */
export function strokeHit(s: Stroke, x: number, y: number, r: number, w: number, h: number) {
  const p = s.points;
  if (p.length === 1) return Math.hypot(p[0][0] * w - x, p[0][1] * h - y) <= r;
  for (let i = 1; i < p.length; i++) {
    if (segDist(x, y, p[i - 1][0] * w, p[i - 1][1] * h, p[i][0] * w, p[i][1] * h) <= r) return true;
  }
  return false;
}

export function bounds(strokes: Stroke[]) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of strokes)
    for (const [x, y] of s.points) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  return { x0, y0, x1, y1 };
}

export function translate(s: Stroke, dx: number, dy: number): Stroke {
  return { ...s, points: s.points.map(([x, y, p]) => [round4(x + dx), round4(y + dy), p] as InkPoint) };
}

// ─── drawing ──────────────────────────────────────────────────────────────────
function outlinePath(pts: number[][]) {
  const path = new Path2D();
  if (!pts.length) return path;
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  path.closePath();
  return path;
}

export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number, last = false) {
  const k = inkScale(w);
  const hl = s.tool === 'hl';
  const outline = getStroke(
    s.points.map(([x, y, p]) => [x * w, y * h, p]),
    hl
      ? { size: 16 * k, thinning: 0, smoothing: 0.5, streamline: 0.5, simulatePressure: false, last }
      : { size: 3.9 * k, thinning: 0.6, smoothing: 0.5, streamline: 0.35, simulatePressure: false, last },
  );
  ctx.save();
  ctx.fillStyle = s.color;
  if (hl) ctx.globalAlpha = 0.32;
  ctx.fill(outlinePath(outline));
  ctx.restore();
}
