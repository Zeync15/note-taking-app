// Data layer. Pages and stores never touch supabase-js directly; they call these
// functions. With Supabase configured every call goes to Postgres (RLS scopes rows
// to the signed-in user, and user_id defaults to auth.uid()). Without it the same
// calls read and write IndexedDB in this browser ("local mode").
import type { Session } from '@supabase/supabase-js';
import { supabase, hasSupabase } from './supabase';
import * as idb from './idb';
import { uuid } from './uuid';
import type { GoalTopic, Habit, JournalDay, Note, NoteItem, PhotoPage, PhotoResult, Recipe, UserSettings } from './types';

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

const nowIso = () => new Date().toISOString();
const sb = () => supabase!;

export const DEFAULT_HABITS: Omit<Habit, 'id'>[] = [
  { name: 'Exercise', icon: 'habit-exercise', sort: 0, archived: false },
  { name: 'Enough sleep', icon: 'habit-sleep', sort: 1, archived: false },
  { name: 'Read', icon: 'habit-read', sort: 2, archived: false },
  { name: 'Chores', icon: 'habit-chores', sort: 3, archived: false },
  { name: 'Travel', icon: 'habit-travel', sort: 4, archived: false },
];


// ─── auth ─────────────────────────────────────────────────────────────────────
export const isLocalMode = !hasSupabase;

export async function getSession(): Promise<Session | null> {
  if (!hasSupabase) return null;
  return (await sb().auth.getSession()).data.session;
}

export function onAuthChange(cb: (session: Session | null) => void) {
  if (!hasSupabase) return () => {};
  const { data } = sb().auth.onAuthStateChange((_e, s) => cb(s));
  return () => data.subscription.unsubscribe();
}

/** Leaves the page for Google; Supabase sends the browser back here signed in. */
export async function signInWithGoogle() {
  const { error } = await sb().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  if (error) throw new Error(error.message);
}

export async function signOut() {
  if (hasSupabase) await sb().auth.signOut();
}

// ─── habits ───────────────────────────────────────────────────────────────────
const HABIT_COLS = 'id, name, icon, sort, archived';

export async function listHabits(): Promise<Habit[]> {
  const rows = hasSupabase
    ? unwrap(await sb().from('habits').select(HABIT_COLS).order('sort'))
    : await idb.getAll<Habit>('habits');
  return rows.sort((a, b) => a.sort - b.sort);
}

async function createHabits(rows: Omit<Habit, 'id'>[]): Promise<Habit[]> {
  if (hasSupabase) return unwrap(await sb().from('habits').insert(rows).select(HABIT_COLS));
  const out = rows.map((r) => ({ ...r, id: uuid() }));
  await idb.put('habits', ...out);
  return out;
}

// ─── journal days ─────────────────────────────────────────────────────────────
const DAY_COLS = 'day, mood, habits_done, strokes, text, updated_at';

/** Days in [from, to], inclusive, as YYYY-MM-DD. Days never touched have no row. */
export async function listJournalDays(from: string, to: string): Promise<JournalDay[]> {
  if (hasSupabase) {
    return unwrap(await sb().from('journal_days').select(DAY_COLS).gte('day', from).lte('day', to).order('day'));
  }
  return (await idb.getAll<JournalDay>('journal_days')).filter((d) => d.day >= from && d.day <= to);
}

/** Returns the row's new updated_at. */
export async function saveJournalDay(d: JournalDay): Promise<string> {
  const row = { day: d.day, mood: d.mood, habits_done: d.habits_done, strokes: d.strokes, text: d.text ?? '', updated_at: nowIso() };
  if (hasSupabase) unwrap(await sb().from('journal_days').upsert(row, { onConflict: 'user_id,day' }));
  else await idb.put('journal_days', row);
  return row.updated_at;
}

// ─── settings ─────────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS: UserSettings = { paper_style: 'lined' };

export async function getSettings(): Promise<UserSettings> {
  if (hasSupabase) {
    const row = unwrap(await sb().from('user_settings').select('paper_style').maybeSingle());
    return { ...DEFAULT_SETTINGS, ...(row ?? {}) };
  }
  const row = await idb.get<UserSettings & { key: string }>('user_settings', 'me');
  return { ...DEFAULT_SETTINGS, ...(row ? { paper_style: row.paper_style } : {}) };
}

export async function saveSettings(s: UserSettings) {
  if (hasSupabase) unwrap(await sb().from('user_settings').upsert(s, { onConflict: 'user_id' }));
  else await idb.put('user_settings', { key: 'me', ...s });
}

// ─── goal topics ──────────────────────────────────────────────────────────────
const TOPIC_COLS = 'id, title, short_label, sort, kind, created_at';

export async function listGoalTopics(): Promise<GoalTopic[]> {
  const rows = hasSupabase
    ? unwrap(await sb().from('goal_topics').select(TOPIC_COLS).order('sort'))
    : await idb.getAll<GoalTopic>('goal_topics');
  // goals saved before they had a kind are checklists
  return rows.map((t) => ({ ...t, kind: t.kind ?? 'list' })).sort((a, b) => a.sort - b.sort);
}

export async function saveGoalTopic(t: GoalTopic) {
  if (hasSupabase) unwrap(await sb().from('goal_topics').upsert(t));
  else await idb.put('goal_topics', t);
}

export async function deleteGoalTopic(id: string) {
  if (hasSupabase) unwrap(await sb().from('goal_topics').delete().eq('id', id));
  else await idb.del('goal_topics', id);
}

