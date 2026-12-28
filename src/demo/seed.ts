// The demo's sample notebooks. They are written once per browser, the first time the demo
// opens, and every date is worked out from that day: the To Do uses the planner's own
// period keys, so "this week" is always the visitor's week. The journal's pages stay blank;
// only the past few weeks get a mood and habits, so the Overview has something to show.
// Loaded only in the demo build (see src/App.tsx).
import * as api from '@/lib/api';
import * as idb from '@/lib/idb';
import { addDays, DAY0, startOfToday, ymd } from '@/lib/dates';
import { shortLabel } from '@/lib/stores';
import { uuid } from '@/lib/uuid';
import { period } from '@/pages/planner/periods';
import type { GoalKind, Habit, JournalDay, Mood, Note, NoteItem, PlanHorizon, Recipe } from '@/lib/types';

const SEEDED = 'zeyen-demo-seeded';

/** [horizon, periods from now, items]. An item starting "x " is already ticked. */
const TODO: [PlanHorizon, number, string[]][] = [
  ['week', -1, ['x Book the dentist', 'x Gym three times', 'x Call Mum', 'x Pay the electricity bill', 'Return library books']],
  ['week', 0, ['x Finish the slides for Thursday', 'x Groceries', 'Gym three times', 'Plan the weekend trip', 'Water the plants']],
  ['week', 1, ['Renew passport', 'Haircut', "Pick up Mei's birthday present"]],
  ['month', 0, ['x Pay rent', 'Read one book', 'Clear out the wardrobe', 'Back up photos']],
  ['quarter', 0, ['x Sign up for a 10 km run', 'Learn 50 kanji', 'Start an emergency fund']],
  ['year', 0, ['Visit Japan', 'Save 20% of income', 'Read 12 books']],
];

const GOALS: { title: string; kind: GoalKind; items: string[] }[] = [
  { title: 'Run a half marathon', kind: 'steps', items: ['x Run 5 km without stopping', 'x Run 10 km', 'Run 15 km', 'Sign up for a race', 'Finish 21 km'] },
  { title: 'Learn Japanese', kind: 'list', items: ['x Hiragana', 'x Katakana', '100 kanji', 'Order dinner in Japanese', 'Watch a film without subtitles'] },
];

/** Sample recipes, the newest first. No photos: the demo has no Supabase, so it has no photo search. */
const RECIPES: Pick<Recipe, 'name' | 'status' | 'rating' | 'portion' | 'cuisine' | 'ingredients' | 'steps' | 'tweaks'>[] = [
  {
    name: 'Whiskey Sour', status: 'tried', rating: 4, portion: '1 glass', cuisine: 'cocktail',
    ingredients: ['60ml whiskey', '25ml lemon juice', '25ml simple syrup'],
    steps: ['Add whiskey, lemon juice and simple syrup to a cocktail shaker', 'Fill the shaker with ice', 'Shake hard for 30 seconds', 'Strain into a rocks glass over fresh ice', 'Garnish with a lemon wheel'],
    tweaks: ['A little sweet: try 20ml syrup'],
  },
  {
    name: 'Carbonara', status: 'perfect', rating: 5, portion: 'Serves 2', cuisine: 'Italian',
    ingredients: ['200g spaghetti', '100g guanciale, in strips', '2 eggs and 2 extra yolks', '50g pecorino, finely grated', 'Black pepper'],
    steps: ['Boil the spaghetti in well-salted water', 'Fry the guanciale over a low heat until crisp, then take the pan off the heat', 'Whisk the eggs, yolks, pecorino and plenty of pepper', 'Toss the drained pasta in the pan, then stir in the egg mix off the heat', 'Loosen with pasta water until glossy'],
    tweaks: ['Off the heat means off: the eggs scramble fast'],
  },
  { name: 'Banana Bread', status: 'try', rating: 0, portion: '1 loaf', cuisine: 'baking', ingredients: ['3 ripe bananas', '250g plain flour', '100g butter, melted', '150g sugar', '2 eggs', '1 tsp baking soda'], steps: [], tweaks: [] },
  { name: 'Bolognese', status: 'tried', rating: 4, portion: 'Serves 4', cuisine: 'Italian', ingredients: [], steps: [], tweaks: [] },
];

