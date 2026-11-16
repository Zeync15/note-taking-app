import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MON, ymd } from '@/lib/dates';
import { planner } from '@/lib/stores';
import type { Horizon } from '@/lib/types';
import { HZ } from '@/lib/assets';
import { MonthCalendar } from '@/components/MonthCalendar';
import { ChevronLeft, ChevronRight } from '@/components/Icons';
import { useScrollIndicator } from '@/lib/scroll';
import { monthOffset, period, quarterOffset, weekOffset, yearOffset, type Period } from './periods';

const SHEET_TITLES: Record<Horizon, string> = { week: 'Jump to a week', month: 'Jump to a month', quarter: 'Jump to a quarter', year: 'Jump to a year', long: 'Long-term goals' };

/** The jump-to list as a bottom sheet, each period with how much is left to do on it; `onNew` adds a "+ New goal" cell. */
export function PeriodSheet({ h, p, off, now, onPick, onNew, onClose }: { h: Horizon; p: Period; off: number; now: Date; onPick: (off: number) => void; onNew?: () => void; onClose: () => void }) {
  const gridRef = useScrollIndicator<HTMLDivElement>('desk');
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);

  const topics = planner.topics;
  let offs: number[];
  if (h === 'week') offs = [-3, -2, -1, 0, 1, 2, 3, 4].map((d) => off + d);
  else if (h === 'month') offs = MON.map((_, m) => monthOffset(p.year, m, now));
  else if (h === 'quarter') offs = [0, 1, 2, 3].map((q) => quarterOffset(p.year, q, now));
  else if (h === 'year') offs = [-1, 0, 1, 2].map((d) => off + d);
  else offs = topics.map((_, i) => i);
  const cols = h === 'month' ? 3 : h === 'quarter' || h === 'year' ? 2 : 1;

  return createPortal(
    <div className="sheet-wrap">
      <button type="button" className="sheet-scrim" aria-label="Close" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={SHEET_TITLES[h]}>
        <div className="sheet-grab" aria-hidden="true" />
        <div className="sheet-head">
          <strong>{SHEET_TITLES[h]}</strong>
          <button type="button" className="sheet-done" onClick={onClose}>
            Done
          </button>
        </div>
        {(h === 'month' || h === 'quarter') && <span className="sheet-year">{p.year}</span>}
        <div ref={gridRef} className={'sheet-grid' + (cols > 1 ? ' c' : '')} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {offs.map((o) => {
            const sp = period(h, o, now, topics);
            if (!sp) return null;
            const left = planner.itemsOf(planner.note(h, sp.key)?.id).filter((i) => !i.done && i.text.trim()).length;
            const meta = [h !== 'long' && o === 0 ? 'Now' : '', left ? `${left} to do` : ''].filter(Boolean).join(' · ') || (h === 'month' || h === 'quarter' ? 'Empty' : sp.sub);
            const label = h === 'month' ? MON[sp.index] : h === 'quarter' ? `Q${sp.index + 1}` : sp.title;
            const sel = o === off;
            return (
              <button
                key={sp.key}
                type="button"
                className={'sheet-cell' + (sel ? ' sel' : '')}
                aria-current={sel ? 'true' : undefined}
                style={sel ? { background: HZ[h].note, borderColor: HZ[h].ink } : undefined}
                onClick={() => onPick(o)}
              >
                <span className="lbl">{label}</span>
                <span className="meta">{meta}</span>
              </button>
            );
          })}
          {onNew && (
            <button type="button" className="sheet-cell new" onClick={onNew}>
              <span className="lbl">+ New goal</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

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