// ─── notes and items ──────────────────────────────────────────────────────────
const NOTE_COLS = 'id, horizon, period_key, title, completed_expanded, updated_at';
const ITEM_COLS = 'id, note_id, text, done, done_at, sort, updated_at';

export async function listNotes(): Promise<Note[]> {
  if (hasSupabase) return unwrap(await sb().from('notes').select(NOTE_COLS));
  return idb.getAll<Note>('notes');
}

/** Returns the row's new updated_at. */
export async function saveNote(n: Note): Promise<string> {
  const row = { ...n, updated_at: nowIso() };
  if (hasSupabase) unwrap(await sb().from('notes').upsert(row));
  else await idb.put('notes', row);
  return row.updated_at;
}

/** Deletes a note; in Supabase its items go with it (on delete cascade). */
export async function deleteNote(id: string) {
  if (hasSupabase) unwrap(await sb().from('notes').delete().eq('id', id));
  else await idb.del('notes', id);
}

export async function listNoteItems(): Promise<NoteItem[]> {
  if (hasSupabase) return unwrap(await sb().from('note_items').select(ITEM_COLS).order('sort'));
  return (await idb.getAll<NoteItem>('note_items')).sort((a, b) => a.sort - b.sort);
}

/** Returns the row's new updated_at. */
export async function saveNoteItem(it: NoteItem): Promise<string> {
  const row = { ...it, updated_at: nowIso() };
  if (hasSupabase) unwrap(await sb().from('note_items').upsert(row));
  else await idb.put('note_items', row);
  return row.updated_at;
}

export async function deleteNoteItem(id: string) {
  if (hasSupabase) unwrap(await sb().from('note_items').delete().eq('id', id));
  else await idb.del('note_items', id);
}

// ─── recipes ──────────────────────────────────────────────────────────────────
const RECIPE_COLS = 'id, name, status, rating, portion, cuisine, ingredients, steps, tweaks, refs, photo, created_at, updated_at';

/** Rows written before a column existed, or by hand, still load as whole recipes. */
function wholeRecipe(r: Partial<Recipe> & { id: string }): Recipe {
  const lines = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : []);
  return {
    id: r.id, name: r.name ?? '', status: r.status ?? 'try', rating: r.rating ?? 0, portion: r.portion ?? '', cuisine: r.cuisine ?? '',
    ingredients: lines(r.ingredients), steps: lines(r.steps), tweaks: lines(r.tweaks), refs: lines(r.refs), photo: r.photo ?? null,
    created_at: r.created_at ?? nowIso(), updated_at: r.updated_at,
  };
}

export async function listRecipes(): Promise<Recipe[]> {
  const rows = hasSupabase ? unwrap(await sb().from('recipes').select(RECIPE_COLS)) : await idb.getAll<Recipe>('recipes');
  return rows.map(wholeRecipe);
}

/** Returns the row's new updated_at. */
export async function saveRecipe(r: Recipe): Promise<string> {
  const row = { ...r, updated_at: nowIso() };
  if (hasSupabase) unwrap(await sb().from('recipes').upsert(row));
  else await idb.put('recipes', row);
  return row.updated_at;
}

export async function deleteRecipe(id: string) {
  if (hasSupabase) unwrap(await sb().from('recipes').delete().eq('id', id));
  else await idb.del('recipes', id);
}

// ─── recipe photos (Unsplash) ─────────────────────────────────────────────────
// The app never talks to Unsplash itself: its key has to stay secret, so searches go through the
// 'unsplash' Edge Function (supabase/functions/unsplash), which holds the key and only answers the
// signed-in owner. Local mode and the demo have no Supabase, so they have no photo search.
export const hasPhotoSearch = hasSupabase;

/** One page (24) of a search. A function deployed before there were pages says nothing about more, so the first page is all there is. */
export async function searchPhotos(query: string, page = 1): Promise<PhotoPage> {
  const { data, error } = await sb().functions.invoke('unsplash', { body: { action: 'search', query, page } });
  if (error) throw new Error(error.message);
  const found = data as Partial<PhotoPage> | null;
  return { photos: found?.photos ?? [], more: found?.more === true };
}

/** Tells Unsplash a photo was chosen (their rule for any use like a download). Best effort. */
export async function reportPhotoChosen(p: PhotoResult) {
  if (!p.download_location) return;
  try {
    await sb().functions.invoke('unsplash', { body: { action: 'chosen', download_location: p.download_location } });
  } catch (e) {
    console.warn('Could not report the photo choice', e);
  }
}

// ─── first run and export ─────────────────────────────────────────────────────
/** Seed the default habits (goals start empty). Default habits added later (matched by
 *  icon, archived ones included) also reach users who already have habits. */
export async function ensureDefaults(): Promise<{ habits: Habit[]; topics: GoalTopic[] }> {
  let habits = await listHabits();
  const topics = await listGoalTopics();
  const missing = DEFAULT_HABITS.filter((d) => !habits.some((h) => h.icon === d.icon));
  if (missing.length) habits = [...habits, ...(await createHabits(missing))];
  return { habits, topics };
}

export async function exportAll() {
  const [habits, journal_days, settings, goal_topics, notes, note_items, recipes] = await Promise.all([
    listHabits(),
    listJournalDays('0001-01-01', '9999-12-31'),
    getSettings(),
    listGoalTopics(),
    listNotes(),
    listNoteItems(),
    listRecipes(),
  ]);
  return { exported_at: nowIso(), habits, journal_days, settings, goal_topics, notes, note_items, recipes };
}
