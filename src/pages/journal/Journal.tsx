import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useSearchParams } from 'react-router';
import { useGo } from '@/lib/nav';
import { PageFlip } from 'page-flip/dist/js/page-flip.module.js';
import { DAY0, MONTHS, dayAt, dayIndex, journalLastDay, journalToday, parseYmd, ymd } from '@/lib/dates';
import { reducedMotion } from '@/lib/assets';
import { flushAll } from '@/lib/save';
import { isPhone, shelfRects, usePhone } from '@/lib/viewport';
import { SettingsMenu, Popover } from '@/components/SettingsMenu';
import { MonthCalendar } from '@/components/MonthCalendar';
import { BarChart, Calendar, Close } from '@/components/Icons';
import { BarContext, JournalPage, ZOOM, dayOfPage, firstPageOf, pageClass, pageCount } from './JournalPage';
import { InkToolbar } from './InkToolbar';
import { BookScene, type BookGeom } from './BookScene';
import { snapJournal } from '@/lib/shelfMove';
import { inkTools } from './ink';

type Phase = 'closed' | 'open' | 'closing';
type Layout = { upright: boolean; pw: number; ph: number; sw: number; sh: number };

/**
 * One page per day at every size, as large as fits inside a margin: 16 all round
 * upright; sideways the book stands clear of the edges, 56 left and right and 24
 * above and below. The navy cover boards show 10 beyond the page inside that margin.
 */
function bookLayout(w: number, h: number): Layout {
  const upright = w < h;
  const mx = upright ? 16 : 56;
  const my = upright ? 16 : 24;
  return { upright, pw: Math.floor(Math.max(200, w - 2 * mx)), ph: Math.floor(Math.max(300, h - 2 * my)), sw: w, sh: h };
}

type Point = { x: number; y: number };
interface FlipController {
  calc: { getPosition(): Point; getCorner(): 'top' | 'bottom'; getDirection(): 0 | 1; calc(p: Point): boolean } | null; // 0 forward, 1 back
  render: { finishAnimation(): void; convertToBook(p: Point): Point; getRect(): { left: number; height: number; pageWidth: number } };
  bottomPage: unknown;
  getBoundsRect(): { height: number; pageWidth: number };
  getDirectionByPoint(p: Point): 0 | 1;
  checkDirection(direction: 0 | 1): boolean;
  start(globalPos: Point): boolean;
  fold(globalPos: Point): void;
  setState(state: 'flipping'): void;
  animateFlippingTo(start: Point, dest: Point, isTurned: boolean, needReset?: boolean): void;
  stopMove(): void;
  flipPrev(corner: 'top' | 'bottom'): void;
}

/**
 * Going back is the next-day curl, mirrored (17 November 2026): it starts as a fold at the page's bottom-left corner,
 * follows the finger to the right and opens onto the day before, exactly as going forward starts at the bottom-right
 * corner and opens onto the next day. page-flip's own backward turn instead slides a flat sheet in from the left.
 *
 * While a backward turn runs, the book is flipped left to right (the `mirror` class; each page's contents are flipped
 * back in index.css, so nothing reads backwards), finger positions are mirrored to match, and page-flip plays its
 * ordinary forward curl with the day before as the page underneath. When it lands, the day before becomes the page;
 * let go before the middle and it springs back onto the day you were on. Either way the mirror comes off once the
 * book is still.
 */
