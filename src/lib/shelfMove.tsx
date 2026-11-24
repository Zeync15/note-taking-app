import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import Library from '@/pages/Library';
import { LibraryGoals, LibraryPie } from '@/components/Covers';
import { MOVE_EASE, shelfRects } from '@/lib/viewport';
import { reducedMotion } from '@/lib/assets';

/*
 * Opening and closing the Overview and Long term goals (design canvas, "Opening and closing the overview" and
 * "Opening and closing long term goals"). While one plays, what the notebook was opened from is drawn behind it
 * and sinks back and darkens: the Library itself, or a still copy of the journal's screen.
 */

/** The journal's screen as it was when its overview button was tapped, and where that button sat. */
export const journalSnap: { el?: HTMLElement; scrolls?: [number, number, number][]; button?: DOMRect } = {};

/**
 * A still copy of the journal screen: its DOM cloned, the ink canvases redrawn into the copy, and where any part was
 * scrolled, so the overview can open over it and close back onto it without a second live journal.
 */
export function snapJournal(root: Element, button: Element) {
  const el = root.cloneNode(true) as HTMLElement;
  const from = root.querySelectorAll('canvas');
  const to = el.querySelectorAll('canvas');
  from.forEach((c, i) => {
    if (!c.width || !c.height) return;
    to[i].width = c.width;
    to[i].height = c.height;
    to[i].getContext('2d')?.drawImage(c, 0, 0);
  });
  const scrolls: [number, number, number][] = [];
  root.querySelectorAll('*').forEach((n, i) => {
    if (n.scrollTop || n.scrollLeft) scrolls.push([i, n.scrollTop, n.scrollLeft]);
  });
  journalSnap.el = el;
  journalSnap.scrolls = scrolls;
  journalSnap.button = button.getBoundingClientRect();
}

type Step = { el: Element | null | undefined; kf: Keyframe[]; delay?: number; duration: number; easing?: string };

/** The same curve run backwards: cubic-bezier(a,b,c,d) becomes (1-c,1-d,1-a,1-b). */
function mirror(e: string) {
  if (e === 'step-end') return 'step-start';
  if (e === 'step-start') return 'step-end';
  const m = e.match(/cubic-bezier\(([^)]*)\)/);
  if (!m) return e;
  const [a, b, c, d] = m[1].split(',').map(Number);
  return `cubic-bezier(${1 - c},${1 - d},${1 - a},${1 - b})`;
}

/**
 * Plays a timeline forwards, or exactly backwards. Backwards is played forwards with each step's keyframes, curve and
 * delay mirrored, not with direction: 'reverse' (Chrome's compositor drew a reversed clip-path animation wrongly).
 */
function run(steps: Step[], total: number, back: boolean) {
  return Promise.all(
    steps.map(({ el, kf, delay = 0, duration, easing = 'linear' }) => {
      if (!el) return Promise.resolve(null);
      const k = back ? kf.slice().reverse().map((f) => (f.offset == null ? f : { ...f, offset: 1 - f.offset })) : kf;
      const a = el.animate(k, { duration, easing: back ? mirror(easing) : easing, delay: back ? total - delay - duration : delay, fill: 'both' });
      return a.finished.then(
        () => a,
        () => a,
      );
    }),
  );
}

function bez(x1: number, y1: number, x2: number, y2: number, x: number) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const cx = (u: number) => 3 * x1 * u * (1 - u) * (1 - u) + 3 * x2 * u * u * (1 - u) + u * u * u;
  const cy = (u: number) => 3 * y1 * u * (1 - u) * (1 - u) + 3 * y2 * u * u * (1 - u) + u * u * u;
  let lo = 0;
  let hi = 1;
  let u = x;
  for (let i = 0; i < 30; i++) {
    u = (lo + hi) / 2;
    if (cx(u) < x) lo = u;
    else hi = u;
  }
  return cy(u);
}

const SWING = 'cubic-bezier(.45,0,.25,1)';
const FADE_MS = 200;

/** A short fade in place of the move, with Reduce Motion on. */
function fadeIn(el: Element | null) {
  el?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease' });
}

/** Once an opening has played, its held end states are dropped, so no clip stays on the screen (turning the iPad would cut it). */
const drop = (anims: (Animation | null)[]) => anims.forEach((a) => a?.cancel());

