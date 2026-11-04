import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { PageFlip } from 'page-flip/dist/js/page-flip.module.js';
import { DAY0, MONTHS, dayAt, dayIndex, journalLastDay, journalToday, parseYmd, ymd } from '@/lib/dates';
import { reducedMotion } from '@/lib/assets';
import { flushAll } from '@/lib/save';
import { shelfRects } from '@/lib/viewport';
import { SavedIndicator } from '@/components/TopBar';
import { SettingsMenu, Popover } from '@/components/SettingsMenu';
import { MonthCalendar } from '@/components/MonthCalendar';
import { BarChart, Calendar, ChevronLeft } from '@/components/Icons';
import { JournalPage, pageClass } from './JournalPage';
import { InkToolbar } from './InkToolbar';
import { BookScene, type BookGeom } from './BookScene';
import { inkTools } from './ink';

type Phase = 'closed' | 'open' | 'closing';
type Layout = { portrait: boolean; pw: number; ph: number };

const MARGIN = 10; // the cover boards fill it, out to the screen edges

/** One full page per day, filling the screen inside the cover boards either way up. */
function bookLayout(w: number, h: number): Layout {
  return { portrait: w < h, pw: Math.floor(Math.max(300, w - 2 * MARGIN)), ph: Math.floor(Math.max(300, h - 2 * MARGIN)) };
}

/**
 * Ink and ruled lines are sized by the width a 530 : 660 page of this height
 * would have (never wider than the page), as when a day was half a spread, so
 * handwriting keeps about the same size whichever way up the iPad is.
 */
const inkWidth = ({ pw, ph }: Layout) => Math.min(pw, (ph * 530) / 660);

type Point = { x: number; y: number };
interface FlipController {
  calc: { getPosition(): Point; getCorner(): 'top' | 'bottom'; getDirection(): 0 | 1 } | null; // 0 forward, 1 back
  getBoundsRect(): { height: number; pageWidth: number };
  animateFlippingTo(start: Point, dest: Point, isTurned: boolean): void;
  stopMove(): void;
  flipPrev(corner: 'top' | 'bottom'): void;
}

/**
 * A backward turn in code (flipPrev, and flip(page) going back) aims at the
 * single page's left edge, which page-flip's tap-a-corner check rejects while
 * taps are off, so it did nothing. Let those turns past the check.
 */
function allowTurnBack(pf: PageFlip) {
  const flip = (pf as unknown as { flipController: FlipController }).flipController;
  const flipPrev = flip.flipPrev.bind(flip);
  flip.flipPrev = (corner) => {
    const settings = pf.getSettings();
    settings.disableFlipByClick = false;
    try {
      flipPrev(corner);
    } finally {
      settings.disableFlipByClick = true;
    }
  };
}

