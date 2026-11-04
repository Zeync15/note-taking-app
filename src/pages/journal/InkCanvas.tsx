import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { journal, useStore } from '@/lib/stores';
import type { InkPoint, Stroke } from '@/lib/types';
import { Trash } from '@/components/Icons';
import { bounds, drawStroke, INK_BOX, inkTools, pointInPolygon, round4, strokeHit, translate } from './ink';

type Mode =
  | { kind: 'draw'; stroke: Stroke }
  | { kind: 'erase'; kept: Stroke[] }
  | { kind: 'lasso'; poly: [number, number][] }
  | { kind: 'move'; sx: number; sy: number; dx: number; dy: number };

/**
 * Ink over a page's writing area. Only Apple Pencil (pointerType 'pen') draws,
 * plus Shift + mouse drag on a computer; fingers fall through to the page flip.
 */
export function InkCanvas({ day, live }: { day: string; live: boolean }) {
  useStore(journal);
  const strokes = journal.get(day).strokes;
  const wrapRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);
  // w × h is the ink box (h = w × INK_BOX) every stroke is measured in; cw × ch is the canvas's real size.
  const size = useRef({ w: 0, h: 0, cw: 0, ch: 0 });
  const mode = useRef<Mode | null>(null);
  const pid = useRef<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [, force] = useState(0);

  const paint = useCallback(() => {
    const cv = cvRef.current;
    const { w, h, cw, ch } = size.current;
    if (!cv || !w) return;
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, cw, ch);
    const m = mode.current;
    const list = m?.kind === 'erase' ? m.kept : strokes;
    list.forEach((s, i) => {
      if (m?.kind === 'move' && selected.includes(i)) drawStroke(ctx, translate(s, m.dx, m.dy), w, h, true);
      else drawStroke(ctx, s, w, h, true);
    });
    if (m?.kind === 'draw') drawStroke(ctx, m.stroke, w, h, false);
    if (m?.kind === 'lasso' && m.poly.length > 1) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = '#2B4C9B';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      m.poly.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
      ctx.stroke();
      ctx.restore();
    }
  }, [strokes, selected]);
  const paintRef = useRef(paint);
  paintRef.current = paint;

  // The writing area scrolls: the ink layer is two screens tall from the start,
  // and grows to keep half a screen of room below the lowest ink. Size the
  // canvas to it at device resolution.
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;
  const layout = useCallback(() => {
    const wrap = wrapRef.current;
    const cv = cvRef.current;
    const area = wrap?.parentElement;
    if (!wrap || !cv || !area) return;
    // Page-flip scales pages with transforms; use the layout size, not the visual one.
    const cw = area.clientWidth;
    const visible = area.clientHeight;
    if (!cw || !visible) return;
    // Strokes are measured in the journal's ink width (530 px × --k), not the page's own width.
    const k = parseFloat(getComputedStyle(area).getPropertyValue('--k'));
    const w = k > 0 ? 530 * k : cw;
    let lowest = 0;
    for (const s of strokesRef.current) for (const p of s.points) lowest = Math.max(lowest, p[1]);
    const ch = Math.ceil(Math.max(2 * visible, lowest * w * INK_BOX + visible / 2));
    if (w === size.current.w && cw === size.current.cw && ch === size.current.ch) return;
    const dpr = window.devicePixelRatio || 1;
    size.current = { w, h: w * INK_BOX, cw, ch };
    wrap.style.height = ch + 'px';
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    cv.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintRef.current();
    force((n) => n + 1);
  }, []);

  useEffect(() => {
    const area = wrapRef.current?.parentElement;
    if (!area) return;
    const ro = new ResizeObserver(layout);
    ro.observe(area);
    layout();
    return () => ro.disconnect();
  }, [layout]);
  useEffect(layout, [strokes, layout]);

  useEffect(paint, [paint]);

  // Drop the selection when the tool changes or the ink changes underneath it.
  useEffect(() => setSelected([]), [strokes.length]);
  useEffect(() => {
    let last = inkTools.get().tool;
    return inkTools.subscribe(() => {
      if (inkTools.get().tool !== last) setSelected([]);
      last = inkTools.get().tool;
    });
  }, []);

  // Keep the Pencil away from the page flip, scrolling and Safari's magnifier; fingers pass.
  useEffect(() => {
    const cv = cvRef.current;
    if (!cv || !live) return;
    const touch = (ev: TouchEvent) => {
      if (Array.from(ev.touches).some((t) => (t as Touch & { touchType?: string }).touchType === 'stylus')) {
        ev.stopPropagation();
        ev.preventDefault();
      }
    };
    const mouse = (ev: MouseEvent) => ev.shiftKey && ev.stopPropagation();
    cv.addEventListener('touchstart', touch, { passive: false });
    cv.addEventListener('touchmove', touch, { passive: false });
    cv.addEventListener('mousedown', mouse);
    return () => {
      cv.removeEventListener('touchstart', touch);
      cv.removeEventListener('touchmove', touch);
      cv.removeEventListener('mousedown', mouse);
    };
  }, [live]);

  const isInk = (ev: RPointerEvent) => ev.pointerType === 'pen' || (ev.pointerType === 'mouse' && ev.shiftKey);

  const pt = (ev: { clientX: number; clientY: number; pressure: number; pointerType: string }): InkPoint => {
    const r = cvRef.current!.getBoundingClientRect();
    // On-screen px to the ink box: the canvas may be drawn scaled (page-flip), and is wider than the box.
    const { w, cw } = size.current;
    const unit = (r.width * w) / cw;
    return [(ev.clientX - r.left) / unit, (ev.clientY - r.top) / (unit * INK_BOX), ev.pointerType === 'pen' ? ev.pressure || 0.5 : 0.5];
  };

  const selBox = selected.length ? bounds(selected.map((i) => strokes[i]).filter(Boolean)) : null;

  function down(ev: RPointerEvent<HTMLCanvasElement>) {
    if (!live || !isInk(ev)) return;
    ev.stopPropagation();
    ev.preventDefault();
    const { tool, color } = inkTools.get();
    inkTools.set({ activeDay: day });
    pid.current = ev.pointerId;
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {
      /* capture is best effort */
    }
    const p = pt(ev);
    if (tool === 'lasso') {
      const pad = 0.02;
      if (selBox && p[0] > selBox.x0 - pad && p[0] < selBox.x1 + pad && p[1] > selBox.y0 - pad && p[1] < selBox.y1 + pad) {
        mode.current = { kind: 'move', sx: p[0], sy: p[1], dx: 0, dy: 0 };
      } else {
        setSelected([]);
        mode.current = { kind: 'lasso', poly: [[p[0], p[1]]] };
      }
    } else if (tool === 'eraser') {
      mode.current = { kind: 'erase', kept: journal.get(day).strokes };
      erase(p);
    } else {
      mode.current = { kind: 'draw', stroke: { tool: tool === 'hl' ? 'hl' : 'pen', color, points: [p] } };
    }
    paint();
  }

  function erase(p: InkPoint) {
    const m = mode.current;
    if (m?.kind !== 'erase') return;
    const { w, h } = size.current;
    m.kept = m.kept.filter((s) => !strokeHit(s, p[0] * w, p[1] * h, 10 * (w / 520), w, h));
  }

  function move(ev: RPointerEvent<HTMLCanvasElement>) {
    const m = mode.current;
    if (!m || ev.pointerId !== pid.current) return;
    ev.stopPropagation();
    ev.preventDefault();
    const evs = ev.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const ce of evs.length ? evs : [ev.nativeEvent]) {
      const p = pt(ce);
      if (m.kind === 'draw') m.stroke.points.push(p);
      else if (m.kind === 'erase') erase(p);
      else if (m.kind === 'lasso') m.poly.push([p[0], p[1]]);
      else {
        m.dx = p[0] - m.sx;
        m.dy = p[1] - m.sy;
      }
    }
    paint();
  }

  function up(ev: RPointerEvent<HTMLCanvasElement>) {
    const m = mode.current;
    if (!m || ev.pointerId !== pid.current) return;
    mode.current = null;
    pid.current = null;
    // Read the store, not this render's props: strokes may have landed since.
    const current = journal.get(day).strokes;
    if (m.kind === 'draw') {
      const s = { ...m.stroke, points: m.stroke.points.map(([x, y, p]) => [round4(x), round4(y), Math.round(p * 100) / 100] as InkPoint) };
      journal.setStrokes(day, [...current, s]);
    } else if (m.kind === 'erase') {
      if (m.kept.length !== current.length) journal.setStrokes(day, m.kept);
      else paint();
    } else if (m.kind === 'lasso') {
      const poly = m.poly;
      const sel = poly.length > 2
        ? strokes.flatMap((s, i) => (s.points.filter(([x, y]) => pointInPolygon(x, y, poly)).length >= s.points.length * 0.6 ? [i] : []))
        : [];
      setSelected(sel);
      paint();
    } else if (m.dx || m.dy) {
      // Indices are unchanged, so the moved strokes stay selected.
      journal.setStrokes(day, strokes.map((s, i) => (selected.includes(i) ? translate(s, m.dx, m.dy) : s)));
    } else paint();
  }

  const { w, h, cw } = size.current;
  return (
    <div className="ink" ref={wrapRef}>
      <canvas ref={cvRef} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      {live && selBox && w > 0 && (
        <>
          <div className="ink-sel" style={{ left: selBox.x0 * w - 8, top: selBox.y0 * h - 8, width: (selBox.x1 - selBox.x0) * w + 16, height: (selBox.y1 - selBox.y0) * h + 16 }} />
          <button
            className="ink-del"
            type="button"
            aria-label="Delete selected ink"
            style={{ left: Math.min(selBox.x1 * w + 4, cw - 44), top: Math.max(selBox.y0 * h - 48, 0) }}
            onClick={() => {
              journal.setStrokes(day, strokes.filter((_, i) => !selected.includes(i)));
              setSelected([]);
            }}
          >
            <Trash size={20} />
          </button>
        </>
      )}
    </div>
  );
}
