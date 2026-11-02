// Local-calendar date helpers. Days are handled as local midnights and keyed as
// YYYY-MM-DD built from local components (toISOString() would shift the day in
// timezones east of UTC).

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The journal's first page. */
export const DAY0 = new Date(2026, 9, 1);

export const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseYmd(s: string | null | undefined): Date | null {
  const m = s && /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return isNaN(d.getTime()) ? null : d;
}

export function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 864e5);
export const sameDay = (a: Date, b: Date) => ymd(a) === ymd(b);

export function startOfToday() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
}

/** Today, but never before the journal starts. */
export function journalToday() {
  const t = startOfToday();
  return t < DAY0 ? new Date(DAY0) : t;
}

/** The journal's last page: 31 December of today's year, so days ahead can be written in. */
export const journalLastDay = () => new Date(journalToday().getFullYear(), 11, 31);

/** Book index of a day: 0 is the inside cover, 1 October 2026 is 1. */
export const dayIndex = (d: Date) => daysBetween(DAY0, d) + 1;
export const dayAt = (index: number) => addDays(DAY0, index - 1);

export const bandDate = (d: Date) => `${WEEKDAYS[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

export function mondayOf(d: Date) {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  x.setHours(0, 0, 0, 0);
  return x;
}

/** ISO 8601 [year, week]. */
export function isoWeek(d: Date): [number, number] {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
  const w1 = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return [t.getUTCFullYear(), 1 + Math.round(((t.getTime() - w1.getTime()) / 864e5 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7)];
}

export const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
