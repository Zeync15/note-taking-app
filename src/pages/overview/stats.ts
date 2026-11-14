import { MOODS } from '@/lib/assets';
import { addDays, DAY0, daysBetween, mondayOf, ymd } from '@/lib/dates';
import { journal } from '@/lib/stores';
import type { Habit, JournalDay } from '@/lib/types';

export type Range = 'week' | 'month' | 'quarter' | 'year';
export type DayState = 'pre' | 'future' | 'past';

export interface DayInfo {
  date: Date;
  key: string;
  state: DayState; // before 1 October 2026, after today, or a real journal day
  isToday: boolean;
  entry: JournalDay;
}

export function rangeBounds(range: Range, anchor: Date): [Date, Date] {
  const y = anchor.getFullYear();
  const m = anchor.getMonth();
  if (range === 'week') {
    const s = mondayOf(anchor);
    return [s, addDays(s, 6)];
  }
  if (range === 'month') return [new Date(y, m, 1), new Date(y, m + 1, 0)];
  if (range === 'quarter') {
    const q = Math.floor(m / 3) * 3;
    return [new Date(y, q, 1), new Date(y, q + 3, 0)];
  }
  return [new Date(y, 0, 1), new Date(y, 11, 31)];
}

export function shiftAnchor(range: Range, anchor: Date, n: number): Date {
  if (range === 'week') return addDays(anchor, 7 * n);
  const months = range === 'month' ? 1 : range === 'quarter' ? 3 : 12;
  return new Date(anchor.getFullYear(), anchor.getMonth() + months * n, 1);
}

export function daysIn(from: Date, to: Date, today: Date): DayInfo[] {
  const out: DayInfo[] = [];
  for (let i = 0, n = daysBetween(from, to); i <= n; i++) {
    const date = addDays(from, i);
    const key = ymd(date);
    out.push({ date, key, state: date < DAY0 ? 'pre' : date > today ? 'future' : 'past', isToday: key === ymd(today), entry: journal.get(key) });
  }
  return out;
}

/** Days per mood (one per MOODS entry) plus not logged (last), over real past days. */
export function moodMix(days: DayInfo[]) {
  const c = Array<number>(MOODS.length + 1).fill(0);
  for (const d of days) if (d.state === 'past') c[d.entry.mood ?? MOODS.length]++;
  return c;
}

export function topMood(mix: number[]): number | null {
  let best = -1;
  let idx: number | null = null;
  mix.slice(0, MOODS.length).forEach((n, i) => {
    if (n > best && n > 0) {
      best = n;
      idx = i;
    }
  });
  return idx;
}

/** Habits to show: active ones, plus archived ones with check-ins in range. */
export function habitsFor(days: DayInfo[]): Habit[] {
  const used = new Set(days.flatMap((d) => d.entry.habits_done));
  return journal.habits.filter((h) => !h.archived || used.has(h.id));
}

export function habitStats(days: DayInfo[], habits: Habit[]) {
  const past = days.filter((d) => d.state === 'past');
  const per = habits.map((h) => ({ habit: h, done: past.filter((d) => d.entry.habits_done.includes(h.id)).length, of: past.length }));
  const total = per.reduce((s, x) => s + x.done, 0);
  const possible = habits.length * past.length;
  const ranked = per.filter((x) => x.of > 0).sort((a, b) => b.done - a.done);
  return {
    per,
    ratio: possible ? total / possible : 0,
    total,
    possible,
    best: ranked.length > 1 && ranked[0].done > ranked[ranked.length - 1].done ? ranked[0] : ranked.length === 1 ? ranked[0] : null,
    weakest: ranked.length > 1 && ranked[0].done > ranked[ranked.length - 1].done ? ranked[ranked.length - 1] : null,
  };
}