/** The journal's still copy, put back as it was (its scroll positions are lost in a clone, so they are set again). */
function JournalStill() {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const h = host.current;
    const el = journalSnap.el;
    if (!h || !el) return;
    h.appendChild(el);
    const all = el.querySelectorAll('*');
    journalSnap.scrolls?.forEach(([i, top, left]) => {
      all[i]?.scrollTo(left, top);
    });
    return () => {
      el.remove();
    };
  }, []);
  return <div className="still" ref={host} />;
}

/** What the notebook was opened from, sinking back and darkening; `hide` empties the notebook's spot on the shelf. */
function Backdrop({ from, hide, backRef, dimRef }: { from: 'library' | 'journal'; hide: 'overview' | 'goals'; backRef: RefObject<HTMLDivElement | null>; dimRef: RefObject<HTMLDivElement | null> }) {
  return (
    <>
      <div className={'shelf-back hide-' + hide} ref={backRef} aria-hidden="true" inert>
        {from === 'library' ? <Library /> : <JournalStill />}
      </div>
      <div className="shelf-dim" ref={dimRef} />
    </>
  );
}

/**
 * Overview: the pie opens into the screen, 500 ms on MOVE_EASE. The overview shows through a circle that starts as
 * the pie and grows past the farthest corner, its pages rising from 90%; the pie swells to 130% and dissolves in the
 * first 200 ms; what it was opened from sinks to 96% and darkens. From the journal the circle grows out of the
 * journal's overview button instead. The X plays it backwards.
 */