function mirrorTurnBack(pf: PageFlip, book: HTMLElement) {
  const flip = (pf as unknown as { flipController: FlipController }).flipController;
  const app = pf as unknown as { turnToNextPage(): void };
  let target: number | null = null; // the day before, while a backward turn runs
  const mirror = (p: Point): Point => {
    const r = book.getBoundingClientRect();
    return { x: r.left + r.right - p.x, y: p.y };
  };
  const enter = (cur: number) => {
    target = cur - 1;
    book.classList.add('mirror');
    // a finished turn lands on the day before, not the next day
    app.turnToNextPage = () => pf.turnToPage(cur - 1);
  };
  const leave = () => {
    if (target === null) return;
    target = null;
    book.classList.remove('mirror');
    delete (app as Partial<typeof app>).turnToNextPage;
  };
  pf.on('changeState', (e) => {
    if (e.data === 'read') leave();
  });

  // page-flip's forward start, with the day before as the page underneath (and allowed on the last day)
  const start = flip.start.bind(flip);
  const check = flip.checkDirection.bind(flip);
  flip.checkDirection = (direction) => (target !== null ? true : check(direction));
  flip.start = (globalPos) => {
    const ok = start(globalPos);
    if (ok && target !== null) flip.bottomPage = pf.getPage(target);
    return ok;
  };

  // a drag: a backward one becomes a mirrored forward one, its corner on the finger
  const fold = flip.fold.bind(flip);
  flip.fold = (globalPos) => {
    if (target === null && !flip.calc && flip.getDirectionByPoint(flip.render.convertToBook(globalPos)) === 1) {
      const cur = pf.getCurrentPageIndex();
      if (cur < 1) return;
      enter(cur);
    }
    fold(target !== null ? mirror(globalPos) : globalPos);
  };

  // a quick swipe back, or a turn back in code (flip(page) going back): the forward turn, mirrored
  flip.flipPrev = (corner) => {
    if (flip.calc) flip.render.finishAnimation();
    const cur = pf.getCurrentPageIndex();
    if (cur < 1) return;
    enter(cur);
    const rect = flip.render.getRect();
    // where page-flip's own flipNext starts: the right-hand corner (the left one, once mirrored)
    if (!flip.start({ x: rect.left + rect.pageWidth * 2 - 10, y: corner === 'top' ? 1 : rect.height - 2 }) || !flip.calc) return leave();
    flip.setState('flipping');
    const lift = rect.height / 10;
    const bottom = flip.calc.getCorner() === 'bottom';
    const begun = { x: rect.pageWidth - lift, y: bottom ? rect.height - lift : lift };
    flip.calc.calc(begun);
    flip.animateFlippingTo(begun, { x: -rect.pageWidth, y: bottom ? rect.height : 0 }, true);
  };
}

/**
 * With one page showing, page-flip draws the curled-up part of a turning page with a copy of that whole page, so its
 * band (date, moods, buttons) showed under the curl like another page. A sheet's back is plain paper: the copy is
 * marked as the back, and index.css draws it as paper only, in both directions (going back is the same curl, mirrored).
 */
function plainBackOfTurningPage(pf: PageFlip) {
  type CopyMaker = { newTemporaryCopy(): { getElement(): HTMLElement }; plainBack?: true };
  const proto = Object.getPrototypeOf(pf.getPage(0)) as CopyMaker;
  if (proto.plainBack) return; // shared by every book; wrap it once
  const copy = proto.newTemporaryCopy;
  proto.newTemporaryCopy = function (this: CopyMaker) {
    const page = copy.call(this);
    page.getElement().classList.add('page-back');
    return page;
  };
  proto.plainBack = true;
}

/**
 * page-flip finishes a dragged turn only once the finger crosses the spine. With
 * one page showing, the spine is the page's left edge, so a slow forward drag
 * nearly always sprang back and any backward drag turned; finish the turn once
 * the finger passes the middle of the page, either way.
 */
function finishPastMiddle(pf: PageFlip) {
  const flip = (pf as unknown as { flipController: FlipController }).flipController;
  const stopMove = flip.stopMove.bind(flip);
  flip.stopMove = () => {
    if (pf.getOrientation() !== 'portrait' || !flip.calc) return stopMove();
    // x is measured from the spine: forward it is how far right of the spine the
    // finger is, backward it is mirrored (negative on the visible page).
    const pos = flip.calc.getPosition();
    const rect = flip.getBoundsRect();
    const y = flip.calc.getCorner() === 'bottom' ? rect.height : 0;
    const half = rect.pageWidth / 2;
    const turned = flip.calc.getDirection() === 0 ? pos.x <= half : pos.x <= -half;
    if (turned) flip.animateFlippingTo(pos, { x: -rect.pageWidth, y }, true);
    else flip.animateFlippingTo(pos, { x: rect.pageWidth, y }, false);
  };
}

const PEN_GRACE = 800; // ms after the Pencil lifts that fingers still can't turn the page

/**
 * A knuckle or palm brushing the page while the Pencil writes counts as a
 * finger swipe and turned the page. While the Pencil is down, and briefly
 * after it lifts, finger touches that start never reach page-flip, and a
 * finger already resting on the page when the Pencil lands is cancelled.
 */
