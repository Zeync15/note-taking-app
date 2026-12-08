import { createContext, memo, useContext, useRef, type CSSProperties, type ReactNode } from 'react';
import { journal, useStore } from '@/lib/stores';
import { bandDate, dayAt, WEEKDAYS, MONTHS, ymd } from '@/lib/dates';
import { MOODS, iconSrc } from '@/lib/assets';
import { useScrollIndicator } from '@/lib/scroll';
import { InkCanvas, InkSnapshot } from './InkCanvas';
import { typedStartLine } from './TypingSheet';

/**
 * One page per day, at every size (decided 16 November 2026): index 0 is the
 * inside cover, and from then on page i is day i.
 */
export const pageCount = (nDays: number) => nDays + 1;
export const dayOfPage = (index: number) => index;
export const firstPageOf = (dayIdx: number) => dayIdx;
export const pageClass = (index: number) => 'page' + (index === 0 ? ' inside-cover' : '');

/** Zoom on the iPhone: the page at 250%, panned along its lines. */
export const ZOOM = 2.5;

/**
 * What each page draws besides its own day: the controls in the band's top row
 * (`left`: the Pencil tools; `right`: overview, calendar, ⋯ and the close X), the
 * zoom state of the day in view, and whether the day is typed with the keyboard (the iPhone).
 */
export const BarContext = createContext<{
  left: ReactNode;
  right: ReactNode;
  zoomedDay: number | null;
  onUnzoom: () => void;
  typing: boolean;
} | null>(null);

/**
 * What was typed on the iPhone, on the ruled lines: print in the ink colour, one line clear under any Pencil ink,
 * measured against the page width like ink (16 on the iPhone), so lines break where they did on the phone at every
 * size. An empty day on the iPhone says "Tap to write". In a still copy it is scrolled up by `sy`, as the page was.
 */
function TypedText({ day, hint, sy }: { day: string; hint: boolean; sy?: number }) {
  const e = journal.get(day);
  if (!e.text && !hint) return null;
  const style = { '--start': typedStartLine(e.strokes), transform: sy ? `translateY(${-sy}px)` : undefined } as CSSProperties;
  return (
    <div className="typed" style={style}>
      {e.text || (!e.strokes.length && <span className="typed-hint">Tap to write</span>)}
    </div>
  );
}

function PageBar({ live }: { live: boolean }) {
  const bar = useContext(BarContext);
  if (!bar) return <div className="band-bar" />;
  return (
    // the opening and closing scenes show the controls too, but nothing in them responds there
    <div className="band-bar" inert={!live}>
      <div className="bar-side">{bar.left}</div>
      <div className="bar-side end">{bar.right}</div>
    </div>
  );
}

/** Mood radio group and habit toggles, beside the date sideways and on their own row upright. */
function Trackers({ day, live }: { day: string; live: boolean }) {
  const e = journal.get(day);
  return (
    <div className="trackers">
      <div role="radiogroup" aria-label="Mood" className="tr-group">
        {MOODS.map((m) => (
          <button
            key={m.value}
            type="button"
            role="radio"
            aria-label={m.label}
            aria-checked={e.mood === m.value}
            tabIndex={live ? 0 : -1}
            className={e.mood !== null && e.mood !== m.value ? 'faded' : ''}
            onClick={live ? () => journal.setMood(day, m.value) : undefined}
          >
            <img src={iconSrc(m.icon)} alt="" draggable={false} />
          </button>
        ))}
      </div>
      <span className="divider" aria-hidden="true" />
      <div role="group" aria-label="Habits" className="tr-group">
        {journal.activeHabits.map((h) => (
          <button
            key={h.id}
            type="button"
            className="habit"
            aria-label={h.name}
            aria-pressed={e.habits_done.includes(h.id)}
            tabIndex={live ? 0 : -1}
            onClick={live ? () => journal.toggleHabit(day, h.id) : undefined}
          >
            <span className="disc">
              <img src={iconSrc(h.icon)} alt="" draggable={false} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Contents of one book page: the yellow band across the whole page (controls on
 * the top row; the date, mood and habits under them), then the day's writing.
 * Far-away pages render as plain paper. A `copy` is the page drawn still, for the
 * opening and closing book: its writing scrolled down by `sy`, as the live page was.
 */
export const JournalPage = memo(function JournalPage({
  index,
  nDays,
  todayIndex,
  live,
  near,
  copy,
}: {
  index: number;
  nDays: number;
  todayIndex: number;
  live: boolean;
  near: boolean;
  copy?: { sy: number };
}) {
  useStore(journal);
  const bar = useContext(BarContext);
  const writingRef = useRef<HTMLDivElement>(null);
  useScrollIndicator('paper', writingRef);
  if (index === 0)
    return (
      <div className="page-inner center">
        <div className="cover-label">
          <strong>Daily journal</strong>
          <span>from 1 October 2026</span>
        </div>
      </div>
    );
  if (index >= pageCount(nDays)) return null;
  const dIdx = dayOfPage(index);
  const d = dayAt(dIdx);
  const day = ymd(d);
  const zoomed = live && bar?.zoomedDay === dIdx;
  return (
    <div className="page-inner" aria-label={`${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`}>
      <div className="band">
        {near ? <PageBar live={live} /> : <div className="band-bar" />}
        <div className="band-row">
          <div className="band-date">
            <span className="date">{bandDate(d)}</span>
            {dIdx === todayIndex && <span className="tag">Today</span>}
          </div>
          {near ? <Trackers day={day} live={live} /> : <div className="trackers" />}
        </div>
      </div>
      <div className="writing-wrap">
        <div
          ref={writingRef}
          className={'writing paper-' + journal.settings.paper_style + (zoomed ? ' zoomed' : '')}
          data-day={copy ? undefined : day}
          style={copy ? ({ '--sy': copy.sy + 'px' } as CSSProperties) : undefined}
        >
          {near && <TypedText day={day} hint={!!bar?.typing} sy={copy?.sy} />}
          {near && (copy ? <InkSnapshot day={day} sy={copy.sy} /> : <InkCanvas day={day} live={live} />)}
        </div>
        {zoomed && (
          <div className="zoom-bar">
            <button type="button" className="zoom-pill" aria-label="Zoomed to 250 percent. Fit the page" onClick={bar?.onUnzoom}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M20 20l-4.2-4.2M8.5 11h5M11 8.5v5" />
              </svg>
              250%
            </button>
            <span className="zoom-hint">Drag to read on · pinch to fit</span>
          </div>
        )}
      </div>
    </div>
  );
});