/**
 * page-flip finishes a dragged turn only once the finger crosses the spine.
 * Upright the spine is the page's left edge, so a slow forward drag nearly
 * always sprang back and any backward drag turned; there, finish the turn
 * once the finger passes the middle of the page, either way.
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

export default function Journal() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const today = useMemo(journalToday, []);
  const lastDay = useMemo(journalLastDay, []);
  const nDays = dayIndex(lastDay);
  const todayIndex = dayIndex(today);
  // Inside cover + one page per day, padded to an even count with a blank back page.
  const total = (nDays + 1) % 2 === 1 ? nDays + 2 : nDays + 1;
  const requested = parseYmd(params.get('day'));
  const startIndex = requested ? Math.min(Math.max(dayIndex(requested), 1), nDays) : todayIndex;
  const animateIn = !!(location.state as { animate?: boolean } | null)?.animate && !requested && !reducedMotion();

  const [phase, setPhase] = useState<Phase>(animateIn ? 'closed' : 'open');
  const [sceneFading, setSceneFading] = useState(false);
  const [cur, setCur] = useState(startIndex);
  const curRef = useRef(startIndex);
  curRef.current = cur;
  const [layout, setLayout] = useState<Layout | null>(null);
  const [geom, setGeom] = useState<BookGeom | null>(null);
  const [pages, setPages] = useState<HTMLElement[]>([]);
  const stageRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const pfRef = useRef<PageFlip | null>(null);
  const bookRef = useRef<HTMLDivElement | null>(null);

  // Size the book from the screen, and again whenever the iPad rotates.
  useLayoutEffect(() => {
    const stage = stageRef.current!;
    const update = () => {
      const next = bookLayout(stage.clientWidth, stage.clientHeight);
      setLayout((l) => (l && l.portrait === next.portrait && l.pw === next.pw && l.ph === next.ph ? l : next));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  const measure = useCallback(() => {
    const pf = pfRef.current;
    const book = bookRef.current;
    if (!pf || !book) return;
    const br = book.getBoundingClientRect();
    const b = pf.getBoundsRect();
    if (!b.pageWidth) return;
    const landscape = pf.getOrientation() === 'landscape';
    // Upright, the bounds include the hidden left page; the visible page is the right one.
    setGeom({ gx: br.left + b.left + (landscape ? 0 : b.pageWidth), gy: br.top + b.top, pw: b.pageWidth, ph: b.height, landscape });
  }, []);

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
      el.className = pageClass(i, nDays);
      book.appendChild(el);
      return el;
    });
    const pf = new PageFlip(book, {
      width: pw,
      height: ph,
      size: 'stretch',
      // The host is one page wide, so page-flip always runs in its single-page
      // portrait mode (portrait below 2 × minWidth), even with the iPad sideways.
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
      swipeDistance: 30,
      // No corner curl on hover: it played a stray mini flip at the page corners.
      showPageCorners: false,
    });
    pf.loadFromHTML(els);
    finishPastMiddle(pf);
    allowTurnBack(pf);
    const stopIgnoring = ignoreFingersWhileWriting(pf, host);
    pf.on('flip', (e) => setCur(e.data));
    pf.on('changeOrientation', () => setTimeout(measure, 0));
    pf.on('init', () => measure());
    pfRef.current = pf;
    bookRef.current = book;
    setPages(els);
    return () => {
      stopIgnoring();
      pf.destroy();
      // The library's requestAnimationFrame loop has no stop; make it a no-op.
      (pf.getRender() as { render: () => void }).render = () => {};
      book.remove();
      pfRef.current = null;
      bookRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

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
    if (Math.abs(pf.getCurrentPageIndex() - index) <= 2) pf.flip(index);
    else {
      pf.turnToPage(index);
      setCur(index);
    }
  };

  const opened = () => {
    pfRef.current?.turnToPage(startIndex);
    setCur(startIndex);
    setPhase('open');
    setSceneFading(true);
    setTimeout(() => setSceneFading(false), 220);
  };

  const goBack = () => {
    flushAll();
    if (phase !== 'open') return;
    if (reducedMotion() || !geom) return navigate('/');
    // Jump to today's page, then play the closing sequence over it.
    pfRef.current?.turnToPage(todayIndex);
    setCur(todayIndex);
    measure();
    setPhase('closing');
  };

  const upright = layout?.portrait ?? false;
  const staticPage = (i: number) => (
    <div className={pageClass(i, nDays)}>
      <JournalPage index={i} nDays={nDays} todayIndex={todayIndex} live={false} near />
    </div>
  );

  const curDay = dayAt(Math.max(1, Math.min(cur, nDays)));
  const showScene = geom && (phase !== 'open' || sceneFading);

  // Undo/redo fall back to the page in view when nothing was written yet.
  useEffect(() => {
    const a = inkTools.get().activeDay;
    if (a && Math.abs(dayIndex(parseYmd(a)!) - cur) > 2) inkTools.set({ activeDay: null });
  }, [cur]);

  // Ruled lines scale like the ink: 72 px pitch when the ink width is 530 px.
  const scale = { '--k': (layout ? inkWidth(layout) : 530) / 530 } as CSSProperties;

  return (
    <div className={'app journal' + (upright ? ' portrait' : '')} style={scale}>
      <main className="stage" ref={stageRef}>
        <div ref={hostRef} className={'book-host' + (phase !== 'open' ? ' closed' : '')} style={layout ? { width: layout.pw, height: layout.ph } : undefined}>
          {/* the navy cover boards showing around the open page */}
          <div className="boards" aria-hidden="true" />
          {/* Sits over the top of every page's band and stays put while pages turn under it. */}
          {phase === 'open' && (
            <div className="jbar">
              <div className="jbar-side">
                <button className="jback" type="button" aria-label="Back to Notebooks" onClick={goBack}>
                  <ChevronLeft size={24} />
                </button>
                <InkToolbar fallbackDay={ymd(curDay)} />
              </div>
              <div className="jbar-side">
                <SavedIndicator />
                <button className="pill honey" type="button" onClick={() => navigate(`/journal/overview/month?d=${ymd(curDay)}`)} aria-label={`${MONTHS[curDay.getMonth()]} overview`}>
                  <BarChart size={18} />
                  {MONTHS[curDay.getMonth()]}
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
                          jumpTo(dayIndex(d));
                          close();
                        }}
                      />
                      <button
                        className="pill"
                        type="button"
                        onClick={() => {
                          jumpTo(todayIndex);
                          close();
                        }}
                      >
                        Today
                      </button>
                    </div>
                  )}
                </Popover>
                <SettingsMenu paper />
              </div>
            </div>
          )}
        </div>
      </main>
      {pages.map((el, i) =>
        createPortal(<JournalPage index={i} nDays={nDays} todayIndex={todayIndex} live near={Math.abs(i - cur) <= 4} />, el, 'p' + i),
      )}
      {showScene && (
        <div className={'scene-wrap' + (sceneFading ? ' fade' : '')} style={scale}>
          <BookScene
            key={phase === 'closing' ? 'closing' : 'opening'}
            geom={geom}
            start={phase === 'closing' ? 'open' : 'closed'}
            autoPlay={animateIn}
            shelf={shelfRects.journal}
            leftPage={staticPage(todayIndex - 1)}
            rightPage={staticPage(todayIndex)}
            onOpened={opened}
            onClosed={() => navigate('/', { state: { back: 'journal' } })}
          />
        </div>
      )}
    </div>
  );
}
