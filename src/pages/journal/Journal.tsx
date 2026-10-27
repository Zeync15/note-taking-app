import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { PageFlip } from 'page-flip/dist/js/page-flip.module.js';
import { DAY0, MONTHS, dayAt, dayIndex, journalToday, parseYmd, ymd } from '@/lib/dates';
import { reducedMotion } from '@/lib/assets';
import { flushAll } from '@/lib/save';
import { shelfRects } from '@/lib/viewport';
import { BackButton, SavedIndicator, TopBar } from '@/components/TopBar';
import { SettingsMenu, Popover } from '@/components/SettingsMenu';
import { MonthCalendar } from '@/components/MonthCalendar';
import { BarChart, Calendar } from '@/components/Icons';
import { JournalPage, pageClass } from './JournalPage';
import { InkToolbar } from './InkToolbar';
import { BookScene, type BookGeom } from './BookScene';
import { inkTools } from './ink';

type Phase = 'closed' | 'open' | 'closing';
type Layout = { portrait: boolean; pw: number; ph: number };

const MARGIN = 16; // around the book; the 10 px cover boards sit inside it

/**
 * One page upright, a two-page spread sideways, centred. Pages fill the width; their height is 660 : 530 of that, or less when the screen is short,
 * so short screens get wider pages rather than empty desk at the sides.
 */
function bookLayout(w: number, h: number): Layout {
  const portrait = w < h;
  const availW = w - 2 * MARGIN;
  const maxH = Math.floor(Math.max(300, h - 2 * MARGIN));
  const pw = Math.min(Math.floor(portrait ? availW : availW / 2), maxH); // never wider than square
  return { portrait, pw, ph: Math.min(maxH, Math.floor((pw * 660) / 530)) };
}

type Point = { x: number; y: number };
interface FlipController {
  calc: { getPosition(): Point; getCorner(): 'top' | 'bottom'; getDirection(): 0 | 1 } | null; // 0 forward, 1 back
  getBoundsRect(): { height: number; pageWidth: number };
  animateFlippingTo(start: Point, dest: Point, isTurned: boolean): void;
  stopMove(): void;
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

export default function Journal() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const today = useMemo(journalToday, []);
  const nDays = dayIndex(today);
  const todayIndex = nDays;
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

  // Size the book from the space under the top bar, and again whenever the iPad rotates.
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
      // The host is one page wide upright and two sideways; this threshold makes
      // page-flip pick the matching mode (portrait below 2 × minWidth).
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
      flippingTime: 800,
      startPage: curRef.current,
      disableFlipByClick: true,
      swipeDistance: 30,
      // No corner curl on hover: it played a stray mini flip at the page corners.
      showPageCorners: false,
    });
    pf.loadFromHTML(els);
    finishPastMiddle(pf);
    pf.on('flip', (e) => setCur(e.data));
    pf.on('changeOrientation', () => setTimeout(measure, 0));
    pf.on('init', () => measure());
    pfRef.current = pf;
    bookRef.current = book;
    setPages(els);
    return () => {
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
    // Jump to today's spread, then play the closing sequence over it.
    pfRef.current?.turnToPage(todayIndex);
    setCur(todayIndex);
    measure();
    setPhase('closing');
  };

  const landscape = layout ? !layout.portrait : true;
  const spreadLeft = todayIndex - (todayIndex % 2);
  const sceneRight = landscape ? spreadLeft + 1 : todayIndex;
  const sceneLeft = landscape ? spreadLeft : todayIndex - 1;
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

  // Ruled lines scale with the page width, like the ink: 64 px pitch on a 530 px wide page.
  const scale = { '--k': (layout?.pw ?? 530) / 530 } as CSSProperties;

  return (
    <div className={'app journal' + (landscape ? '' : ' portrait') + (animateIn ? ' enter' : '')} style={scale}>
      <TopBar
        back={<BackButton label="Notebooks" onClick={goBack} />}
        title="Daily journal"
        actions={
          <>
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
                    isEnabled={(d) => d >= DAY0 && d <= today}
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
          </>
        }
      />
      <main className="stage" ref={stageRef}>
        <div
          ref={hostRef}
          className={'book-host' + (phase !== 'open' ? ' closed' : '') + (landscape ? ' landscape' : ' portrait')}
          style={layout ? { width: landscape ? 2 * layout.pw : layout.pw, height: layout.ph } : undefined}
        >
          {/* the navy cover boards showing around the open pages */}
          <div className="boards" aria-hidden="true" />
        </div>
      </main>
      {pages.map((el, i) =>
        createPortal(<JournalPage index={i} nDays={nDays} todayIndex={todayIndex} live near={Math.abs(i - cur) <= 4} />, el, 'p' + i),
      )}
      {phase === 'open' && <InkToolbar fallbackDay={ymd(curDay)} />}
      {showScene && (
        <div className={'scene-wrap' + (sceneFading ? ' fade' : '') + (landscape ? '' : ' portrait')} style={scale}>
          <BookScene
            key={phase === 'closing' ? 'closing' : 'opening'}
            geom={geom}
            start={phase === 'closing' ? 'open' : 'closed'}
            autoPlay={animateIn}
            shelf={shelfRects.journal}
            leftPage={staticPage(sceneLeft)}
            rightPage={staticPage(sceneRight)}
            onOpened={opened}
            onClosed={() => navigate('/', { state: { back: 'journal' } })}
          />
        </div>
      )}
    </div>
  );
}
