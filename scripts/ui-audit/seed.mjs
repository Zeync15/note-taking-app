// Fixed data for the audit, written straight into the app's local-mode IndexedDB
// (src/lib/idb.ts). Everything here is generated from a fixed seed and a pinned
// clock, so two runs of the audit show the same screens.

/** The pinned "now": Saturday 14 November 2026, mid-morning. */
export const FIXED_TIME = new Date('2026-11-14T10:00:00Z');
/** A day with a mood, habits and ink on both pages. Today itself is left empty. */
export const FILLED_DAY = '2026-11-13';
/** A day inside a week that has no entries at all, for the overview's empty state. */
export const EMPTY_WEEK_DAY = '2026-10-07';

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const round4 = (n) => Math.round(n * 1e4) / 1e4;

function rng(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

/**
 * Lines of loopy pen strokes that read as handwriting. x runs 0..1 across the
 * first page and 1..2 across the second; y is a fraction of the ink box, where
 * one ruled line is about 0.144 tall (see INK_BOX in src/pages/journal/ink.ts).
 */
function handwriting(rand, lines, page) {
  const strokes = [];
  const PITCH = 0.1438;
  for (let line = 0; line < lines; line++) {
    const base = PITCH * (line + 1) - 0.022;
    let x = 0.07 + rand() * 0.03;
    const end = line === lines - 1 ? 0.45 + rand() * 0.2 : 0.9;
    while (x < end) {
      const width = Math.min(0.06 + rand() * 0.1, 0.93 - x); // stay inside the page
      if (width < 0.04) break;
      const loops = 2 + Math.floor(rand() * 4);
      const points = [];
      const steps = loops * 8;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = x + t * width + Math.sin(t * loops * Math.PI * 2) * 0.006;
        const py = base - (0.5 - 0.5 * Math.cos(t * loops * Math.PI * 2)) * (0.03 + rand() * 0.004);
        points.push([round4(page + px), round4(py), round4(0.45 + 0.2 * Math.sin(t * Math.PI))]);
      }
      strokes.push({ tool: 'pen', color: '#1E2B4A', points });
      x += width + 0.025 + rand() * 0.02;
    }
  }
  return strokes;
}