function ignoreFingersWhileWriting(pf: PageFlip, host: HTMLElement) {
  const app = pf as unknown as { ui: { touchPoint: unknown }; isUserTouch: boolean; isUserMove: boolean };
  let penDown = false;
  let penUp = 0;
  const blocked = new Set<number>();
  const writing = () => penDown || Date.now() - penUp < PEN_GRACE;
  const isStylus = (t: Touch) => (t as Touch & { touchType?: string }).touchType === 'stylus';

  const pen = (e: PointerEvent) => {
    if (e.pointerType !== 'pen') return;
    if (e.type === 'pointerdown') {
      penDown = true;
      // Drop a pending swipe or held-corner turn; leave a page already being dragged.
      app.ui.touchPoint = null;
      if (!app.isUserMove) app.isUserTouch = false;
    } else {
      penDown = false;
      penUp = Date.now();
    }
  };
  const start = (e: TouchEvent) => {
    const fingers = Array.from(e.changedTouches).filter((t) => !isStylus(t));
    if (!fingers.length || !writing()) return;
    fingers.forEach((t) => blocked.add(t.identifier));
    if (fingers.length === e.changedTouches.length) e.stopPropagation();
  };
  const rest = (e: TouchEvent) => {
    const ids = Array.from(e.changedTouches, (t) => t.identifier);
    if (!ids.length || !ids.every((id) => blocked.has(id))) return;
    if (e.type !== 'touchmove') ids.forEach((id) => blocked.delete(id));
    e.stopPropagation();
  };
  // iOS turns a finger tap into mouse events too; page-flip turns on those at a corner.
  const mouse = (e: MouseEvent) => writing() && e.stopPropagation();

  // Capture listeners run before page-flip's own (on the book inside the host, and on window).
  host.addEventListener('pointerdown', pen, true);
  host.addEventListener('pointerup', pen, true);
  host.addEventListener('pointercancel', pen, true);
  host.addEventListener('touchstart', start, true);
  host.addEventListener('mousedown', mouse, true);
  for (const type of ['touchmove', 'touchend', 'touchcancel'] as const) window.addEventListener(type, rest, true);
  return () => {
    host.removeEventListener('pointerdown', pen, true);
    host.removeEventListener('pointerup', pen, true);
    host.removeEventListener('pointercancel', pen, true);
    host.removeEventListener('touchstart', start, true);
    host.removeEventListener('mousedown', mouse, true);
    for (const type of ['touchmove', 'touchend', 'touchcancel'] as const) window.removeEventListener(type, rest, true);
  };
}

/** The iPhone's zoom: whether it is on, and a way to turn it on or off at a point on the page. */
interface ZoomControl {
  enabled: () => boolean;
  isZoomed: (area: HTMLElement) => boolean;
  set: (on: boolean, area: HTMLElement, x: number, y: number) => void;
}

/**
 * Finger drags on the writing. The writing area doesn't scroll natively (page-flip
 * would fight it): a vertical drag (or a wheel) scrolls it in script, with a fling
 * that coasts to a stop, and a sideways drag is left to page-flip to turn the page.
 * On the iPhone a pinch out or a double-tap zooms in (and a pinch in or another
 * double-tap fits the page again); zoomed in, every drag pans the page both ways
 * and never turns it. Listens on the book, inside the host, so touches
 * ignoreFingersWhileWriting stops never get here.
 */
