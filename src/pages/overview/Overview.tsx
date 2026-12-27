import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useParams, useSearchParams } from 'react-router';
import { PageFlip } from 'page-flip/dist/js/page-flip.module.js';
import { useGo } from '@/lib/nav';
import { journal, useStore } from '@/lib/stores';
import { DAY0, MON, MONTHS, WEEKDAYS, WEEKDAYS_SHORT, daysInMonth, journalToday, pad, parseYmd, ymd } from '@/lib/dates';
import { MOODS, NOT_LOGGED_COLOR, iconSrc } from '@/lib/assets';
import { Check, ChevronLeft, ChevronRight, Close } from '@/components/Icons';
import { isDesktop, usePortrait } from '@/lib/viewport';
import { usePieMove } from '@/lib/shelfMove';
import { useScrollIndicator } from '@/lib/scroll';
import { finishPastMiddle, mirrorTurnBack, plainBackOfTurningPage } from '@/lib/flip';
import { daysIn, habitStats, habitsFor, moodMix, rangeBounds, shiftAnchor, topMood, type DayInfo, type Range } from './stats';

const RANGES: Range[] = ['week', 'month', 'quarter', 'year'];
const RANGE_LABEL: Record<Range, string> = { week: 'Week', month: 'Month', quarter: 'Quarter', year: 'Year' };
const MIX_LABELS = [...MOODS.map((m) => m.label), 'Not logged'];
const MIX_COLORS = [...MOODS.map((m) => m.color), NOT_LOGGED_COLOR];
const pct = (n: number) => Math.round(n * 100) + '%';

/** "9 – 15 Nov 2026", "November 2026", "Q4 2026" or "2026". */
function periodTitle(range: Range, anchor: Date) {
  const [from, to] = rangeBounds(range, anchor);
  return range === 'week'
    ? from.getMonth() === to.getMonth()
      ? `${from.getDate()} – ${to.getDate()} ${MON[to.getMonth()]} ${to.getFullYear()}`
      : `${from.getDate()} ${MON[from.getMonth()]} – ${to.getDate()} ${MON[to.getMonth()]} ${to.getFullYear()}`
    : range === 'month'
      ? `${MONTHS[from.getMonth()]} ${from.getFullYear()}`
      : range === 'quarter'
        ? `Q${Math.floor(from.getMonth() / 3) + 1} ${from.getFullYear()}`
        : String(from.getFullYear());
}

/** The first day of every period, from the one holding 1 October 2026 up to the one holding today. */
function periodsOf(range: Range, today: Date) {
  const out = [rangeBounds(range, DAY0)[0]];
  while (rangeBounds(range, out[out.length - 1])[1] < today) out.push(rangeBounds(range, shiftAnchor(range, out[out.length - 1], 1))[0]);
  return out;
}

/**
 * The book's size from the stage's (12 clear above it, 16 at the sides and below). Sideways it is a spread, Mood on the
 * left page and Habits on the right, together no wider than 1160; upright it is one page a period, Mood above Habits.
 * In a desktop window it is no taller than `fit`, what its fullest page needs.
 */
type Stage = { w: number; h: number; upright: boolean; desktop: boolean };
type Layout = { two: boolean; pw: number; ph: number };
function bookLayout({ w, h, upright, desktop }: Stage, fit: number): Layout {
  const aw = Math.max(200, w - 32);
  const ph = Math.floor(Math.min(desktop ? fit : Infinity, Math.max(300, h - 28)));
  return upright ? { two: false, pw: Math.floor(aw), ph } : { two: true, pw: Math.floor(Math.min(aw, 1160) / 2), ph };
}

/**
 * How tall each range's fullest page is at 1160 wide. Mood: a week with today and an empty day in it, a month over six
 * weeks of 62 tall days, a quarter's cards, a year's 31 rows. Habits: the band and the ring, then a line a habit. One height
 * for a whole range, so the book never changes size as its pages turn; anything past it scrolls inside the page.
 */
const MOOD_FIT: Record<Range, number> = { week: 548, month: 728, quarter: 255, year: 586 };
const HABITS_FIT: Record<Range, [number, number]> = { week: [226, 50], month: [198, 45], quarter: [226, 35.5], year: [204, 40] };
const fitHeight = (range: Range, habits: number) => Math.ceil(Math.max(MOOD_FIT[range], HABITS_FIT[range][0] + habits * HABITS_FIT[range][1]));

