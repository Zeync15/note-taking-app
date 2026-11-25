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

/**
 * Once an opening has played, the flying cover and what it flew over are taken away, and only then are the held end
 * states dropped, so no clip stays on the screen (turning the iPad would cut it). Taken away first and at once: dropped
 * first, the faded-out cover stood at full strength over the screen until React next drew, a frame on the iPad.
 */
function finish(anims: (Animation | null)[], off: () => void) {
  flushSync(off);
  anims.forEach((a) => a?.cancel());
}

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
 * Overview: the pie opens into the screen, 750 ms on MOVE_EASE. The overview shows through a circle that starts as
 * the pie and grows past the farthest corner, its pages rising from 90%; the pie swells to 130% and dissolves in the
 * first 300 ms; what it was opened from sinks to 96% and darkens. From the journal the circle grows out of the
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
      { el: screen.current, kf: [{ clipPath: `circle(${r0}px at ${o})`, transform: 'scale(.9)' }, { clipPath: `circle(${far}px at ${o})`, transform: 'none' }], duration: 750, easing: MOVE_EASE },
      { el: pieRef.current, kf: [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.3)' }], duration: 300, easing: 'cubic-bezier(.4,0,.6,1)' },
      { el: backRef.current, kf: [{ transform: 'none' }, { transform: 'scale(.96)' }], duration: 750, easing: MOVE_EASE },
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: 750, easing: MOVE_EASE },
    ];
  };

  useLayoutEffect(() => {
    const s = spot();
    if (!s) return;
    if (reducedMotion()) return fadeIn(screen.current);
    void run(steps(s), 750, false).then((anims) => {
      finish(anims, () => setOn(false));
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
    void run(steps(s), 750, true).then(() => then(true));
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

/**
 * The goals page's clip from 540 ms to `end`, sampled: uncovered right of the swinging cover's edge (540–1200 ms).
 * Sideways (`side`) the cover lies on the goal's card and its edge goes on past the spine over the list, then the desk
 * round the card comes in (1050–1440 ms). On one column the cover is the whole screen, so nothing is left to grow.
 */
function pageClip(b: DOMRect, W: number, H: number, P: number, side: boolean, end: number): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 0; i <= 60; i++) {
    const ms = 540 + (i * (end - 540)) / 60;
    const th = (120 * bez(0.45, 0, 0.25, 1, (ms - 540) / 660) * Math.PI) / 180;
    // the cover comes towards you as it lifts, so its edge reaches past its flat spot
    const raw = (b.width * Math.cos(th) * P) / (P - b.width * Math.sin(th));
    const edge = side ? Math.min(b.width, raw) : Math.max(0, Math.min(b.width, raw));
    const q = side ? bez(0.2, 0.8, 0.2, 1, (ms - 1050) / 390) : 0;
    const l = (v: number) => v * (1 - q);
    out.push({ offset: i / 60, clipPath: `inset(${l(b.top)}px ${l(W - b.right)}px ${l(H - b.bottom)}px ${Math.max(0, l(b.left + edge))}px round ${l(side ? 8 : 0)}px)` });
  }
  return out;
}

/**
 * Long term goals. 0–630 ms the cover lifts off the shelf and grows, changing shape on the way, into the page it opens
 * onto: the whole screen on one column (iPhone, iPad upright), the goal's card on the iPad sideways. 540–1200 ms it
 * swings open on its left edge (the screen's edge, or the gap between the list and the card) to 120°, fading from
 * upright on (940–1200 ms), and the page under it shows only where its edge has passed, already at its real size.
 * Sideways the desk round the card comes in last (1050–1440 ms), so it takes 1440 ms; on one column 1200 ms.
 * The X plays it backwards.
 */
export function useCoverMove(screen: RefObject<HTMLElement | null>, enabled: boolean) {
  const [on, setOn] = useState(() => enabled && !!shelfRects.goals && !reducedMotion());
  const backRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const swingRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);

  /** On one column the cover grows to the whole screen. */
  const big = () => new DOMRect(0, 0, window.innerWidth, window.innerHeight);

  /** The iPad sideways shows two columns: there the cover grows into the goal's card, the right-hand page. */
  const sidePage = () => {
    const el = screen.current;
    const page = el?.classList.contains('both') ? el.querySelector('.goal-page') : null;
    return page ? page.getBoundingClientRect() : null;
  };
  const length = () => (sidePage() ? 1440 : 1200);

  const steps = (s: DOMRect) => {
    const side = sidePage();
    const b = side ?? big();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const end = length();
    // sideways the cover is wide, so it swings with less perspective and never looms
    const P = b.width * (side ? 5 : 4);
    const book = bookRef.current;
    if (book) Object.assign(book.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
    return [
      { el: backRef.current, kf: [{ transform: 'none' }, { transform: 'scale(.96)' }], duration: 630, easing: MOVE_EASE },
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: 630, easing: MOVE_EASE },
      // it changes shape on the way, from the shelf's 3:4 to the screen's or the card's (the art is cropped to fit, never stretched)
      { el: book, kf: [{ transform: `translate(${s.left - b.left}px, ${s.top - b.top}px)`, width: `${s.width}px`, height: `${s.height}px` }, { transform: 'none', width: `${b.width}px`, height: `${b.height}px` }], duration: 630, easing: MOVE_EASE },
      { el: swingRef.current, kf: [{ transform: `perspective(${P}px) rotateY(0deg)` }, { transform: `perspective(${P}px) rotateY(-120deg)` }], delay: 540, duration: 660, easing: SWING },
      // from upright on it fades, so its plain inside never hangs over the page
      { el: fadeRef.current, kf: [{ opacity: 1 }, { opacity: 0 }], delay: 940, duration: 260 },
      // the page under the cover: hidden until the cover starts to lift, then uncovered behind its edge
      { el: screen.current, kf: [{ opacity: 0 }, { opacity: 1 }], duration: 540, easing: 'step-end' },
      { el: screen.current, kf: pageClip(b, W, H, P, !!side, end), delay: 540, duration: end - 540 },
    ];
  };

  useLayoutEffect(() => {
    if (!enabled || !shelfRects.goals) return;
    if (reducedMotion()) return fadeIn(screen.current);
    void run(steps(shelfRects.goals), length(), false).then((anims) => finish(anims, () => setOn(false)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The X: the cover swings shut over the page and shrinks back onto the shelf. */
  const close = (then: (moved: boolean) => void) => {
    const s = shelfRects.goals;
    if (!s || reducedMotion()) return then(false);
    flushSync(() => setOn(true));
    void run(steps(s), length(), true).then(() => then(true));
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
