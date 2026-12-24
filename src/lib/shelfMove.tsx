import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import Library from '@/pages/Library';
import { LibraryGoals, LibraryPie, LibraryRecipes } from '@/components/Covers';
import { MOVE_EASE, shelfRects } from '@/lib/viewport';
import { reducedMotion } from '@/lib/assets';

/*
 * Opening and closing the Overview, Long term goals and Recipes (design canvas, "Opening and closing the overview",
 * "Opening and closing long term goals" and "Opening and closing recipes"). While one plays, what the notebook was opened from is drawn behind it
 * and darkens where it is, without shrinking (3 December 2026): the Library itself, or a still copy of the journal's
 * screen.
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

/**
 * The overview's circle: 1130 ms, so with the pie's 510 ms flight the opening keeps the 1640 ms it had when pages
 * turned past (3 December 2026).
 */
const CIRCLE_MS = 1130;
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

/** What the notebook was opened from, darkening where it is; `hide` empties the notebook's spot on the shelf. */
function Backdrop({ from, hide, dimRef }: { from: 'library' | 'journal'; hide: 'overview' | 'goals' | 'recipes'; dimRef: RefObject<HTMLDivElement | null> }) {
  return (
    <>
      <div className={'shelf-back hide-' + hide} aria-hidden="true" inert>
        {from === 'library' ? <Library /> : <JournalStill />}
      </div>
      <div className="shelf-dim" ref={dimRef} />
    </>
  );
}

/**
 * Overview (design canvas, "Opening and closing the overview", 3 December 2026), 1640 ms. 0–450 ms the pie flies
 * from its shelf spot to the middle of the screen, growing to 120%, while the Library darkens where it is (it no
 * longer sinks back). As it lands (510–1640 ms) the overview opens out of it through a circle that grows past the
 * farthest corner, its pages rising from 90%, while the pie swells to 130% and dissolves (510–810 ms). No pages turn
 * past (they did until 3 December 2026). From the journal there is no flight: the circle grows out of its overview
 * button at once and the journal darkens with it, so it all starts 510 ms sooner (1130 ms). The X plays it exactly
 * backwards. `ready`: the overview has laid out its book.
 */
export function usePieMove(screen: RefObject<HTMLElement | null>, from: 'library' | 'journal' | null, ready: boolean) {
  const spot = () => (from === 'library' ? shelfRects.overview : from === 'journal' && journalSnap.el ? journalSnap.button : undefined);
  const [on, setOn] = useState(() => !!spot() && !reducedMotion());
  const dimRef = useRef<HTMLDivElement>(null);
  const pieRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  /** When the circle starts opening: as the pie lands, or at once from the journal. */
  const landed = () => (from === 'library' ? 510 : 0);
  const length = () => landed() + CIRCLE_MS;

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
    const fly = (k: number) => `translate(${x - sx}px, ${y - sy}px) scale(${k})`;
    const out: Step[] = [
      // what it was opened from darkens where it is; it doesn't shrink
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: lib ? 450 : CIRCLE_MS, easing: lib ? MOVE_EASE : TURN_EASE },
      // the overview opening out of the pie, its pages rising from 90%
      { el: screen.current, kf: [{ clipPath: `circle(${r0}px at ${o})`, transform: 'scale(.9)' }, { clipPath: `circle(${far}px at ${o})`, transform: 'none' }], delay: s0, duration: CIRCLE_MS, easing: TURN_EASE },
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
      <Backdrop from={from} hide="overview" dimRef={dimRef} />
      {from === 'library' && (
        <div className="fly-pie" ref={pieRef} aria-hidden="true" style={{ left: s.left, top: s.top, width: s.width, height: s.height }}>
          <LibraryPie />
        </div>
      )}
    </>
  );
  return { layer, close, moving: !!layer };
}
/** Long term goals: 1640 ms at every size. The cover lands in the middle at 510 ms, then its rectangle grows to the end. */
const GOALS_MS = 1640;
const LANDED = 510;
const GROW_MS = GOALS_MS - LANDED;
/** How much the cover grows on its way to the middle of the screen. */
const LIFT = 1.2;
const SOFT_EASE = 'cubic-bezier(.4,0,.6,1)';

/**
 * The goals screen's clip while the rectangle grows, sampled. The screen is scaled too, and a clip is scaled with its
 * element, so the clip is drawn in the screen's own (unscaled) terms: the rectangle divided by the scale at that moment.
 */
function screenClip(W: number, H: number, lw: number, lh: number, fromScale: number, radius: number): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 0; i <= 40; i++) {
    const e = bez(0.35, 0.1, 0.2, 1, i / 40);
    const k = fromScale + (1 - fromScale) * e;
    const w = (lw + (W - lw) * e) / k;
    const h = (lh + (H - lh) * e) / k;
    const x = Math.max(0, (W - w) / 2);
    const y = Math.max(0, (H - h) / 2);
    out.push({ offset: i / 40, clipPath: `inset(${y}px ${x}px ${y}px ${x}px round ${(radius * LIFT * (1 - e)) / k}px)` });
  }
  return out;
}

