import { memo } from 'react';
import { journal, useStore } from '@/lib/stores';
import { bandDate, dayAt, WEEKDAYS, MONTHS, ymd } from '@/lib/dates';
import { MOODS, iconSrc } from '@/lib/assets';
import { InkCanvas } from './InkCanvas';

export const pageClass = (index: number, nDays: number) => 'page ' + (index % 2 ? 'odd' : 'even') + (index === 0 ? ' inside-cover' : index > nDays ? ' blank' : '');

/** Band: room for the journal's controls, then the date, Today tag, mood radio group and habit toggles. */
function Band({ date, isToday, live }: { date: Date; isToday: boolean; live: boolean }) {
  const day = ymd(date);
  const e = journal.get(day);
  return (
    <div className="band">
      <div className="band-bar" />
      <div className="band-main">
        <div className="band-date">
          <span className="date">{bandDate(date)}</span>
          {isToday && <span className="tag">Today</span>}
        </div>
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
      </div>
    </div>
  );
}

/**
 * Contents of one book page: index 0 is the inside cover, 1..nDays are days,
 * anything after is the blank back page. Far-away pages render as plain paper.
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
  if (index > nDays) return null;
  const d = dayAt(index);
  const day = ymd(d);
  return (
    <div className="page-inner" aria-label={`${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`}>
      {near ? <Band date={d} isToday={index === todayIndex} live={live} /> : <div className="band"><div className="band-bar" /><div className="band-main"><div className="band-date"><span className="date">{bandDate(d)}</span></div><div className="trackers" /></div></div>}
      <div className={'writing paper-' + journal.settings.paper_style}>{near && <InkCanvas day={day} live={live} />}</div>
    </div>
  );
});