export function buildSeed() {
  const rand = rng(20261114);
  const days = [];
  const start = Date.UTC(2026, 9, 1);
  const last = Date.UTC(2026, 10, 13);
  for (let t = start; t <= last; t += 864e5) {
    const day = ymd(new Date(t));
    const roll = rand();
    const habitRolls = [rand(), rand(), rand(), rand(), rand()];
    if (day >= '2026-10-05' && day <= '2026-10-11') continue; // the empty week
    if (roll < 0.08 && day < '2026-11-12') continue; // a few days never opened
    const m = rand();
    const mood = m < 0.42 ? 0 : m < 0.66 ? 1 : m < 0.8 ? 2 : m < 0.9 ? 3 : m < 0.96 ? 4 : null;
    const habitIdx = habitRolls.map((r, i) => (r < 0.62 ? i : -1)).filter((i) => i >= 0);
    days.push({ day, mood, habitIdx, strokes: [] });
  }
  const filled = days.find((d) => d.day === FILLED_DAY);
  filled.mood = 0;
  filled.habitIdx = [0, 2, 3];
  filled.strokes = [
    ...handwriting(rand, 5, 0),
    { tool: 'hl', color: '#FFD84D', points: [[0.08, 0.262, 0.5], [0.3, 0.26, 0.5], [0.52, 0.263, 0.5]] },
    ...handwriting(rand, 3, 1),
  ];
  days.find((d) => d.day === '2026-11-12').strokes = handwriting(rand, 2, 0);

  // Period keys as built by src/pages/planner/periods.ts for the pinned date.
  const notes = [
    { key: 'week', horizon: 'week', period_key: 'w-2026-11-09' },
    { key: 'lastweek', horizon: 'week', period_key: 'w-2026-11-02' },
    { key: 'month', horizon: 'month', period_key: 'm-2026-11' },
    { key: 'quarter', horizon: 'quarter', period_key: 'q-2026-4' },
    { key: 'year', horizon: 'year', period_key: 'y-2026' },
  ];
  const lists = {
    week: [
      ['Water the plants on the balcony', false],
      ['Book the dentist, renew the car insurance and send the signed tenancy papers back before Friday', false],
      ['Buy coffee beans', false],
      ['Call grandma', false],
      ['Clean the espresso machine', false],
      ['Plan Sunday hike', false],
      ['Pay the electricity bill', true],
      ['Return the library books', true],
      ['Fix the bike light', true],
    ],
    lastweek: [
      ['Gym, three times', true],
      ['Back up the laptop', false],
    ],
    month: [
      ['Finish the reading list for November', false],
      ['Try one new recipe every weekend', false],
      ['Sort the photos from the trip', false],
      ['Service the car', false],
      ['Renew the passport', true],
    ],
    quarter: [
      ['Save for the new grinder', false],
      ['Run 10 km without stopping', false],
      ['Finish the TypeScript course', false],
    ],
    year: [
      ['Read 24 books', false],
      ['Visit two new countries', false],
      ['Learn to pull a proper flat white', false],
      ['Move to the new flat', true],
      ['Start the daily journal', true],
    ],
  };

  // Long term goals: each goal is a goal_topics row whose items are the note 'l-<goal id>'.
  // Done items carry done_at, in the order they were ticked.
  const goalList = [
    { title: 'Run a half marathon', kind: 'steps', started: '2026-09-02', items: [['Run 5 km without stopping', 1], ['Buy proper running shoes', 2], ['Run 10 km in under an hour', 3], ['Sign up for the KL half marathon'], ['Follow a 12-week training plan'], ['Run 18 km once before race day'], ['Finish the race']] },
    { title: '2026 house upgrade', kind: 'list', started: '2026-01-04', items: [['Home deco'], ['Lamp'], ['Coffee cups'], ['Portafilter'], ['Coffee machine and grinder', 1], ['Wallet', 2], ['Work bench (Knoxhult), RM 695', 3], ['Portable fan', 4], ['Full-body mirror', 5], ['Microwave', 6]] },
    { title: 'Hold a simple conversation in Japanese', kind: 'steps', started: '2026-08-10', items: [['Learn hiragana', 1], ['Learn katakana', 2], ['Practise 15 minutes a day for a month'], ['Book a lesson with a tutor'], ['Order food in Japanese in Tokyo']] },
    { title: 'Set up a coffee corner by the window', kind: 'list', started: '2026-10-03', items: [['Buy a proper espresso grinder'], ['Find a narrow shelf'], ['Move the monstera to the other side'], ['Get a pour-over kettle', 1]] },
    { title: 'Learn to swim properly', kind: 'list', started: '2026-11-14', items: [] },
  ];
  const goals = goalList.map((g, i) => ({ id: 'seed-goal-' + i, title: g.title, short_label: g.title.split(' ')[0], sort: i, kind: g.kind, created_at: g.started + 'T09:00:00Z' }));
  goalList.forEach((g, i) => {
    if (!g.items.length) return;
    const key = 'goal' + i;
    notes.push({ key, horizon: 'long', period_key: 'l-seed-goal-' + i });
    lists[key] = g.items.map(([text, n]) => [text, !!n, n ? new Date(Date.UTC(2026, 9, n)).toISOString() : null]);
  });
  const items = [];
  for (const [key, list] of Object.entries(lists)) {
    list.forEach(([text, done, doneAt], i) => items.push({ id: `seed-item-${key}-${i}`, noteKey: key, text, done, done_at: doneAt ?? null, sort: i + 1 }));
  }
  return { days, notes, items, goals, stamp: FIXED_TIME.toISOString() };
}

/** Write the seed into the open app's IndexedDB. The app must have booted once, so its stores and defaults exist. */
export async function writeSeed(page, seed) {
  await page.evaluate(async (seed) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('zeyen-notebook', 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const all = (store) =>
      new Promise((resolve, reject) => {
        const req = db.transaction(store).objectStore(store).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    const habits = (await all('habits')).sort((a, b) => a.sort - b.sort);
    const tx = db.transaction(['journal_days', 'notes', 'note_items', 'goal_topics'], 'readwrite');
    for (const g of seed.goals) tx.objectStore('goal_topics').put(g);
    for (const d of seed.days) {
      tx.objectStore('journal_days').put({
        day: d.day,
        mood: d.mood,
        habits_done: d.habitIdx.map((i) => habits[i]?.id).filter(Boolean),
        strokes: d.strokes,
        updated_at: seed.stamp,
      });
    }
    for (const n of seed.notes) {
      tx.objectStore('notes').put({
        id: 'seed-note-' + n.key,
        horizon: n.horizon,
        period_key: n.period_key,
        title: null,
        completed_expanded: true,
        updated_at: seed.stamp,
      });
    }
    for (const it of seed.items) {
      tx.objectStore('note_items').put({ id: it.id, note_id: 'seed-note-' + it.noteKey, text: it.text, done: it.done, done_at: it.done_at, sort: it.sort, updated_at: seed.stamp });
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, seed);
}