/** page-flip turns a page at a tap or a click on a corner; here only a swipe, a drag or ‹ › turns one, so a day can be tapped anywhere. */
function noTapTurns(pf: PageFlip) {
  const app = pf as unknown as { userStop(p: unknown, swiped?: boolean): void; isUserMove: boolean };
  const stop = app.userStop.bind(pf);
  app.userStop = (p, swiped = false) => stop(p, swiped || !app.isUserMove);
}

/**
 * Fingers turn the pages; the Apple Pencil never does (its touches never reach page-flip, nor the mouse events iOS
 * makes from a Pencil tap). A finger that moves up or down before it moves sideways scrolls the page under it and is
 * taken from page-flip, so it never curls the page. Capture listeners run before page-flip's own.
 */
function fingersTurnPages(pf: PageFlip, host: HTMLElement) {
  const app = pf as unknown as { ui: { touchPoint: unknown }; isUserTouch: boolean; isUserMove: boolean };
  const LOCK = 8; // px a finger moves before it counts as a scroll or a turn
  const isStylus = (t: Touch) => (t as Touch & { touchType?: string }).touchType === 'stylus';
  const pens = new Set<number>();
  let penAt = 0;
  let start: { id: number; x: number; y: number } | null = null;
  const pen = (e: TouchEvent) => {
    const ts = Array.from(e.changedTouches);
    if (!ts.length || !ts.every((t) => pens.has(t.identifier) || isStylus(t))) return false;
    penAt = Date.now();
    e.stopPropagation();
    return true;
  };
  const down = (e: TouchEvent) => {
    Array.from(e.changedTouches)
      .filter(isStylus)
      .forEach((t) => pens.add(t.identifier));
    if (pen(e)) return;
    const t = Array.from(e.changedTouches).find((x) => !isStylus(x));
    start = t && e.touches.length === 1 ? { id: t.identifier, x: t.clientX, y: t.clientY } : null;
  };
  const move = (e: TouchEvent) => {
    if (pen(e) || !start) return;
    const s = start;
    const t = Array.from(e.changedTouches).find((x) => x.identifier === s.id);
    if (!t) return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < LOCK) return;
    start = null;
    // up or down first: a scroll, left to the browser
    if (Math.abs(dy) > Math.abs(dx) && !app.isUserMove) {
      app.ui.touchPoint = null;
      app.isUserTouch = false;
    }
  };
  const end = (e: TouchEvent) => {
    pen(e);
    Array.from(e.changedTouches).forEach((t) => {
      pens.delete(t.identifier);
      if (start?.id === t.identifier) start = null;
    });
  };
  const mouse = (e: MouseEvent) => {
    if (Date.now() - penAt < 800) e.stopPropagation();
  };
  host.addEventListener('touchstart', down, true);
  host.addEventListener('mousedown', mouse, true);
  window.addEventListener('touchmove', move, true);
  window.addEventListener('touchend', end, true);
  window.addEventListener('touchcancel', end, true);
  return () => {
    host.removeEventListener('touchstart', down, true);
    host.removeEventListener('mousedown', mouse, true);
    window.removeEventListener('touchmove', move, true);
    window.removeEventListener('touchend', end, true);
    window.removeEventListener('touchcancel', end, true);
  };
}

