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

export type Step = { el: Element | null | undefined; kf: Keyframe[]; delay?: number; duration: number; easing?: string };

/** The journal's page-turn curve: every opening's main move and its pages turning (design canvas, 27 November 2026). */
export const TURN_EASE = 'cubic-bezier(.35,.1,.2,1)';

/** The same curve run backwards: cubic-bezier(a,b,c,d) becomes (1-c,1-d,1-a,1-b). */
function mirror(e: string) {
  if (e === 'step-end') return 'step-start';
  if (e === 'step-start') return 'step-end';
  const m = e.match(/cubic-bezier\(([^)]*)\)/);
  if (!m) return e;
  const [a, b, c, d] = m[1].split(',').map(Number);
  return `cubic-bezier(${1 - c},${1 - d},${1 - a},${1 - b})`;
}

/** Keyframes played backwards: reversed in order and time, each segment keeping its own curve, mirrored. */
function backwards(kf: Keyframe[]) {
  const n = kf.length - 1;
  return kf.map((_, j) => {
    const f = kf[n - j];
    const before = kf[n - j - 1];
    const out: Keyframe = { ...f, easing: before?.easing ? mirror(before.easing) : 'linear' };
    if (f.offset != null) out.offset = 1 - f.offset;
    return out;
  });
}

/**
 * Plays a timeline forwards, or exactly backwards. Backwards is played forwards with each step's keyframes, curve and
 * delay mirrored, not with direction: 'reverse' (Chrome's compositor drew a reversed clip-path animation wrongly).
 */
