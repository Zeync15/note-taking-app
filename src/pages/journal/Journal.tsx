import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { PageFlip } from 'page-flip/dist/js/page-flip.module.js';
import { DAY0, MONTHS, dayAt, dayIndex, journalToday, parseYmd, ymd } from '@/lib/dates';
import { reducedMotion } from '@/lib/assets';
import { flushAll } from '@/lib/save';
import { BackButton, SavedIndicator, TopBar } from '@/components/TopBar';
import { SettingsMenu, Popover } from '@/components/SettingsMenu';
import { MonthCalendar } from '@/components/MonthCalendar';
import { BarChart, Calendar } from '@/components/Icons';
import { JournalPage, pageClass } from './JournalPage';
import { InkToolbar } from './InkToolbar';
import { BookScene, type BookGeom } from './BookScene';
import { inkTools } from './ink';

type Phase = 'closed' | 'open' | 'closing';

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
  const [geom, setGeom] = useState<BookGeom | null>(null);
  const [pages, setPages] = useState<HTMLElement[]>([]);
  const hostRef = useRef<HTMLDivElement>(null);
  const pfRef = useRef<PageFlip | null>(null);
  const bookRef = useRef<HTMLDivElement | null>(null);

  const measure = useCallback(() => {
    const pf = pfRef.current;
    const book = bookRef.current;
    if (!pf || !book) return;
    const br = book.getBoundingClientRect();
    const b = pf.getBoundsRect();
    if (!b.pageWidth) return;
    setGeom({ gx: br.left + b.left, gy: br.top + b.top, pw: b.pageWidth, ph: b.height, landscape: pf.getOrientation() === 'landscape' });
  }, []);

  // page-flip owns (and on destroy removes) its element, so it gets one made
  // here rather than one React renders. Page contents go in through portals.
  useLayoutEffect(() => {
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
    // Leave room for the top bar and the ink toolbar under the book.
    const avail = Math.min(window.innerWidth, window.innerHeight - 70) - 110;
    const pageH = Math.max(420, Math.min(860, avail));
    const pageW = Math.round((pageH * 530) / 660);
    const pf = new PageFlip(book, {
      width: pageW,
      height: pageH,
      size: 'stretch',
      minWidth: 430,
      maxWidth: Math.max(430, pageW),
      minHeight: 360,
      maxHeight: pageH,
      showCover: false,
      usePortrait: true,
      mobileScrollSupport: false,
      autoSize: true,
      drawShadow: true,
      maxShadowOpacity: 0.45,
      flippingTime: 800,
      startPage: startIndex,
      disableFlipByClick: true,
      swipeDistance: 30,
      // No corner curl on hover: it played a stray mini flip at the page corners.
      showPageCorners: false,
    });
    pf.loadFromHTML(els);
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
  }, []);

  useEffect(() => {
    const onResize = () => setTimeout(measure, 150);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measure]);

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

  const landscape = geom?.landscape ?? true;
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

  return (
    <div className="app">
      <TopBar
        back={<BackButton label="Notebooks" onClick={goBack} />}
        title="Daily journal"
        subtitle={`${MONTHS[curDay.getMonth()]} ${curDay.getFullYear()}`}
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
      <main className="stage">
        <div ref={hostRef} className={'book-host' + (phase !== 'open' ? ' closed' : '') + (landscape ? ' landscape' : '')} />
      </main>
      {pages.map((el, i) =>
        createPortal(<JournalPage index={i} nDays={nDays} todayIndex={todayIndex} live near={Math.abs(i - cur) <= 4} />, el, 'p' + i),
      )}
      {phase === 'open' && <InkToolbar fallbackDay={ymd(curDay)} />}
      {showScene && (
        <div className={sceneFading ? 'scene-wrap fade' : 'scene-wrap'}>
          <BookScene
            key={phase === 'closing' ? 'closing' : 'opening'}
            geom={geom}
            start={phase === 'closing' ? 'open' : 'closed'}
            autoPlay={animateIn}
            leftPage={staticPage(sceneLeft)}
            rightPage={staticPage(sceneRight)}
            onOpened={opened}
            onClosed={() => navigate('/')}
          />
        </div>
      )}
    </div>
  );
}
