import { addDays, daysInMonth, isoWeek, MON, MONTHS, mondayOf, ymd } from '@/lib/dates';
import type { GoalTopic, Horizon } from '@/lib/types';

export interface Period {
  key: string; // notes.period_key
  title: string;
  sub: string;
  topic?: GoalTopic;
  year: number; // the year the period sits in (for month and quarter tabs)
  index: number; // month 0-11, quarter 0-3, topic position
}

/** The period `off` steps away from the current one (null past the last topic). */
export function period(h: Horizon, off: number, now: Date, topics: GoalTopic[]): Period | null {
  if (h === 'week') {
    const m = addDays(mondayOf(now), 7 * off);
    const e = addDays(m, 6);
    const title = m.getMonth() === e.getMonth() ? `${m.getDate()} – ${e.getDate()} ${MON[m.getMonth()]}` : `${m.getDate()} ${MON[m.getMonth()]} – ${e.getDate()} ${MON[e.getMonth()]}`;
    const [wy, wn] = isoWeek(m);
    return { key: 'w-' + ymd(m), title, sub: `Week ${wn}, ${wy}`, year: m.getFullYear(), index: 0 };
  }
  if (h === 'month') {
    const d = new Date(now.getFullYear(), now.getMonth() + off, 1);
    const y = d.getFullYear();
    const mo = d.getMonth();
    return { key: `m-${y}-${String(mo + 1).padStart(2, '0')}`, title: `${MONTHS[mo]} ${y}`, sub: `1 – ${daysInMonth(y, mo)} ${MON[mo]}`, year: y, index: mo };
  }
  if (h === 'quarter') {
    const q0 = Math.floor(now.getMonth() / 3) + off;
    const y = now.getFullYear() + Math.floor(q0 / 4);
    const q = ((q0 % 4) + 4) % 4;
    return { key: `q-${y}-${q + 1}`, title: `Q${q + 1} ${y}`, sub: `${MON[q * 3]} – ${MON[q * 3 + 2]}`, year: y, index: q };
  }
  if (h === 'year') {
    const y = now.getFullYear() + off;
    return { key: 'y-' + y, title: String(y), sub: `Jan – Dec ${y}`, year: y, index: 0 };
  }
  const t = topics[off];
  if (!t) return null;
  return { key: 'l-' + t.id, title: t.title, sub: `Long-term goal, ${off + 1} of ${topics.length}`, topic: t, year: 0, index: off };
}

/** Offsets from the current period, for jumping from tabs and pickers. */
export const weekOffset = (monday: Date, now: Date) => Math.round((mondayOf(monday).getTime() - mondayOf(now).getTime()) / (7 * 864e5));
export const monthOffset = (y: number, m: number, now: Date) => (y - now.getFullYear()) * 12 + (m - now.getMonth());
export const quarterOffset = (y: number, q: number, now: Date) => (y - now.getFullYear()) * 4 + (q - Math.floor(now.getMonth() / 3));
export const yearOffset = (y: number, now: Date) => y - now.getFullYear();