export default function Overview() {
  useStore(journal);
  const navigate = useGo();
  // Where Overview was opened from, kept as the period changes: the journal (and its day) or the Library.
  const origin = useLocation().state as { from?: 'journal'; day?: string; animate?: boolean } | null;
  const params = useParams();
  const [search] = useSearchParams();
  const range: Range = RANGES.includes(params.range as Range) ? (params.range as Range) : 'month';
  const today = useMemo(journalToday, []);
  const periods = useMemo(() => periodsOf(range, today), [range, today]);
  // the period asked for in the address (a day in it), kept between the first and the current
  const asked = parseYmd(search.get('d')) ?? today;
  const askedKey = ymd(rangeBounds(range, asked < DAY0 ? DAY0 : asked > today ? today : asked)[0]);
  const askedAt = Math.max(0, periods.findIndex((p) => ymd(p) === askedKey));
  // the period a turn has landed on, shown straight away while the address catches up
  const [turned, setTurned] = useState<{ range: Range; i: number } | null>(null);
  const cur = turned && turned.range === range ? turned.i : askedAt;
  const curRef = useRef(cur);
  curRef.current = cur;
  const shown = periods[cur];
  const atStart = cur === 0;
  const atEnd = cur === periods.length - 1;
  const portrait = usePortrait();
  // Opened from the Library's pie or the journal's overview button, the overview opens out of it and closes back into it.
  const screenRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<Stage | null>(null);
  const habitCount = useMemo(() => habitsFor(daysIn(DAY0, today, today)).length, [today, journal.habits]);
  const layout = useMemo(() => stageSize && bookLayout(stageSize, fitHeight(range, habitCount)), [stageSize, range, habitCount]);
  const pie = usePieMove(screenRef, origin?.animate ? (origin.from === 'journal' ? 'journal' : 'library') : null, !!layout);
  const go = (r: Range, d: Date) => navigate(`/overview/${r}?d=${ymd(d)}`, origin);
  const goRef = useRef(go);
  goRef.current = go;
  const openDayNow = (d: DayInfo) => d.state === 'past' && navigate(`/journal?day=${d.key}`);
  const openDayRef = useRef(openDayNow);
  openDayRef.current = openDayNow;
  // one function for the life of the screen, so the pages are not redrawn when a page turns
  const openDay = useCallback((d: DayInfo) => openDayRef.current(d), []);
  // The X: back to that day in the journal, or to the Library (with Reduce Motion it fades in)
  const close = () =>
    pie.close((moved) => (origin?.from === 'journal' && origin.day ? navigate(`/journal?day=${origin.day}`) : navigate('/', moved ? undefined : { back: 'overview' })));

  // ─── turning between periods ───
  // The periods are the pages of a book, turned with page-flip exactly as the journal's are (design canvas, "Overview,
  // turning to another month"): a finger swipe or drag curls the page over, ‹ › turn it the same way.
  const stageRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const pfRef = useRef<PageFlip | null>(null);
  // the book's pages, and what they were made for: page-flip owns them, React draws into them through portals
  const [book, setBook] = useState<{ els: HTMLElement[]; two: boolean; range: Range; periods: Date[] } | null>(null);
  const turning = useRef(false); // a page moved since the finger went down, so lifting it is not a tap on a day

  // Size the book from the stage, and again whenever it rotates.
  useLayoutEffect(() => {
    const stage = stageRef.current!;
    const update = () => {
      const next = { w: stage.clientWidth, h: stage.clientHeight, upright: window.innerWidth < window.innerHeight, desktop: isDesktop() };
      setStageSize((s) => (s && s.w === next.w && s.h === next.h && s.upright === next.upright && s.desktop === next.desktop ? s : next));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // page-flip owns (and on destroy removes) its element, so it gets one made here rather than one React renders.
  // Rotating or another range rebuilds the book, open on the same period.
  useLayoutEffect(() => {
    if (!layout) return;
    const { two, pw, ph } = layout;
    const host = hostRef.current!;
    const el = document.createElement('div');
    el.className = 'book-el';
    host.appendChild(el);
    const els = Array.from({ length: periods.length * (two ? 2 : 1) }, (_, i) => {
      const page = document.createElement('div');
      page.className = 'page ov-leaf ' + (two ? (i % 2 ? 'right' : 'left') : 'one');
      el.appendChild(page);
      return page;
    });
    const pf = new PageFlip(el, {
      width: pw,
      height: ph,
      size: 'stretch',
      // The host is two pages wide sideways and one upright; below 2 × minWidth page-flip shows one page at a time.
      minWidth: Math.round(pw * 0.6),
      maxWidth: pw,
      minHeight: Math.round(ph * 0.6),
      maxHeight: ph,
      showCover: false,
      usePortrait: true,
      // up and down scrolls the page; sideways turns it
      mobileScrollSupport: true,
      autoSize: true,
      // the journal's turn: its shadow, its 400 ms, its flick distance, no corner curl on hover
      drawShadow: true,
      maxShadowOpacity: 0.45,
      flippingTime: 400,
      startPage: two ? curRef.current * 2 : curRef.current,
      disableFlipByClick: true,
      swipeDistance: 100,
      showPageCorners: false,
      // the days are buttons: a swipe that starts on one still turns the page
      clickEventForward: false,
    });
    pf.loadFromHTML(els);
    plainBackOfTurningPage(pf);
    if (!two) {
      // page-flip works out two-page spreads even when it shows one page, and with an odd number of periods makes the
      // last one a hard back cover, which turns stiffly instead of curling: every page here is soft paper
      for (let i = 0; i < els.length; i++) (pf.getPage(i) as { setDensity(d: 'soft' | 'hard'): void }).setDensity('soft');
      // one page at a time, as the journal: a turn finishes past the middle, and going back is the forward curl mirrored
      finishPastMiddle(pf);
      mirrorTurnBack(pf, el);
    }
    noTapTurns(pf);
    const stopTouches = fingersTurnPages(pf, host);
    pf.on('changeState', (e) => {
      if (e.data !== 'read') turning.current = true;
    });
    pf.on('flip', (e) => {
      const i = two ? Math.floor(e.data / 2) : e.data;
      setTurned({ range, i });
      goRef.current(range, periods[i]);
    });
    pfRef.current = pf;
    setBook({ els, two, range, periods });
    return () => {
      stopTouches();
      pf.destroy();
      // The library's requestAnimationFrame loop has no stop; make it a no-op.
      (pf.getRender() as { render: () => void }).render = () => {};
      el.remove();
      pfRef.current = null;
    };
  }, [layout, range, periods]);

  /** ‹ › turn the page as a swipe does. */
  const step = (n: -1 | 1) => {
    const pf = pfRef.current;
    if (!pf || (n < 0 ? atStart : atEnd)) return;
    if (n < 0) pf.flipPrev();
    else pf.flipNext();
  };

  const title = periodTitle(range, shown);

  return (
    <>
      {pie.layer}
      <div ref={screenRef} className={'app overview' + (portrait ? ' portrait' : '') + (pie.moving ? ' moving-screen' : '')}>
        {/* One top row: ‹ period ›, the switch and a plain X at the top right (on the iPhone the switch takes the row below).
            There is no system back (the app never stacks screens), so the X is the way out. */}
        <h1 className="sr-only">Overview</h1>
        <div className="ov-controls">
          <div className="ov-period">
            <button className={'icon-btn' + (atStart ? ' off' : '')} type="button" aria-label={'Previous ' + range} aria-disabled={atStart} onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <span className="ov-title">
              <strong>{title}</strong>
            </span>
            <button className={'icon-btn' + (atEnd ? ' off' : '')} type="button" aria-label={'Next ' + range} aria-disabled={atEnd} onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </div>
          <nav className="ov-switch" aria-label="Overview period">
            <div className="tabs-inner" role="tablist">
              {RANGES.map((r) => (
                <button key={r} type="button" role="tab" className="tab" aria-selected={r === range} onClick={() => go(r, shown)}>
                  {RANGE_LABEL[r]}
                </button>
              ))}
            </div>
          </nav>
          <button className="icon-btn ov-close" type="button" aria-label="Close the overview" onClick={close}>
            <Close size={22} strokeWidth={2.2} />
          </button>
        </div>
        {/* The book: the top row stays put while its pages turn. A turn never counts as a tap on a day. */}
        <div
          className="ov-stage"
          ref={stageRef}
          onPointerDownCapture={() => {
            turning.current = false;
          }}
          onClickCapture={(e) => {
            if (!turning.current) return;
            turning.current = false;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <div ref={hostRef} className="ov-book" style={layout ? ({ width: layout.two ? layout.pw * 2 : layout.pw, height: layout.ph } as CSSProperties) : undefined} />
          {book?.els.map((el, i) => {
            const p = book.two ? Math.floor(i / 2) : i;
            // only the pages near the open one are drawn: those a turn can show
            const near = book.range === range && Math.abs(p - cur) <= 1;
            return createPortal(
              <LeafMemo range={book.range} start={near ? book.periods[p] : null} side={book.two ? (i % 2 ? 'right' : 'left') : 'one'} today={today} openDay={openDay} />,
              el,
              'l' + i,
            );
          })}
        </div>
      </div>
    </>
  );
}

type Side = 'left' | 'right' | 'one';

/** One page of the book: sideways Mood (left) or Habits (right); upright one page holding both, Mood above Habits. */
function Leaf({ range, start, side, today, openDay }: { range: Range; start: Date | null; side: Side; today: Date; openDay: (d: DayInfo) => void }) {
  if (!start) return null;
  const [from, to] = rangeBounds(range, start);
  const props = { days: daysIn(from, to, today), today, openDay, from };
  const mood = (
    <Page title="Mood">
      {range === 'week' && <WeekMood {...props} />}
      {range === 'month' && <MonthMood {...props} />}
      {range === 'quarter' && <QuarterMood {...props} />}
      {range === 'year' && <YearMood {...props} />}
    </Page>
  );
  const habits = (
    <Page title="Habits">
      <HabitsPage range={range} {...props} />
    </Page>
  );
  return (
    <div className="page-inner">
      {side === 'left' ? (
        mood
      ) : side === 'right' ? (
        habits
      ) : (
        <Sheet>
          {mood}
          {habits}
        </Sheet>
      )}
    </div>
  );
}

/** A page is drawn again only when what it shows changes, never while it turns. */
const LeafMemo = memo(Leaf, (a, b) => a.range === b.range && a.start?.getTime() === b.start?.getTime() && a.side === b.side && a.today.getTime() === b.today.getTime() && a.openDay === b.openDay);

/** Upright, the one page scrolls as a whole: Mood, then Habits. */
function Sheet({ children }: { children: ReactNode }) {
  const ref = useScrollIndicator<HTMLDivElement>('paper');
  return (
    <div className="ov-sheet" ref={ref}>
      {children}
    </div>
  );
}

type P = { days: DayInfo[]; today: Date; openDay: (d: DayInfo) => void; from: Date };

/** The band stays put; the body scrolls inside the page if a period has more than fits. */
function Page({ title, children }: { title: string; children: ReactNode }) {
  const bodyRef = useScrollIndicator<HTMLDivElement>('paper');
  return (
    <section className="ov-page" aria-label={title}>
      <div className="band">
        <h2>{title}</h2>
      </div>
      <div className="ov-body" ref={bodyRef}>{children}</div>
    </section>
  );
}

function MoodIcon({ d, size = 40 }: { d: DayInfo; size?: number }) {
  const m = d.entry.mood;
  const cls = 'emoji-circle' + (d.state === 'future' || d.state === 'pre' ? ' future' : m === null ? ' empty' : '') + (d.isToday ? ' today' : '');
  return (
    <span className={cls} style={{ width: size, height: size, borderRadius: size / 2 }}>
      {d.state === 'past' && m !== null && <img src={iconSrc(MOODS[m].icon)} alt={MOODS[m].label} />}
    </span>
  );
}

function MixList({ mix }: { mix: number[] }) {
  const max = Math.max(1, ...mix);
  return (
    <div className="flex flex-col gap-2">
      {mix.map((n, i) => (
        <div key={i} className="mix-row">
          {i < MOODS.length ? <img src={iconSrc(MOODS[i].icon)} alt="" /> : <span className="emoji-circle empty" style={{ width: 20, height: 20 }} />}
          <span>{MIX_LABELS[i]}</span>
          <span className="mix-bar">
            <span style={{ width: (n / max) * 100 + '%', background: MIX_COLORS[i] }} />
          </span>
          <span className="text-right tabular-nums">
            {n} {n === 1 ? 'day' : 'days'}
          </span>
        </div>
      ))}
    </div>
  );
}

function StackBar({ mix, height = 16 }: { mix: number[]; height?: number }) {
  const total = mix.reduce((a, b) => a + b, 0);
  return (
    <div className="stack-bar" style={{ height }} role="img" aria-label={mix.map((n, i) => `${MIX_LABELS[i]} ${n}`).join(', ')}>
      {total > 0 && mix.map((n, i) => n > 0 && <span key={i} style={{ width: (n / total) * 100 + '%', background: MIX_COLORS[i] }} />)}
    </div>
  );
}

function Legend({ mix, column }: { mix: number[]; column?: boolean }) {
  return (
    <div className={'legend' + (column ? ' flex-col' : '')}>
      {mix.map((n, i) => (
        <span key={i}>
          <i style={{ background: MIX_COLORS[i] }} />
          {MIX_LABELS[i]} {n}
        </span>
      ))}
    </div>
  );
}

// ─── mood pages ───────────────────────────────────────────────────────────────
/** "x of y days logged", counting only days from the journal start up to today. */
function Logged({ days }: { days: DayInfo[] }) {
  const past = days.filter((d) => d.state === 'past');
  const logged = past.filter((d) => d.entry.mood !== null).length;
  return (
    <p className="ov-note">
      {logged} of {past.length} {past.length === 1 ? 'day' : 'days'} logged
    </p>
  );
}

const isEmptyDay = (d: DayInfo) => d.state === 'past' && !d.isToday && d.entry.mood === null && !d.entry.habits_done.length;

function WeekMood({ days, openDay }: P) {
  const mix = moodMix(days);
  const empty = days.find(isEmptyDay);
  return (
    <>
      <div className="week-cols">
        {days.map((d) => (
          <button key={d.key} type="button" className={'week-col' + (d.state === 'pre' ? ' pre' : '')} disabled={d.state !== 'past'} onClick={() => openDay(d)} aria-label={d.date.toDateString()}>
            <span>{WEEKDAYS_SHORT[d.date.getDay()]}</span>
            <strong>{d.date.getDate()}</strong>
            {d.state === 'pre' ? <span className="before">Before</span> : <MoodIcon d={d} />}
            {d.isToday && <span className="tag">Today</span>}
          </button>
        ))}
      </div>
      <h3 className="ov-h">Mood mix</h3>
      <Logged days={days} />
      <MixList mix={mix} />
      {empty && <FillButton d={empty} openDay={openDay} />}
    </>
  );
}

function FillButton({ d, openDay }: { d: DayInfo; openDay: (d: DayInfo) => void }) {
  return (
    <button type="button" className="fill-btn" onClick={() => openDay(d)}>
      {WEEKDAYS[d.date.getDay()]} {pad(d.date.getDate())}/{pad(d.date.getMonth() + 1)} is still empty, fill it in
    </button>
  );
}

function MonthMood({ days, openDay }: P) {
  const lead = (days[0].date.getDay() + 6) % 7;
  const mix = moodMix(days);
  const empty = days.find(isEmptyDay);
  return (
    <>
      <div className="month-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => (
          <span key={i} className="cal-dow">{w}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={'p' + i} className="month-cell lead" />
        ))}
        {days.map((d) => {
          const m = d.entry.mood;
          const cls = 'month-cell' + (d.state === 'pre' ? ' pre' : d.state === 'future' ? ' future' : m === null ? ' empty' : '') + (d.isToday ? ' today' : '');
          return (
            <button key={d.key} type="button" className={cls} disabled={d.state !== 'past'} onClick={() => openDay(d)} aria-label={d.date.toDateString()}>
              <span>{d.date.getDate()}</span>
              {d.state === 'past' && m !== null && <img src={iconSrc(MOODS[m].icon)} alt={MOODS[m].label} />}
            </button>
          );
        })}
      </div>
      <h3 className="ov-h">Mood mix</h3>
      <Logged days={days} />
      <StackBar mix={mix} />
      <Legend mix={mix} />
      {empty && <FillButton d={empty} openDay={openDay} />}
    </>
  );
}

function QuarterMood({ days }: P) {
  const months = [0, 1, 2].map((i) => {
    const m = (days[0].date.getMonth() + i) % 12;
    return days.filter((d) => d.date.getMonth() === m);
  });
  return (
    <div className="q-cards">
      {months.map((md) => {
        const mix = moodMix(md);
        const top = topMood(mix);
        // every mood counts as logged, Sick included; only the last entry (not logged) is left out
        const logged = mix.slice(0, MOODS.length).reduce((a, b) => a + b, 0);
        const future = md.every((d) => d.state !== 'past');
        const name = MONTHS[md[0].date.getMonth()];
        return (
          <div key={name} className={'q-card' + (future ? ' future' : '')}>
            <strong>{name}</strong>
            {future ? (
              <span>Not yet</span>
            ) : (
              <>
                {top !== null && <img src={iconSrc(MOODS[top].icon)} alt="" width={34} height={34} />}
                <span>{top !== null ? 'Mostly ' + MOODS[top].label.toLowerCase() : 'Nothing logged'}</span>
                <div className="w-full">
                  <StackBar mix={mix} height={8} />
                </div>
                <span>{logged} days logged</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

function YearMood({ days, openDay, from }: P) {
  const y = from.getFullYear();
  const byKey = new Map(days.map((d) => [d.key, d]));
  const mix = moodMix(days);
  const top = topMood(mix);
  return (
    <div className="year-wrap">
      <div className="pixels" role="grid" aria-label={`Year in pixels, ${y}`}>
        <span className="lbl" />
        {MON.map((m) => (
          <span key={m} className="lbl">{m[0]}</span>
        ))}
        {Array.from({ length: 31 }, (_, r) => (
          <PixelRow key={r} r={r} y={y} byKey={byKey} openDay={openDay} />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="ov-h">Most common so far</h3>
        {top !== null ? (
          <div className="flex items-center gap-2">
            <img src={iconSrc(MOODS[top].icon)} alt="" width={34} height={34} />
            <strong>{MOODS[top].label}</strong>
          </div>
        ) : (
          <span>Nothing logged yet</span>
        )}
        <Legend mix={mix} column />
      </div>
    </div>
  );
}

function PixelRow({ r, y, byKey, openDay }: { r: number; y: number; byKey: Map<string, DayInfo>; openDay: (d: DayInfo) => void }) {
  return (
    <>
      <span className="lbl">{(r + 1) % 5 === 0 || r === 0 ? r + 1 : ''}</span>
      {Array.from({ length: 12 }, (_, m) => {
        if (r + 1 > daysInMonth(y, m)) return <span key={m} />;
        const d = byKey.get(`${y}-${pad(m + 1)}-${pad(r + 1)}`)!;
        if (d.state === 'pre') return <span key={m} className="px-pre" />;
        if (d.state === 'future') return <span key={m} className="px-future" />;
        const mood = d.entry.mood;
        return (
          <button
            key={m}
            type="button"
            aria-label={d.date.toDateString()}
            className={mood === null ? 'px-empty' : ''}
            style={mood !== null ? { background: MOODS[mood].color } : undefined}
            onClick={() => openDay(d)}
          />
        );
      })}
    </>
  );
}

// ─── habits page ──────────────────────────────────────────────────────────────
function Ring({ ratio }: { ratio: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg width="88" height="88" viewBox="0 0 88 88" role="img" aria-label={pct(ratio) + ' of habits done'}>
      <circle cx="44" cy="44" r={r} fill="none" stroke="rgba(201,151,28,0.18)" strokeWidth="10" />
      <circle cx="44" cy="44" r={r} fill="none" stroke="#C9971C" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${c * ratio} ${c}`} transform="rotate(-90 44 44)" />
      <text x="44" y="49" textAnchor="middle" fontSize="17" fontWeight="700" fill="#3A2E0A">
        {pct(ratio)}
      </text>
    </svg>
  );
}

function HabitsPage({ range, days, openDay }: P & { range: Range }) {
  const habits = habitsFor(days);
  const s = habitStats(days, habits);
  // The name sits in its own span so that a name too long for its column ends in an ellipsis.
  const HName = ({ i }: { i: number }) => (
    <span className="hname" style={weekOrder(i, 0)}>
      <img src={iconSrc(habits[i].icon)} alt="" />
      <span className="hname-text">{habits[i].name}</span>
    </span>
  );
  return (
    <>
      <div className="ring-row">
        <Ring ratio={s.ratio} />
        <div>
          <p>
            <b>{s.total}</b> of {s.possible} check-ins so far
          </p>
          {s.best && (
            <p>
              Best: <b>{s.best.habit.name}</b> ({s.best.done}/{s.best.of})
            </p>
          )}
          {s.weakest && (
            <p>
              Needs love: <b>{s.weakest.habit.name}</b> ({s.weakest.done}/{s.weakest.of})
            </p>
          )}
        </div>
      </div>

      {range === 'week' && (
        <div className="hgrid week">
          <span className="corner" />
          {days.map((d) => (
            <span key={d.key} className="text-center text-xs" style={{ color: '#6B5414' }}>
              {WEEKDAYS_SHORT[d.date.getDay()][0]}
            </span>
          ))}
          <span className="corner" />
          {habits.map((h, i) => (
            <HabitWeekRow key={h.id} i={i} HName={HName} days={days} habitId={h.id} done={s.per[i].done} of={s.per[i].of} openDay={openDay} />
          ))}
        </div>
      )}

      {range === 'month' && (
        <div className="flex flex-col gap-3">
          {habits.map((h, i) => (
            <div key={h.id} className="flex flex-col gap-1">
              <div className="flex justify-between text-sm">
                <HName i={i} />
                <span className="cnt font-semibold tabular-nums">
                  {s.per[i].done}/{s.per[i].of}
                </span>
              </div>
              <div className="sq-row">
                {days.map((d) => (
                  <span key={d.key} title={d.date.toDateString()} className={'sq' + (d.state === 'pre' ? ' pre' : d.state === 'future' ? ' future' : d.entry.habits_done.includes(h.id) ? ' on' : '')} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {range === 'quarter' && <QuarterTable days={days} habits={habits} HName={HName} />}

      {range === 'year' && (
        <div className="hgrid" style={{ gridTemplateColumns: '1.4fr auto 44px' }}>
          {habits.map((h, i) => (
            <YearHabitRow key={h.id} i={i} HName={HName} days={days} habitId={h.id} done={s.per[i].done} />
          ))}
        </div>
      )}
    </>
  );
}

type HN = (p: { i: number }) => ReactNode;

/**
 * Where a piece of habit row `i` goes when the Week grid is narrow (a phone).
 * There the grid is seven day columns, and each habit takes two lines: its name
 * (0) and total (1) on the first, its seven day dots (2) on the second. The
 * stylesheet reads --o only at that width; wider, the pieces keep their own
 * order, name then dots then total, on one line.
 */
const weekOrder = (i: number, piece: 0 | 1 | 2) => ({ '--o': (i + 1) * 3 + piece }) as CSSProperties;

function HabitWeekRow({ i, HName, days, habitId, done, of, openDay }: { i: number; HName: HN; days: DayInfo[]; habitId: string; done: number; of: number; openDay: (d: DayInfo) => void }) {
  return (
    <>
      <HName i={i} />
      {days.map((d) => {
        const on = d.state === 'past' && d.entry.habits_done.includes(habitId);
        return (
          <button key={d.key} type="button" className="hday border-none bg-transparent p-0" disabled={d.state !== 'past'} onClick={() => openDay(d)} aria-label={d.date.toDateString()} style={weekOrder(i, 2)}>
            <span className={'tick ' + (on ? 'on' : d.state === 'past' ? 'off' : d.state)}>{on && <Check size={14} />}</span>
          </button>
        );
      })}
      <span className="cnt" style={weekOrder(i, 1)}>
        {done}/{of}
      </span>
    </>
  );
}

function QuarterTable({ days, habits, HName }: { days: DayInfo[]; habits: ReturnType<typeof habitsFor>; HName: HN }) {
  const months = [0, 1, 2].map((k) => days.filter((d) => d.date.getMonth() === (days[0].date.getMonth() + k) % 12));
  return (
    <div className="hgrid" style={{ gridTemplateColumns: '1.4fr repeat(3, 1fr) 54px' }}>
      <span />
      {months.map((md) => (
        <span key={md[0].key} className="text-xs font-semibold" style={{ color: '#6B5414' }}>
          {MON[md[0].date.getMonth()]}
        </span>
      ))}
      <span className="text-xs font-semibold text-right" style={{ color: '#6B5414' }}>
        Total
      </span>
      {habits.map((h, i) => {
        const total = days.filter((d) => d.state === 'past' && d.entry.habits_done.includes(h.id)).length;
        return (
          <QuarterRow key={h.id} i={i} HName={HName} months={months} habitId={h.id} total={total} />
        );
      })}
    </div>
  );
}

function QuarterRow({ i, HName, months, habitId, total }: { i: number; HName: HN; months: DayInfo[][]; habitId: string; total: number }) {
  return (
    <>
      <HName i={i} />
      {months.map((md) => {
        const past = md.filter((d) => d.state === 'past');
        const done = past.filter((d) => d.entry.habits_done.includes(habitId)).length;
        const r = past.length ? done / past.length : 0;
        return (
          <span key={md[0].key} className="flex flex-col gap-1 pr-2">
            <span className="tabular-nums">{past.length ? pct(r) : '–'}</span>
            <span className="mix-bar" style={{ height: 6 }}>
              <span style={{ width: r * 100 + '%', background: '#C9971C' }} />
            </span>
          </span>
        );
      })}
      <span className="cnt">{total} d</span>
    </>
  );
}

function YearHabitRow({ i, HName, days, habitId, done }: { i: number; HName: HN; days: DayInfo[]; habitId: string; done: number }) {
  return (
    <>
      <HName i={i} />
      <span className="bars12" aria-hidden="true">
        {Array.from({ length: 12 }, (_, m) => {
          const inMonth = days.filter((d) => d.date.getMonth() === m);
          const past = inMonth.filter((d) => d.state === 'past');
          if (!past.length) return <span key={m} className={inMonth.some((d) => d.state === 'future') ? 'future' : 'pre'} />;
          const r = past.filter((d) => d.entry.habits_done.includes(habitId)).length / past.length;
          return <span key={m} style={{ height: Math.max(1, r * 34) }} title={`${MON[m]}: ${pct(r)}`} />;
        })}
      </span>
      <span className="cnt">{done} d</span>
    </>
  );
}
