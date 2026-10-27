import { useState } from 'react';
import { addDays, daysInMonth, mondayOf, MONTHS, sameDay } from '@/lib/dates';
import { ChevronLeft, ChevronRight } from './Icons';

/**
 * A Monday-first month calendar. With `weeks`, whole weeks are the picking
 * unit (the planner's week picker); otherwise single days are.
 */
export function MonthCalendar({
  initial,
  selected,
  today,
  onPick,
  isEnabled = () => true,
  hasDot = () => false,
  weeks = false,
}: {
  initial: Date;
  selected: Date;
  today: Date;
  onPick: (d: Date) => void;
  isEnabled?: (d: Date) => boolean;
  hasDot?: (d: Date) => boolean;
  weeks?: boolean;
}) {
  const [month, setMonth] = useState(() => new Date(initial.getFullYear(), initial.getMonth(), 1));
  const y = month.getFullYear();
  const m = month.getMonth();
  const first = mondayOf(month);
  const rows = Math.ceil((daysInMonth(y, m) + ((month.getDay() + 6) % 7)) / 7);
  const shift = (n: number) => setMonth(new Date(y, m + n, 1));

  return (
    <div className="cal">
      <div className="cal-head">
        <button className="icon-btn" type="button" aria-label="Previous month" onClick={() => shift(-1)}>
          <ChevronLeft size={20} />
        </button>
        <strong>
          {MONTHS[m]} {y}
        </strong>
        <button className="icon-btn" type="button" aria-label="Next month" onClick={() => shift(1)}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="cal-grid" role="grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={i} className="cal-dow" aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: rows }, (_, r) => {
          const monday = addDays(first, r * 7);
          const weekSel = weeks && sameDay(monday, mondayOf(selected));
          const weekNow = weeks && sameDay(monday, mondayOf(today));
          const Row = weeks ? 'button' : 'div';
          return (
            <Row
              key={r}
              className={'cal-row' + (weeks ? ' weeks' : '') + (weekSel ? ' sel' : '') + (weekNow ? ' now' : '')}
              {...(weeks ? { type: 'button' as const, onClick: () => onPick(monday), 'aria-label': 'Week of ' + monday.toDateString() } : { role: 'row' })}
            >
              {Array.from({ length: 7 }, (_, c) => {
                const d = addDays(monday, c);
                const out = d.getMonth() !== m;
                const enabled = isEnabled(d);
                const cls = ['cal-day', out && 'out', !weeks && sameDay(d, selected) && 'sel', !weeks && sameDay(d, today) && 'now', weeks && c === 0 && hasDot(monday) && 'dot', !weeks && hasDot(d) && 'dot']
                  .filter(Boolean)
                  .join(' ');
                return weeks ? (
                  <span key={c} className={cls}>{d.getDate()}</span>
                ) : (
                  <button key={c} type="button" className={cls} disabled={!enabled} aria-label={d.toDateString()} onClick={() => onPick(d)}>
                    {d.getDate()}
                  </button>
                );
              })}
            </Row>
          );
        })}
      </div>
    </div>
  );
}