function dragTheWriting(pf: PageFlip, book: HTMLElement, zoom: ZoomControl) {
  const app = pf as unknown as { ui: { touchPoint: unknown }; isUserTouch: boolean; isUserMove: boolean };
  const LOCK = 8; // px a finger moves before it counts as scrolling or not
  let drag: { id: number; x: number; y: number; top: number; left: number; t: number; area: HTMLElement; scrolling: boolean; samples: { t: number; y: number }[] } | null = null;
  let pinch: { d0: number; area: HTMLElement; done: boolean } | null = null;
  let lastTap: { t: number; x: number; y: number } | null = null;
  let coast = 0;

  const areaOf = (target: EventTarget | null) => (target as Element | null)?.closest?.<HTMLElement>('.writing') ?? null;
  const stopCoast = () => {
    cancelAnimationFrame(coast);
    coast = 0;
  };
  const claim = (e: TouchEvent) => {
    // take the touch from page-flip, so it never curls or turns the page
    app.ui.touchPoint = null;
    app.isUserTouch = false;
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
  };
  const gap = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

  const start = (e: TouchEvent) => {
    stopCoast();
    const area = areaOf(e.target);
    if (e.touches.length === 2 && area && zoom.enabled() && !app.isUserMove) {
      drag = null;
      pinch = { d0: gap(e.touches[0], e.touches[1]), area, done: false };
      claim(e);
      return;
    }
    const t = e.changedTouches[0];
    if (drag || pinch || e.touches.length > 1 || (t as Touch & { touchType?: string }).touchType === 'stylus' || !area) return;
    drag = { id: t.identifier, x: t.clientX, y: t.clientY, top: area.scrollTop, left: area.scrollLeft, t: e.timeStamp, area, scrolling: false, samples: [{ t: e.timeStamp, y: t.clientY }] };
    if (zoom.isZoomed(area)) claim(e);
  };
  const move = (e: TouchEvent) => {
    if (pinch) {
      claim(e);
      if (pinch.done || e.touches.length < 2) return;
      const ratio = gap(e.touches[0], e.touches[1]) / pinch.d0;
      const zoomed = zoom.isZoomed(pinch.area);
      if ((ratio > 1.25 && !zoomed) || (ratio < 0.8 && zoomed)) {
        pinch.done = true;
        zoom.set(!zoomed, pinch.area, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
      }
      return;
    }
    const t = drag && Array.from(e.changedTouches).find((c) => c.identifier === drag!.id);
    if (!drag || !t) return;
    const dx = t.clientX - drag.x;
    const dy = t.clientY - drag.y;
    const zoomed = zoom.isZoomed(drag.area);
    if (!drag.scrolling) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < LOCK) return;
      // at fit, sideways first (or page-flip already has the page) is a turn, not a scroll
      if (!zoomed && (Math.abs(dx) >= Math.abs(dy) || app.isUserMove)) {
        drag = null;
        return;
      }
      drag.scrolling = true;
    }
    claim(e);
    drag.area.scrollTop = drag.top - dy;
    if (zoomed) drag.area.scrollLeft = drag.left - dx;
    drag.samples.push({ t: e.timeStamp, y: t.clientY });
    if (drag.samples.length > 6) drag.samples.shift();
  };
  const end = (e: TouchEvent) => {
    if (pinch) {
      if (e.touches.length === 0) pinch = null;
      e.stopPropagation();
      return;
    }
    const t = drag && Array.from(e.changedTouches).find((c) => c.identifier === drag!.id);
    if (!drag || !t) return;
    const { scrolling, samples, area } = drag;
    const tap = !scrolling && e.type === 'touchend' && e.timeStamp - drag.t < 300;
    drag = null;
    if (tap && zoom.enabled()) {
      // a double-tap on the writing zooms in at that spot, or back out to fit
      if (lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y) < 30) {
        lastTap = null;
        claim(e);
        zoom.set(!zoom.isZoomed(area), area, t.clientX, t.clientY);
        return;
      }
      lastTap = { t: e.timeStamp, x: t.clientX, y: t.clientY };
    }
    if (!scrolling) return;
    e.stopPropagation();
    // fling: the finger's speed over its last ~100 ms, easing off like a native scroll
    const last = samples[samples.length - 1];
    const first = samples.find((s) => last.t - s.t <= 100) ?? last;
    let v = e.type === 'touchend' && last.t > first.t ? -(last.y - first.y) / (last.t - first.t) : 0; // px per ms, + is down the page
    if (Math.abs(v) < 0.1 || reducedMotion()) return;
    let top = area.scrollTop;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(now - prev, 50);
      prev = now;
      top += v * dt;
      v *= Math.pow(0.95, dt / 16);
      area.scrollTop = top;
      if (Math.abs(v) < 0.02 || Math.abs(area.scrollTop - top) > 1) return stopCoast();
      coast = requestAnimationFrame(step);
    };
    coast = requestAnimationFrame(step);
  };
  const wheel = (e: WheelEvent) => {
    const area = areaOf(e.target);
    if (!area || (!e.deltaY && !e.deltaX)) return;
    e.preventDefault();
    stopCoast();
    const k = e.deltaMode === 1 ? 40 : 1;
    area.scrollTop += e.deltaY * k;
    if (zoom.isZoomed(area)) area.scrollLeft += e.deltaX * k;
  };

  book.addEventListener('touchstart', start, { capture: true, passive: false });
  book.addEventListener('touchmove', move, { capture: true, passive: false });
  book.addEventListener('touchend', end, true);
  book.addEventListener('touchcancel', end, true);
  book.addEventListener('wheel', wheel, { passive: false });
  return () => {
    stopCoast();
    book.removeEventListener('touchstart', start, true);
    book.removeEventListener('touchmove', move, true);
    book.removeEventListener('touchend', end, true);
    book.removeEventListener('touchcancel', end, true);
    book.removeEventListener('wheel', wheel);
  };
}