const DAYS_BACK = 42;

/** Writes the samples if this browser has never had them. */
export async function seedOnce() {
  if (localStorage.getItem(SEEDED)) return;
  const now = new Date();
  const { habits } = await api.ensureDefaults();

  const notes: Note[] = [];
  const items: NoteItem[] = [];
  const addNote = (horizon: Note['horizon'], period_key: string, texts: string[]) => {
    const note: Note = { id: uuid(), horizon, period_key, title: null, completed_expanded: true };
    notes.push(note);
    texts.forEach((t, i) => {
      const done = t.startsWith('x ');
      // ticked in order, a day apart, ending yesterday (a path of steps shows done items in that order)
      const doneAt = done ? addDays(now, i - texts.length).toISOString() : null;
      items.push({ id: uuid(), note_id: note.id, text: done ? t.slice(2) : t, done, done_at: doneAt, sort: i + 1 });
    });
  };

  for (const [h, off, texts] of TODO) addNote(h, period(h, off, now)!.key, texts);

  const topics = GOALS.map((g, i) => {
    const t = { id: uuid(), title: g.title, short_label: shortLabel(g.title), sort: i, kind: g.kind, created_at: now.toISOString() };
    addNote('long', 'l-' + t.id, g.items);
    return t;
  });

  const at = now.toISOString();
  await Promise.all([
    idb.put('journal_days', ...sampleDays(habits)),
    idb.put('goal_topics', ...topics),
    idb.put('notes', ...notes.map((n) => ({ ...n, updated_at: at }))),
    idb.put('note_items', ...items.map((it) => ({ ...it, updated_at: at }))),
    // a few minutes apart, so the list keeps this order (the newest first)
    idb.put('recipes', ...RECIPES.map((r, i): Recipe => ({ ...r, id: uuid(), refs: [], photo: null, created_at: new Date(now.getTime() - i * 300000).toISOString(), updated_at: at }))),
  ]);
  localStorage.setItem(SEEDED, at);
}

/** A mood and habits for each of the last six weeks (never today, never before the journal starts). */
function sampleDays(habits: Habit[]): JournalDay[] {
  const id = (icon: string) => habits.find((h) => h.icon === icon)?.id;
  const today = startOfToday();
  const out: JournalDay[] = [];
  for (let i = 1; i <= DAYS_BACK; i++) {
    const d = addDays(today, -i);
    if (d < DAY0) break;
    const r = rng(ymd(d));
    if (r() < 0.08) continue; // the odd day left empty, as in a real journal
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const m = r();
    const mood: Mood = m < 0.5 ? 0 : m < 0.8 ? 1 : m < 0.89 ? 2 : m < 0.94 ? 3 : 4;
    const done = [
      [ 'habit-exercise', [1, 3, 5].includes(d.getDay()) ? 0.85 : 0.15 ],
      [ 'habit-cooking', mood === 4 ? 0.1 : weekend ? 0.75 : 0.45 ],
      [ 'habit-read', 0.6 ],
      [ 'habit-chores', weekend ? 0.8 : 0.25 ],
      [ 'habit-travel', weekend ? 0.2 : 0.03 ],
    ] as const;
    const habits_done = done.filter(([, p]) => r() < p).map(([icon]) => id(icon)).filter((x): x is string => !!x);
    out.push({ day: ymd(d), mood, habits_done, strokes: [], text: '', updated_at: new Date().toISOString() });
  }
  return out;
}

/** The same numbers for the same day, so every visitor's samples look alike. */
function rng(key: string) {
  // FNV-1a hash of the day, then mulberry32: neighbouring days get unrelated numbers
  let s = 2166136261;
  for (const c of key) s = Math.imul(s ^ c.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
