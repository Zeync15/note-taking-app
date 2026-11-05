import { createContext, memo, useContext, type ReactNode, type UIEvent } from 'react';
import { journal, useStore } from '@/lib/stores';
import { bandDate, dayAt, WEEKDAYS, MONTHS, ymd } from '@/lib/dates';
import { MOODS, iconSrc } from '@/lib/assets';
import { InkCanvas } from './InkCanvas';

/**
 * Index 0 is the inside cover and 1 a blank leaf; from then on each day takes
 * two pages, 2d on the left and 2d + 1 on the right, so a spread is one day.
 */
export const pageCount = (nDays: number) => 2 * nDays + 2;
export const dayOfPage = (index: number) => Math.floor(index / 2);
export const firstPageOf = (dayIdx: number) => 2 * dayIdx;
export const pageClass = (index: number) => 'page ' + (index % 2 ? 'odd' : 'even') + (index === 0 ? ' inside-cover' : index === 1 ? ' blank' : '');

/**
 * The journal's controls, drawn in the top row of each page's band so they turn
 * with the page. Sideways the left page holds `left` and the right page `right`;
 * upright, where one page shows at a time, every page holds both.
 */
export const BarContext = createContext<{ upright: boolean; left: ReactNode; right: ReactNode } | null>(null);

function PageBar({ second, live }: { second: boolean; live: boolean }) {
  const bar = useContext(BarContext);
  if (!bar) return <div className="band-bar" />;
  return (
    // the turning and closing scenes show the controls too, but nothing in them responds there
    <div className="band-bar" inert={!live}>
      {(bar.upright || !second) && <div className="bar-side">{bar.left}</div>}
      {(bar.upright || second) && <div className="bar-side end">{bar.right}</div>}
    </div>
  );
}

/** Mood radio group and habit toggles, on the second page of the day. */
function Trackers({ day, live }: { day: string; live: boolean }) {
  const e = journal.get(day);
  return (
    <div className="trackers">
      <div role="radiogroup" aria-label="Mood" className="flex">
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
      <div role="group" aria-label="Habits" className="flex">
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

/** The two pages of a day scroll together, so writing that crosses the spine stays in line. */
function syncScroll(e: UIEvent<HTMLDivElement>) {
  const el = e.currentTarget;
  for (const other of el.closest('.book-el')?.querySelectorAll<HTMLElement>(`.writing[data-day="${el.dataset.day}"]`) ?? [])
    if (other !== el && other.scrollTop !== el.scrollTop) other.scrollTop = el.scrollTop;
}

/**
 * Contents of one book page (see pageCount for the layout). The first page of a
 * day has the date, the second the mood and habits; the writing runs across both.
 * Far-away pages render as plain paper.
 */
export const JournalPage = memo(function JournalPage({ index, nDays, todayIndex, live, near }: { index: number; nDays: number; todayIndex: number; live: boolean; near: boolean }) {
  useStore(journal);
  if (index === 0)
    return (
      <div className="page-inner center">
        <div className="cover-label">
          <strong>Daily journal</strong>
          <span>from 1 October 2026</span>
        </div>
      </div>
    );
  if (index === 1 || index >= pageCount(nDays)) return null;
  const dIdx = dayOfPage(index);
  const second = index % 2 === 1;
  const d = dayAt(dIdx);
  const day = ymd(d);
  return (
    <div className="page-inner" aria-label={`${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}, page ${second ? 2 : 1} of 2`}>
      <div className="band">
        {near ? <PageBar second={second} live={live} /> : <div className="band-bar" />}
        <div className="band-main">
          {second ? (
            near ? <Trackers day={day} live={live} /> : <div className="trackers" />
          ) : (
            <div className="band-date">
              <span className="date">{bandDate(d)}</span>
              {dIdx === todayIndex && <span className="tag">Today</span>}
            </div>
          )}
        </div>
      </div>
      <div className={'writing paper-' + journal.settings.paper_style} data-day={day} onScroll={live ? syncScroll : undefined}>
        {near && <InkCanvas day={day} side={second ? 1 : 0} live={live} />}
      </div>
    </div>
  );
});