/**
 * Long term goals (design canvas, "Opening and closing long term goals", option A, approved 3 December 2026), 1640 ms
 * at every size. 0–450 ms the cover lifts off the shelf and flies to the middle of the screen, growing to 120% and
 * keeping its 3:4 shape, while the Library darkens where it is. As it lands, the cover's own rectangle grows into the
 * whole screen (510–1640 ms, on the page-turn curve), its corners squaring off, and everything in it grows with it: the
 * cover's picture fades out (510–910 ms) as the goals screen fades in, both scaled evenly to fill the rectangle. The
 * cover is only ever moved and scaled, never resized (resizing it every frame is what made it shake on the iPhone).
 * The X plays it exactly backwards.
 *
 * The cover's corners are 14 round on the shelf, 10 on the iPhone's smaller covers, and the rectangle starts from the
 * same corners. (Recipes opened this way too until it became a pot, 24 December 2026: see usePotMove.)
 */
export function useCoverMove(screen: RefObject<HTMLElement | null>, enabled: boolean) {
  const Cover = LibraryGoals;
  const face = '.goals-cover';
  const which = 'goals';
  const [on, setOn] = useState(() => enabled && !!shelfRects[which] && !reducedMotion());
  const dimRef = useRef<HTMLDivElement>(null);
  // the cover in flight (it stays where it landed, under the screen, as its shadow fades)
  const coverRef = useRef<HTMLDivElement>(null);
  // the growing rectangle, and the cover's picture inside it
  const windowRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);

  const steps = (s: DOMRect): Step[] => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    // where it lands: the middle of the screen at 120%, still 3:4
    const lw = s.width * LIFT;
    const lh = s.height * LIFT;
    const lx = (W - lw) / 2;
    const ly = (H - lh) / 2;
    const fly = (k: number) => `translate(${W / 2 - (s.left + s.width / 2)}px, ${H / 2 - (s.top + s.height / 2)}px) scale(${k})`;
    // the cover's own corners, as the shelf draws them at this size
    const radius = parseFloat(getComputedStyle(coverRef.current?.querySelector(face) ?? document.body).borderTopLeftRadius) || 14;
    const rect = [{ clipPath: `inset(${ly}px ${lx}px ${ly}px ${lx}px round ${radius * LIFT}px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }];
    // the goals screen, and the cover's picture, scaled evenly to fill the rectangle (it grows from the middle, so
    // the larger of its two ratios stays the larger one and the scale runs in step with the rectangle)
    const fromScale = Math.max(lw / W, lh / H);
    const artTo = Math.max(W / s.width, H / s.height);
    const el = screen.current;
    // the middle of the screen, from the layout (a bounding box would include any transform it has at this moment)
    if (el) el.style.transformOrigin = `${W / 2 - el.offsetLeft}px ${H / 2 - el.offsetTop}px`;
    return [
      // the Library darkens where it is; it doesn't shrink
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: 450, easing: MOVE_EASE },
      // off the shelf to the middle: one move and one even scale
      { el: coverRef.current, kf: [{ transform: 'none' }, { transform: fly(LIFT) }], duration: 450, easing: MOVE_EASE },
      // as it lands the rectangle takes over its picture; only its shadow stays, fading
      { el: coverRef.current?.querySelector(face), kf: [{ opacity: 1 }, { opacity: 0 }], duration: LANDED, easing: 'step-end' },
      { el: coverRef.current, kf: [{ opacity: 1 }, { opacity: 0 }], delay: LANDED, duration: 600, easing: SOFT_EASE },
      // the rectangle: hidden until the cover lands, then growing to the whole screen
      { el: windowRef.current, kf: [{ opacity: 0 }, { opacity: 1 }], duration: LANDED, easing: 'step-end' },
      { el: windowRef.current, kf: rect, delay: LANDED, duration: GROW_MS, easing: TURN_EASE },
      { el: artRef.current, kf: [{ transform: fly(LIFT) }, { transform: fly(artTo) }], delay: LANDED, duration: GROW_MS, easing: TURN_EASE },
      { el: artRef.current, kf: [{ opacity: 1 }, { opacity: 0 }], delay: LANDED, duration: 400, easing: SOFT_EASE },
      // the goals screen in the same rectangle, under the picture: hidden until the cover lands, then solid, so as the
      // picture fades out nothing behind shows through
      { el, kf: screenClip(W, H, lw, lh, fromScale, radius), delay: LANDED, duration: GROW_MS },
      { el, kf: [{ transform: `scale(${fromScale})` }, { transform: 'none' }], delay: LANDED, duration: GROW_MS, easing: TURN_EASE },
      { el, kf: [{ opacity: 0 }, { opacity: 1 }], duration: LANDED, easing: 'step-end' },
    ];
  };

  const done = () => {
    if (screen.current) screen.current.style.transformOrigin = '';
  };

  useLayoutEffect(() => {
    const s = shelfRects[which];
    if (!enabled || !s) return;
    if (reducedMotion()) return fadeIn(screen.current);
    void run(steps(s), GOALS_MS, false).then((anims) => {
      finish(anims, () => setOn(false));
      done();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The X: the screen shrinks back into the cover's rectangle, which becomes the cover and flies back onto the shelf. */
  const close = (then: (moved: boolean) => void) => {
    const s = shelfRects[which];
    if (!s || reducedMotion()) return then(false);
    flushSync(() => setOn(true));
    void run(steps(s), GOALS_MS, true).then(() => then(true));
  };

  const s = on ? shelfRects[which] : undefined;
  const at = s && { left: s.left, top: s.top, width: s.width, height: s.height };
  const layer = at && (
    <>
      <Backdrop from="library" hide={which} dimRef={dimRef} />
      <div className="fly-cover" ref={coverRef} aria-hidden="true" style={at}>
        <Cover />
      </div>
      <div className="fly-window" ref={windowRef} aria-hidden="true">
        <div className="fly-art" ref={artRef} style={at}>
          <Cover />
        </div>
      </div>
    </>
  );
  return { layer, close, moving: !!layer };
}

/** Recipes: 1640 ms at every size, like the other two. The pot lands in the middle at 150%. */
const POT_MS = 1640;
const POT_LIFT = 1.5;
/** The lid comes off 510–900 ms; the recipes screen comes out of the pot 760–1640 ms, its bottom edge from 900 ms. */
const LID_AT = 510;
const LID_MS = 390;
const OUT_AT = 760;
const OUT_MS = POT_MS - OUT_AT;
const BOTTOM_AT = 900;

/** The lid lifting and swinging off to the right, tilting 22°, sampled: it rises on an arc, so it is not one straight move. */
function lidOff(): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 0; i <= 20; i++) {
    const k = bez(0.4, 0, 0.6, 1, i / 20);
    out.push({ offset: i / 20, transform: `translate(${66 * k}%, ${-(10 * k + 16 * Math.sin(Math.PI * k))}%) rotate(${22 * k}deg)` });
  }
  return out;
}

/**
 * The recipes screen coming out of the pot, sampled: the rectangle it is seen through starts as the pot's mouth and
 * grows to the whole screen, its top and sides on the page-turn curve and its bottom edge the same but starting later,
 * so the pot stays in view under it for a moment. The screen is scaled evenly to fill the rectangle and centred on
 * it; a clip is scaled with its element, so the clip is drawn in the screen's own (unscaled) terms. `edge` is the
 * same rectangle for the shadow under the screen's edge, which comes in with the screen and fades by 1500 ms.
 */
function outOfPot(el: HTMLElement | null, W: number, H: number, P: number) {
  const u = P / 200;
  const lx = (W - P) / 2;
  const ly = (H - P) / 2;
  // the pot's mouth, in the square the pot is drawn in (200 units a side)
  const m = { x: lx + 34 * u, y: ly + 94 * u, w: 132 * u, h: 10 * u };
  const offL = el?.offsetLeft ?? 0;
  const offT = el?.offsetTop ?? 0;
  const elW = el?.offsetWidth ?? W;
  const elH = el?.offsetHeight ?? H;
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  const soft = (x: number) => bez(0.4, 0, 0.6, 1, x);
  const screen: Keyframe[] = [];
  const edge: Keyframe[] = [];
  for (let i = 0; i <= 40; i++) {
    const ms = OUT_AT + (OUT_MS * i) / 40;
    const e = bez(0.35, 0.1, 0.2, 1, i / 40);
    const eb = bez(0.35, 0.1, 0.2, 1, (ms - BOTTOM_AT) / (POT_MS - BOTTOM_AT));
    const wl = lerp(m.x, 0, e);
    const wr = lerp(m.x + m.w, W, e);
    const wt = lerp(m.y, 0, e);
    const wb = lerp(m.y + m.h, H, eb);
    const ww = wr - wl;
    const wh = wb - wt;
    const rad = 16 * (1 - e);
    // the screen at scale k, the middle of the viewport's worth of it on the middle of the rectangle
    const k = Math.max(ww / W, wh / H);
    const tx = wl + ww / 2 - (W * k) / 2 + offL * (k - 1);
    const ty = wt + wh / 2 - (H * k) / 2 + offT * (k - 1);
    const top = Math.max(0, (wt - offT - ty) / k);
    const left = Math.max(0, (wl - offL - tx) / k);
    const right = Math.max(0, elW - (wr - offL - tx) / k);
    const bottom = Math.max(0, elH - (wb - offT - ty) / k);
    screen.push({ offset: i / 40, transform: `translate(${tx}px, ${ty}px) scale(${k})`, clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round ${rad / k}px)` });
    const shade = soft((ms - OUT_AT) / 180) * (1 - soft((ms - 1000) / 500));
    edge.push({ offset: i / 40, left: wl + 'px', top: wt + 'px', width: ww + 'px', height: wh + 'px', borderRadius: rad + 'px', opacity: shade });
  }
  return { screen, edge };
}