export function run(steps: Step[], total: number, back: boolean) {
  return Promise.all(
    steps.map(({ el, kf, delay = 0, duration, easing = 'linear' }) => {
      if (!el) return Promise.resolve(null);
      const k = back ? backwards(kf) : kf;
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

/** How far through its turn (0 to 1) a sheet turning to 120° on TURN_EASE stands upright: three quarters of the angle. */
const UPRIGHT = (() => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (bez(0.35, 0.1, 0.2, 1, m) < 0.75) lo = m;
    else hi = m;
  }
  return lo;
})();

/** Every opening's main move and each page turning after it: one 850 ms turn, as the journal's cover and leaves. */
const TURN_MS = 850;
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
 * Overview (design canvas, "Opening and closing the overview": the journal's rhythm, 27 November 2026), 1640 ms.
 * 0–450 ms the pie flies from its shelf spot to the middle of the screen, growing to 120%, while the Library sinks to
 * 96% and darkens. As it lands (510–1360 ms) the overview opens out of it through a circle that grows past the farthest
 * corner, its pages rising from 90%, while the pie swells to 130% and dissolves (510–810 ms). Then the three periods
 * before turn past, the oldest first, from 600, 695 and 790 ms, 850 ms each: the `.riffle-leaf` pages the overview
 * draws while this plays, each `data-turn` its start after the landing. From the journal there is no flight: the circle
 * grows out of its overview button at once and the journal sinks with it, so it all starts 510 ms sooner (1130 ms).
 * The X plays it exactly backwards. `ready`: the overview has laid out its book, so its turning pages are drawn.
 */
export function usePieMove(screen: RefObject<HTMLElement | null>, from: 'library' | 'journal' | null, ready: boolean) {
  const spot = () => (from === 'library' ? shelfRects.overview : from === 'journal' && journalSnap.el ? journalSnap.button : undefined);
  const [on, setOn] = useState(() => !!spot() && !reducedMotion());
  const backRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const pieRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  /** When the circle starts opening: as the pie lands, or at once from the journal. */
  const landed = () => (from === 'library' ? 510 : 0);
  const length = () => landed() + 1130;

  const steps = (s: DOMRect): Step[] => {
    const lib = from === 'library';
    const s0 = landed();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const sx = s.left + s.width / 2;
    const sy = s.top + s.height / 2;
    // from the Library the circle opens out of the pie in the middle of the screen; from the journal, out of the button
    const x = lib ? W / 2 : sx;
    const y = lib ? H / 2 : sy;
    const r0 = (s.width / 2) * (lib ? 1.2 : 1);
    const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y));
    const o = `${x}px ${y}px`;
    if (screen.current) screen.current.style.transformOrigin = o;
    if (backRef.current) backRef.current.style.transformOrigin = o;
    const fly = (k: number) => `translate(${x - sx}px, ${y - sy}px) scale(${k})`;
    const leaves = Array.from(screen.current?.querySelectorAll<HTMLElement>('.riffle-leaf') ?? []);
    const out: Step[] = [
      { el: backRef.current, kf: [{ transform: 'none' }, { transform: 'scale(.96)' }], duration: lib ? 450 : TURN_MS, easing: lib ? MOVE_EASE : TURN_EASE },
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: lib ? 450 : TURN_MS, easing: lib ? MOVE_EASE : TURN_EASE },
      // the overview opening out of the pie, its pages rising from 90%
      { el: screen.current, kf: [{ clipPath: `circle(${r0}px at ${o})`, transform: 'scale(.9)' }, { clipPath: `circle(${far}px at ${o})`, transform: 'none' }], delay: s0, duration: TURN_MS, easing: TURN_EASE },
      // the periods before, turning past about the spine (sideways) or the page's left edge, gone once past upright
      ...leaves.map((el) => {
        const p = `perspective(${Math.round(8 * el.offsetWidth)}px)`;
        return { el, kf: [{ transform: `${p} rotateY(0deg)` }, { transform: `${p} rotateY(-180deg)` }], delay: s0 + Number(el.dataset.turn), duration: TURN_MS, easing: TURN_EASE };
      }),
    ];
    if (lib) {
      out.push(
        // the overview is hidden until the pie lands
        { el: screen.current, kf: [{ opacity: 0 }, { opacity: 1 }], duration: s0, easing: 'step-end' },
        // the pie flies to the middle, growing to 120%, then swells to 130% of that as it dissolves
        {
          el: pieRef.current,
          kf: [
            { transform: 'none', offset: 0, easing: MOVE_EASE },
            { transform: fly(1.2), offset: 450 / 810 },
            { transform: fly(1.2), offset: 510 / 810, easing: MOVE_EASE },
            { transform: fly(1.56), offset: 1 },
          ],
          duration: 810,
        },
        { el: pieRef.current, kf: [{ opacity: 1 }, { opacity: 0 }], delay: s0, duration: 300, easing: 'cubic-bezier(.4,0,.6,1)' },
      );
    }
    return out;
  };

  // Starts once the overview's book is laid out (the same frame, before anything is painted), so its pages can turn.
  useLayoutEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    const s = spot();
    if (!s) return;
    if (reducedMotion()) return fadeIn(screen.current);
    void run(steps(s), length(), false).then((anims) => {
      finish(anims, () => setOn(false));
      if (screen.current) screen.current.style.transformOrigin = '';
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  /** The X: shrink back into the pie (or the journal's button), then show what it was opened from; `then(false)` when nothing moved. */
  const close = (then: (moved: boolean) => void) => {
    const s = spot();
    if (!s || reducedMotion()) return then(false);
    // the layer (and the pages that turn back) go up and its animations start in the same frame, so nothing shows unstyled
    flushSync(() => setOn(true));
    void run(steps(s), length(), true).then(() => then(true));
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

/** Long term goals: the cover from 510 ms, then the three leaves under it, the bottom one last. */
const GOALS_SHEETS = [510, 600, 695, 790];
const GOALS_MS = 1640;

/**
 * The goals page's clip from 510 ms to the end, sampled: uncovered right of the last leaf's edge as it swings (790–1640
 * ms), everything before it lying under the cover and the leaves. Sideways (`side`) the sheets lie on the goal's card
 * and their edge goes on past the spine over the list, then the desk round the card comes in (1250–1640 ms). On one
 * column the sheets are the whole screen, so nothing is left to grow.
 */
function pageClip(b: DOMRect, W: number, H: number, P: number, side: boolean): Keyframe[] {
  const out: Keyframe[] = [];
  const last = GOALS_SHEETS[GOALS_SHEETS.length - 1];
  for (let i = 0; i <= 60; i++) {
    const ms = 510 + (i * (GOALS_MS - 510)) / 60;
    const th = (120 * bez(0.35, 0.1, 0.2, 1, (ms - last) / TURN_MS) * Math.PI) / 180;
    // the leaf comes towards you as it lifts, so its edge reaches past its flat spot
    const raw = (b.width * Math.cos(th) * P) / (P - b.width * Math.sin(th));
    const edge = side ? Math.min(b.width, raw) : Math.max(0, Math.min(b.width, raw));
    const q = side ? bez(0.2, 0.8, 0.2, 1, (ms - 1250) / 390) : 0;
    const l = (v: number) => v * (1 - q);
    out.push({ offset: i / 60, clipPath: `inset(${l(b.top)}px ${l(W - b.right)}px ${l(H - b.bottom)}px ${Math.max(0, l(b.left + edge))}px round ${l(side ? 8 : 0)}px)` });
  }
  return out;
}

/**
 * Long term goals (design canvas, "Opening and closing long term goals": the journal's rhythm, 27 November 2026),
 * 1640 ms at every size. 0–450 ms the cover lifts off the shelf and grows, changing shape on the way, into the page it
 * opens onto: the whole screen on one column (iPhone, iPad upright), the goal's card on the iPad sideways. As it lands
 * (510–1360 ms) it swings open on its left edge (the screen's edge, or the gap between the list and the card) to 120°,
 * and three plain leaves under it follow from 600, 695 and 790 ms, 850 ms each; every sheet fades from upright on. The
 * page under them shows only where the last leaf's edge has passed, already at its real size; sideways the desk round
 * the card comes in last (1250–1640 ms). The X plays it backwards.
 */
export function useCoverMove(screen: RefObject<HTMLElement | null>, enabled: boolean) {
  const [on, setOn] = useState(() => enabled && !!shelfRects.goals && !reducedMotion());
  const backRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  // the cover first, then the leaves under it, top to bottom (GOALS_SHEETS's order)
  const swingRefs = useRef<(HTMLDivElement | null)[]>([]);
  const fadeRefs = useRef<(HTMLDivElement | null)[]>([]);

  /** On one column the cover grows to the whole screen. */
  const big = () => new DOMRect(0, 0, window.innerWidth, window.innerHeight);

  /** The iPad sideways shows two columns: there the cover grows into the goal's card, the right-hand page. */
  const sidePage = () => {
    const el = screen.current;
    const page = el?.classList.contains('both') ? el.querySelector('.goal-page') : null;
    return page ? page.getBoundingClientRect() : null;
  };
  const steps = (s: DOMRect): Step[] => {
    const side = sidePage();
    const b = side ?? big();
    const W = window.innerWidth;
    const H = window.innerHeight;
    // sideways the sheets are wide, so they swing with less perspective and never loom
    const P = b.width * (side ? 5 : 4);
    const book = bookRef.current;
    if (book) Object.assign(book.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
    const up = UPRIGHT * TURN_MS;
    return [
      { el: backRef.current, kf: [{ transform: 'none' }, { transform: 'scale(.96)' }], duration: 450, easing: MOVE_EASE },
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: 450, easing: MOVE_EASE },
      // it changes shape on the way, from the shelf's 3:4 to the screen's or the card's (the art is cropped to fit, never stretched)
      { el: book, kf: [{ transform: `translate(${s.left - b.left}px, ${s.top - b.top}px)`, width: `${s.width}px`, height: `${s.height}px` }, { transform: 'none', width: `${b.width}px`, height: `${b.height}px` }], duration: 450, easing: MOVE_EASE },
      // the cover, then each leaf: one 850 ms swing to 120°, fading from upright on so its plain inside never hangs over the page
      ...GOALS_SHEETS.flatMap((start, i) => [
        { el: swingRefs.current[i], kf: [{ transform: `perspective(${P}px) rotateY(0deg)` }, { transform: `perspective(${P}px) rotateY(-120deg)` }], delay: start, duration: TURN_MS, easing: TURN_EASE },
        { el: fadeRefs.current[i], kf: [{ opacity: 1 }, { opacity: 0 }], delay: start + up, duration: TURN_MS - up },
      ]),
      // the page under the sheets: hidden until the cover starts to lift, then uncovered behind the last leaf's edge
      { el: screen.current, kf: [{ opacity: 0 }, { opacity: 1 }], duration: 510, easing: 'step-end' },
      { el: screen.current, kf: pageClip(b, W, H, P, !!side), delay: 510, duration: GOALS_MS - 510 },
    ];
  };

  useLayoutEffect(() => {
    if (!enabled || !shelfRects.goals) return;
    if (reducedMotion()) return fadeIn(screen.current);
    void run(steps(shelfRects.goals), GOALS_MS, false).then((anims) => finish(anims, () => setOn(false)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The X: the leaves and the cover swing shut over the page and it shrinks back onto the shelf. */
  const close = (then: (moved: boolean) => void) => {
    const s = shelfRects.goals;
    if (!s || reducedMotion()) return then(false);
    flushSync(() => setOn(true));
    void run(steps(s), GOALS_MS, true).then(() => then(true));
  };

  const b = on && shelfRects.goals ? big() : null;
  // drawn bottom first: the leaves under the cover, then the cover on top
  const sheets = GOALS_SHEETS.map((_, i) => i).reverse();
  const layer = b && (
    <>
      <Backdrop from="library" hide="goals" backRef={backRef} dimRef={dimRef} />
      <div className="fly-book" ref={bookRef} aria-hidden="true" style={{ left: b.left, top: b.top, width: b.width, height: b.height }}>
        {sheets.map((i) => (
          <div
            key={i}
            className="fly-fade"
            ref={(el) => {
              fadeRefs.current[i] = el;
            }}
          >
            <div
              className="fly-swing"
              ref={(el) => {
                swingRefs.current[i] = el;
              }}
            >
              {i === 0 ? (
                <div className="fly-front">
                  <LibraryGoals />
                </div>
              ) : (
                <div className={'fly-leaf' + (i === 2 ? ' shade' : '')} />
              )}
              <div className="fly-back" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
  return { layer, close, moving: !!layer };
}