export function usePieMove(screen: RefObject<HTMLElement | null>, from: 'library' | 'journal' | null) {
  const spot = () => (from === 'library' ? shelfRects.overview : from === 'journal' && journalSnap.el ? journalSnap.button : undefined);
  const [on, setOn] = useState(() => !!spot() && !reducedMotion());
  const backRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const pieRef = useRef<HTMLDivElement>(null);

  const steps = (s: DOMRect) => {
    const x = s.left + s.width / 2;
    const y = s.top + s.height / 2;
    const r0 = s.width / 2;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y));
    const o = `${x}px ${y}px`;
    if (screen.current) screen.current.style.transformOrigin = o;
    if (backRef.current) backRef.current.style.transformOrigin = o;
    return [
      { el: screen.current, kf: [{ clipPath: `circle(${r0}px at ${o})`, transform: 'scale(.9)' }, { clipPath: `circle(${far}px at ${o})`, transform: 'none' }], duration: 500, easing: MOVE_EASE },
      { el: pieRef.current, kf: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.3)' }], duration: 200, easing: 'cubic-bezier(.4,0,.6,1)' },
      { el: backRef.current, kf: [{ transform: 'none' }, { transform: 'scale(.96)' }], duration: 500, easing: MOVE_EASE },
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: 500, easing: MOVE_EASE },
    ];
  };

  useLayoutEffect(() => {
    const s = spot();
    if (!s) return;
    if (reducedMotion()) return fadeIn(screen.current);
    void run(steps(s), 500, false).then((anims) => {
      setOn(false);
      drop(anims);
      if (screen.current) screen.current.style.transformOrigin = '';
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The X: shrink back into the pie (or the journal's button), then show what it was opened from; `then(false)` when nothing moved. */
  const close = (then: (moved: boolean) => void) => {
    const s = spot();
    if (!s || reducedMotion()) return then(false);
    // the layer goes up and its animations start in the same frame, so nothing shows unstyled
    flushSync(() => setOn(true));
    void run(steps(s), 500, true).then(() => then(true));
  };

  const s = on ? spot() : undefined;
  const layer = s && from && (
    <>
      <Backdrop from={from} hide="overview" backRef={backRef} dimRef={dimRef} />
      {from === 'library' && (
        <div className="fly-pie" ref={pieRef} aria-hidden="true" style={{ left: s.left, top: s.top, width: s.width, height: s.height }}>
          <LibraryPie />
        </div>
      )}
    </>
  );
  return { layer, close, moving: !!layer };
}

/** The goals page's clip, 360–960 ms, sampled: uncovered right of the swinging cover's edge (360–800), grown to the screen (700–960). */
function pageClip(b: DOMRect, W: number, H: number, P: number): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 0; i <= 60; i++) {
    const ms = 360 + i * 10;
    const th = (120 * bez(0.45, 0, 0.25, 1, (ms - 360) / 440) * Math.PI) / 180;
    // the cover comes towards you as it lifts, so its edge reaches past its flat spot
    const edge = Math.max(0, Math.min(b.width, (b.width * Math.cos(th) * P) / (P - b.width * Math.sin(th))));
    const q = bez(0.2, 0.8, 0.2, 1, (ms - 700) / 260);
    const l = (v: number) => v * (1 - q);
    out.push({ offset: i / 60, clipPath: `inset(${l(b.top)}px ${l(W - b.right)}px ${l(H - b.bottom)}px ${l(b.left + edge)}px round ${l(14)}px)` });
  }
  return out;
}

/**
 * Long term goals, 960 ms: 0–420 ms the cover lifts off the shelf and grows to the biggest it can be with 32 clear all
 * round; 360–800 ms it swings open on its left edge to 120° (fading 680–800 ms), uncovering the page under it only
 * where its edge has passed; 700–960 ms the page grows from the cover's size to the screen. The X plays it backwards.
 */
export function useCoverMove(screen: RefObject<HTMLElement | null>, enabled: boolean) {
  const [on, setOn] = useState(() => enabled && !!shelfRects.goals && !reducedMotion());
  const backRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const swingRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);

  const big = () => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const h = Math.min(H - 64, ((W - 64) * 4) / 3);
    const w = (h * 3) / 4;
    return new DOMRect((W - w) / 2, (H - h) / 2, w, h);
  };

  const steps = (s: DOMRect) => {
    const b = big();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const P = b.width * 3.2;
    return [
      { el: backRef.current, kf: [{ transform: 'none' }, { transform: 'scale(.96)' }], duration: 420, easing: MOVE_EASE },
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: 420, easing: MOVE_EASE },
      // the cover is drawn at its big size and starts scaled down onto the shelf, so it stays sharp
      { el: bookRef.current, kf: [{ transform: `translate(${s.left - b.left}px, ${s.top - b.top}px) scale(${s.width / b.width})` }, { transform: 'none' }], duration: 420, easing: MOVE_EASE },
      { el: swingRef.current, kf: [{ transform: `perspective(${P}px) rotateY(0deg)` }, { transform: `perspective(${P}px) rotateY(-120deg)` }], delay: 360, duration: 440, easing: SWING },
      { el: fadeRef.current, kf: [{ opacity: 1 }, { opacity: 0 }], delay: 680, duration: 120 },
      // the page under the cover: hidden until the cover starts to lift, then uncovered behind its edge, then grown
      { el: screen.current, kf: [{ opacity: 0 }, { opacity: 1 }], duration: 360, easing: 'step-end' },
      { el: screen.current, kf: pageClip(b, W, H, P), delay: 360, duration: 600 },
    ];
  };

  useLayoutEffect(() => {
    if (!enabled || !shelfRects.goals) return;
    if (reducedMotion()) return fadeIn(screen.current);
    void run(steps(shelfRects.goals), 960, false).then((anims) => {
      setOn(false);
      drop(anims);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The X: the page shrinks to the cover, the cover swings shut over it and shrinks back onto the shelf. */
  const close = (then: (moved: boolean) => void) => {
    const s = shelfRects.goals;
    if (!s || reducedMotion()) return then(false);
    flushSync(() => setOn(true));
    void run(steps(s), 960, true).then(() => then(true));
  };

  const b = on && shelfRects.goals ? big() : null;
  const layer = b && (
    <>
      <Backdrop from="library" hide="goals" backRef={backRef} dimRef={dimRef} />
      <div className="fly-book" ref={bookRef} aria-hidden="true" style={{ left: b.left, top: b.top, width: b.width, height: b.height }}>
        <div className="fly-fade" ref={fadeRef}>
          <div className="fly-swing" ref={swingRef}>
            <div className="fly-front">
              <LibraryGoals />
            </div>
            <div className="fly-back" />
          </div>
        </div>
      </div>
    </>
  );
  return { layer, close, moving: !!layer };
}