/**
 * Recipes (design canvas, "Opening and closing recipes", approved 24 December 2026), 1640 ms at every size. 0–450 ms
 * the pot lifts off the shelf and flies to the middle of the screen, growing to 150%, while the Library darkens where
 * it is. 510–900 ms its lid lifts and swings off to the right, tilting 22°, and stays there; the steam fades
 * (510–700 ms) and the pot's dark mouth shows. 760–1640 ms the recipes screen comes out of the open pot: it starts as
 * the pot's mouth and grows to the whole screen, its top and sides first and its bottom edge from 900 ms. The pot and
 * its lid are only ever moved, turned and scaled as whole pieces. The X plays it exactly backwards.
 */
export function usePotMove(screen: RefObject<HTMLElement | null>, enabled: boolean) {
  const [on, setOn] = useState(() => enabled && !!shelfRects.recipes && !reducedMotion());
  const dimRef = useRef<HTMLDivElement>(null);
  // the pot in flight (it stays where it landed, lid off, as the screen grows over it)
  const potRef = useRef<HTMLDivElement>(null);
  // the shadow under the edge of the screen as it grows (the screen's own clip would cut a shadow off)
  const edgeRef = useRef<HTMLDivElement>(null);

  const steps = (s: DOMRect): Step[] => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const fly = `translate(${W / 2 - (s.left + s.width / 2)}px, ${H / 2 - (s.top + s.height / 2)}px) scale(${POT_LIFT})`;
    const el = screen.current;
    if (el) el.style.transformOrigin = '0 0';
    const grow = outOfPot(el, W, H, s.width * POT_LIFT);
    return [
      // the Library darkens where it is; it doesn't shrink
      { el: dimRef.current, kf: [{ opacity: 0 }, { opacity: 0.35 }], duration: 450, easing: MOVE_EASE },
      // off the shelf to the middle: one move and one even scale
      { el: potRef.current, kf: [{ transform: 'none' }, { transform: fly }], duration: 450, easing: MOVE_EASE },
      // the lid off to the right, and the steam gone
      { el: potRef.current?.querySelector('.pot-lid'), kf: lidOff(), delay: LID_AT, duration: LID_MS },
      { el: potRef.current?.querySelector('.pot-steam'), kf: [{ opacity: 1 }, { opacity: 0 }], delay: LID_AT, duration: 190, easing: SOFT_EASE },
      // the recipes screen: hidden until it starts out of the pot, then in over 180 ms as its rectangle grows
      { el, kf: [{ opacity: 0, offset: 0 }, { opacity: 0, offset: OUT_AT / (OUT_AT + 180), easing: SOFT_EASE }, { opacity: 1, offset: 1 }], duration: OUT_AT + 180 },
      { el, kf: grow.screen, delay: OUT_AT, duration: OUT_MS },
      { el: edgeRef.current, kf: grow.edge, delay: OUT_AT, duration: OUT_MS },
    ];
  };

  const done = () => {
    if (screen.current) screen.current.style.transformOrigin = '';
  };

  useLayoutEffect(() => {
    const s = shelfRects.recipes;
    if (!enabled || !s) return;
    if (reducedMotion()) return fadeIn(screen.current);
    void run(steps(s), POT_MS, false).then((anims) => {
      finish(anims, () => setOn(false));
      done();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The X: the screen sinks back into the pot, the lid goes back on and the pot flies home to the shelf. */
  const close = (then: (moved: boolean) => void) => {
    const s = shelfRects.recipes;
    if (!s || reducedMotion()) return then(false);
    flushSync(() => setOn(true));
    void run(steps(s), POT_MS, true).then(() => then(true));
  };

  const s = on ? shelfRects.recipes : undefined;
  const layer = s && (
    <>
      <Backdrop from="library" hide="recipes" dimRef={dimRef} />
      <div className="fly-pot" ref={potRef} aria-hidden="true" style={{ left: s.left, top: s.top, width: s.width, height: s.height }}>
        <LibraryRecipes />
      </div>
      <div className="fly-edge" ref={edgeRef} aria-hidden="true" />
    </>
  );
  return { layer, close, moving: !!layer };
}