export default function Journal() {
  const navigate = useGo();
  const location = useLocation();
  const [params] = useSearchParams();
  const phone = usePhone(); // a phone has no Apple Pencil, so it shows no Pencil tools

  const today = useMemo(journalToday, []);
  const lastDay = useMemo(journalLastDay, []);
  const nDays = dayIndex(lastDay);
  const todayIndex = dayIndex(today);
  const todayPage = firstPageOf(todayIndex);
  const total = pageCount(nDays);
  const requested = parseYmd(params.get('day'));
  const startIndex = requested ? firstPageOf(Math.min(Math.max(dayIndex(requested), 1), nDays)) : todayPage;
  // Opened from the Library, the closed book comes onto the desk and opens; otherwise the page shows straight away.
  const fromShelf = !!(location.state as { animate?: boolean } | null)?.animate && !requested && !reducedMotion();

  const [phase, setPhase] = useState<Phase>(fromShelf ? 'closed' : 'open');
  const [scene, setScene] = useState<'opening' | 'closing' | null>(fromShelf ? 'opening' : null);
  // the live book is hidden while the closed book, or one with its leaves turning, lies over it
  const [hostHidden, setHostHidden] = useState(fromShelf);
  const [cur, setCur] = useState(startIndex);
  const curRef = useRef(startIndex);
  curRef.current = cur;
  const [zoomedDay, setZoomedDay] = useState<number | null>(null);
  const zoomRef = useRef(zoomedDay);
  zoomRef.current = zoomedDay;
  const zoomAt = useRef<{ area: HTMLElement; left: number; top: number } | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [geom, setGeom] = useState<BookGeom | null>(null);
  const [pages, setPages] = useState<HTMLElement[]>([]);
  const stageRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const pfRef = useRef<PageFlip | null>(null);

  // Size the book from the screen, and again whenever it rotates.
  useLayoutEffect(() => {
    const stage = stageRef.current!;
    const update = () => {
      const next = bookLayout(stage.clientWidth, stage.clientHeight);
      setLayout((l) => (l && l.upright === next.upright && l.pw === next.pw && l.ph === next.ph && l.sw === next.sw && l.sh === next.sh ? l : next));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  const measure = useCallback(() => {
    const host = hostRef.current;
    if (!host || !layout) return;
    const r = host.getBoundingClientRect();
    setGeom({ gx: r.left, gy: r.top, pw: layout.pw, ph: layout.ph, upright: layout.upright });
  }, [layout]);

  // page-flip owns (and on destroy removes) its element, so it gets one made
  // here rather than one React renders. Page contents go in through portals.
  // Rotating rebuilds the book at the new size, open on the same day.
  useLayoutEffect(() => {
    if (!layout) return;
    const { pw, ph } = layout;
    const host = hostRef.current!;
    const book = document.createElement('div');
    book.className = 'book-el';
    host.appendChild(book);
    const els = Array.from({ length: total }, (_, i) => {
      const el = document.createElement('div');
      el.className = pageClass(i);
      book.appendChild(el);
      return el;
    });
    const pf = new PageFlip(book, {
      width: pw,
      height: ph,
      size: 'stretch',
      // The host is one page wide at every size; this threshold keeps page-flip on
      // one page at a time (portrait below 2 × minWidth), so a swipe turns the whole page.
      minWidth: Math.round(pw * 0.6),
      maxWidth: pw,
      minHeight: Math.round(ph * 0.6),
      maxHeight: ph,
      showCover: false,
      usePortrait: true,
      // Vertical finger drags scroll the page's writing area; sideways ones turn the page.
      mobileScrollSupport: true,
      autoSize: true,
      drawShadow: true,
      maxShadowOpacity: 0.45,
      flippingTime: 400, // a page turn, swiped or tapped
      startPage: curRef.current,
      disableFlipByClick: true,
      // A quick flick turns the page only if it travels this far sideways (within
      // 250 ms); 30 turned on accidental brushes. Slow drags still turn by dragging.
      swipeDistance: 100,
      // No corner curl on hover: it played a stray mini flip at the page corners.
      showPageCorners: false,
    });
    pf.loadFromHTML(els);
    plainBackOfTurningPage(pf);
    finishPastMiddle(pf);
    mirrorTurnBack(pf, book);
    const stopIgnoring = ignoreFingersWhileWriting(pf, host);
    const stopDragging = dragTheWriting(pf, book, {
      enabled: () => isPhone(),
      isZoomed: (area) => zoomRef.current !== null && area.dataset.day === ymd(dayAt(zoomRef.current)),
      set: (on, area, x, y) => {
        const r = area.getBoundingClientRect();
        // keep the spot under the fingers where it is
        const k = on ? ZOOM : 1 / ZOOM; // everything on the page grows or shrinks by this
        zoomAt.current = { area, left: (area.scrollLeft + x - r.left) * k - (x - r.left), top: (area.scrollTop + y - r.top) * k - (y - r.top) };
        setZoomedDay(on ? dayIndex(parseYmd(area.dataset.day!)!) : null);
      },
    });
    pf.on('flip', (e) => setCur(e.data));
    pfRef.current = pf;
    setPages(els);
    return () => {
      stopIgnoring();
      stopDragging();
      pf.destroy();
      // The library's requestAnimationFrame loop has no stop; make it a no-op.
      (pf.getRender() as { render: () => void }).render = () => {};
      book.remove();
      pfRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  useLayoutEffect(measure, [measure]);

  // Turning the page fits it again.
  useEffect(() => setZoomedDay(null), [cur]);

  // Once the page has zoomed in or out, scroll it so the spot under the fingers stays put.
  useLayoutEffect(() => {
    const z = zoomAt.current;
    zoomAt.current = null;
    if (!z) return;
    const go = () => {
      z.area.scrollLeft = z.left;
      z.area.scrollTop = z.top;
    };
    go();
    // the ink layer grows taller to fit its larger ink a frame later; scroll again once it has
    requestAnimationFrame(() => requestAnimationFrame(go));
  }, [zoomedDay]);

  // Arrow keys turn pages on a keyboard.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (phase !== 'open' || (e.target as HTMLElement).closest('input, textarea')) return;
      if (e.key === 'ArrowLeft') pfRef.current?.flipPrev();
      if (e.key === 'ArrowRight') pfRef.current?.flipNext();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [phase]);

  const jumpTo = (index: number) => {
    const pf = pfRef.current;
    if (!pf) return;
    if (Math.abs(pf.getCurrentPageIndex() - index) <= 4) pf.flip(index);
    else {
      pf.turnToPage(index);
      setCur(index);
    }
  };

  const startClose = () => {
    if (scene) return;
    copyScroll.current = {};
    measure();
    setZoomedDay(null);
    flushAll();
    setPhase('closing');
    setScene('closing');
  };

  // The system's back (edge swipe, or the browser's back) still returns to the Library, without the closing.
  // Save anything still waiting as soon as the screen goes.
  useEffect(() => () => flushAll(), []);

  // The pages inside the opening and closing book are the journal's own, drawn still, scrolled as the live ones are.
  const copyScroll = useRef<Record<number, number>>({});
  const scrollOf = (i: number) => {
    if (copyScroll.current[i] === undefined) {
      const area = i >= 1 && i <= nDays ? hostRef.current?.querySelector<HTMLElement>(`.writing[data-day="${ymd(dayAt(i))}"]`) : null;
      copyScroll.current[i] = area && !area.classList.contains('zoomed') ? area.scrollTop : 0;
    }
    return copyScroll.current[i];
  };
  const pageCopy = (i: number) =>
    i < 0 || i >= total ? (
      <div className="page" />
    ) : (
      <div className={pageClass(i)}>
        <JournalPage index={i} nDays={nDays} todayIndex={todayIndex} live={false} near copy={{ sy: scrollOf(i) }} />
      </div>
    );

  const upright = layout ? layout.upright : false;
  const curDay = dayAt(Math.max(1, Math.min(dayOfPage(cur), nDays)));

  // Undo/redo fall back to the day in view when nothing was written yet.
  useEffect(() => {
    const a = inkTools.get().activeDay;
    if (a && Math.abs(dayIndex(parseYmd(a)!) - dayOfPage(cur)) > 1) inkTools.set({ activeDay: null });
  }, [cur]);

  // Ruled lines scale with the page width, like the ink: an 80 px pitch for every 1060 px of page.
  const scale = { '--k': (layout?.pw ?? 1060) / 1060, '--z': ZOOM } as CSSProperties;

  // What each page draws besides its day (see BarContext).
  const bar = {
    left: <>{!phone && <InkToolbar fallbackDay={ymd(curDay)} />}</>,
    right: (
      <>
        <button
          className="icon-btn"
          type="button"
          onClick={(e) => {
            // a still copy of this screen stays behind the overview while it opens out of this button, and closes back into it
            const root = e.currentTarget.closest('.app');
            if (root) snapJournal(root, e.currentTarget);
            navigate(`/overview/month?d=${ymd(curDay)}`, { from: 'journal', day: ymd(curDay), animate: true });
          }}
          aria-label={`${MONTHS[curDay.getMonth()]} overview`}
        >
          <BarChart />
        </button>
        <Popover trigger={<Calendar />} label="Go to date">
          {(close) => (
            <div className="menu">
              <MonthCalendar
                initial={curDay}
                selected={curDay}
                today={today}
                isEnabled={(d) => d >= DAY0 && d <= lastDay}
                onPick={(d) => {
                  jumpTo(firstPageOf(dayIndex(d)));
                  close();
                }}
              />
              <button
                className="pill"
                type="button"
                onClick={() => {
                  jumpTo(todayPage);
                  close();
                }}
              >
                Today
              </button>
            </div>
          )}
        </Popover>
        <SettingsMenu paper />
        {/* the same plain X as the To Do, last in the row at every size: it plays the closing, then the Library */}
        <button className="icon-btn" type="button" aria-label="Close the journal" onClick={startClose}>
          <Close size={phone ? 20 : 22} strokeWidth={2.2} />
        </button>
      </>
    ),
    zoomedDay,
    onUnzoom: () => setZoomedDay(null),
  };

  return (
    <div className={'app journal' + (upright ? ' portrait' : '') + (phone ? ' phone' : '')} style={scale}>
      <main className="stage" ref={stageRef}>
        <div ref={hostRef} className={'book-host' + (hostHidden ? ' closed' : '')} style={layout ? { width: layout.pw, height: layout.ph } : undefined}>
          {/* the navy cover boards showing around the open page */}
          <div className="boards" aria-hidden="true" />
        </div>
      </main>
      <BarContext.Provider value={bar}>
        {pages.map((el, i) =>
          createPortal(<JournalPage index={i} nDays={nDays} todayIndex={todayIndex} live={phase === 'open'} near={Math.abs(i - cur) <= 3} />, el, 'p' + i),
        )}
        {geom && scene && (
          <div className="scene-wrap">
            <BookScene
              key={scene}
              geom={geom}
              start={scene === 'closing' ? 'open' : 'closed'}
              index={scene === 'closing' ? cur : startIndex}
              page={pageCopy}
              shelf={shelfRects.journal}
              onUnder={() => {
                if (scene !== 'opening') return;
                pfRef.current?.turnToPage(startIndex);
                setCur(startIndex);
                setPhase('open');
                setHostHidden(false);
              }}
              onLift={() => setHostHidden(true)}
              onOpened={() => setScene(null)}
              onClosed={(flown) => navigate('/', flown ? undefined : { back: 'journal' })}
            />
          </div>
        )}
      </BarContext.Provider>
    </div>
  );
}
