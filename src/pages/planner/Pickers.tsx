import { useState } from 'react';
import { MON, ymd } from '@/lib/dates';
import { planner } from '@/lib/stores';
import type { Horizon } from '@/lib/types';
import { HZ } from '@/lib/assets';
import { MonthCalendar } from '@/components/MonthCalendar';
import { ChevronLeft, ChevronRight } from '@/components/Icons';
import { monthOffset, quarterOffset, weekOffset, yearOffset, type Period } from './periods';

function YearNav({ label, onShift }: { label: string; onShift: (n: number) => void }) {
  return (
    <div className="cal-head">
      <button className="icon-btn" type="button" aria-label="Earlier" onClick={() => onShift(-1)}>
        <ChevronLeft size={20} />
      </button>
      <strong>{label}</strong>
      <button className="icon-btn" type="button" aria-label="Later" onClick={() => onShift(1)}>
        <ChevronRight size={20} />
      </button>
    </div>
  );
}

/** Jump-to pickers for each horizon: week calendar, month, quarter and year grids. */
export function Picker({ h, p, off, now, onPick }: { h: Horizon; p: Period; off: number; now: Date; onPick: (off: number) => void }) {
  const [year, setYear] = useState(h === 'year' ? now.getFullYear() + off - 4 : p.year);
  const snap = (
    <button className="pill" type="button" onClick={() => onPick(0)}>
      {HZ[h].now}
    </button>
  );

  if (h === 'week') {
    const monday = new Date(+p.key.slice(2, 6), +p.key.slice(7, 9) - 1, +p.key.slice(10, 12));
    return (
      <div className="menu">
        <MonthCalendar weeks initial={monday} selected={monday} today={now} hasDot={(m) => planner.hasItems('week', 'w-' + ymd(m))} onPick={(m) => onPick(weekOffset(m, now))} />
        {snap}
      </div>
    );
  }

  if (h === 'month') {
    return (
      <div className="menu">
        <YearNav label={String(year)} onShift={(n) => setYear(year + n)} />
        <div className="picker-grid">
          {MON.map((m, i) => {
            const o = monthOffset(year, i, now);
            const key = `m-${year}-${String(i + 1).padStart(2, '0')}`;
            return (
              <button key={m} type="button" className={'picker-cell' + (o === off ? ' sel' : '') + (o === 0 ? ' now' : '') + (planner.hasItems('month', key) ? ' dot' : '')} onClick={() => onPick(o)}>
                {m}
              </button>
            );
          })}
        </div>
        {snap}
      </div>
    );
  }

  if (h === 'quarter') {
    return (
      <div className="menu">
        <YearNav label={String(year)} onShift={(n) => setYear(year + n)} />
        <div className="picker-grid q">
          {[0, 1, 2, 3].map((q) => {
            const o = quarterOffset(year, q, now);
            return (
              <button key={q} type="button" className={'picker-cell' + (o === off ? ' sel' : '') + (o === 0 ? ' now' : '') + (planner.hasItems('quarter', `q-${year}-${q + 1}`) ? ' dot' : '')} onClick={() => onPick(o)}>
                Q{q + 1} <small>{MON[q * 3]} – {MON[q * 3 + 2]}</small>
              </button>
            );
          })}
        </div>
        {snap}
      </div>
    );
  }

  // year: a grid of nine years, paged by nine
  return (
    <div className="menu">
      <YearNav label={`${year} – ${year + 8}`} onShift={(n) => setYear(year + 9 * n)} />
      <div className="picker-grid">
        {Array.from({ length: 9 }, (_, i) => year + i).map((y) => {
          const o = yearOffset(y, now);
          return (
            <button key={y} type="button" className={'picker-cell' + (o === off ? ' sel' : '') + (o === 0 ? ' now' : '') + (planner.hasItems('year', 'y-' + y) ? ' dot' : '')} onClick={() => onPick(o)}>
              {y}
            </button>
          );
        })}
      </div>
      {snap}
    </div>
  );
}
