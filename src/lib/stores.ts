// In-memory stores the UI reads and writes. Every change updates memory at once,
// notifies subscribers and schedules a debounced save through the data layer.
import { useSyncExternalStore } from 'react';
import * as api from './api';
import { isLocallyChanged, markWritten, scheduleSave } from './save';
import { uuid } from './uuid';
import { DAY0, journalLastDay, ymd } from './dates';
import type { GoalTopic, Habit, Horizon, JournalDay, Mood, Note, NoteItem, PaperStyle, Recipe, RecipePhoto, Stroke, UserSettings } from './types';

class Emitter {
  version = 0;
  private listeners = new Set<() => void>();
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  getVersion = () => this.version;
  protected emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }
}

/** Re-render when the store changes; returns the store's version. */
export function useStore(s: Emitter) {
  return useSyncExternalStore(s.subscribe, s.getVersion);
}

// ─── journal ──────────────────────────────────────────────────────────────────
const HISTORY_LIMIT = 100;

class JournalStore extends Emitter {
  loaded = false;
  habits: Habit[] = [];
  settings: UserSettings = { paper_style: 'lined' };
  private days = new Map<string, JournalDay>();
  private history = new Map<string, { undo: Stroke[][]; redo: Stroke[][] }>();

  get activeHabits() {
    return this.habits.filter((h) => !h.archived);
  }

  async load(habits: Habit[]) {
    const [days, settings] = await Promise.all([api.listJournalDays(ymd(DAY0), ymd(journalLastDay())), api.getSettings()]);
    this.habits = habits;
    this.settings = settings;
    this.days = new Map(days.map((d) => [d.day, { ...d, strokes: normaliseStrokes(d.strokes), text: d.text ?? '' }]));
    this.loaded = true;
    this.emit();
  }

  reset() {
    this.loaded = false;
    this.days.clear();
    this.history.clear();
    this.emit();
  }

  /**
   * The entry for a day; days nobody touched are virtual and have no row yet. A virtual day is the same object each
   * time, so a change to one day doesn't hand every empty page around it new ink to redraw.
   */
  get(day: string): JournalDay {
    const row = this.days.get(day);
    if (row) return row;
    let blank = this.blanks.get(day);
    if (!blank) this.blanks.set(day, (blank = { day, mood: null, habits_done: [], strokes: [], text: '' }));
    return blank;
  }
  private blanks = new Map<string, JournalDay>();

  private update(day: string, patch: Partial<JournalDay>) {
    const next = { ...this.get(day), ...patch };
    this.days.set(day, next);
    this.emit();
    scheduleSave('day:' + day, async () => {
      const at = await api.saveJournalDay(this.get(day));
      const cur = this.days.get(day);
      if (cur) cur.updated_at = at;
    });
    return next;
  }

  /** Take what another device changed, leaving alone anything this device changed since `since`. */
  merge(habits: Habit[], days: JournalDay[], settings: UserSettings, since: number) {
    let changed = false;
    if (JSON.stringify(habits) !== JSON.stringify(this.habits)) {
      this.habits = habits;
      changed = true;
    }
    if (!isLocallyChanged('settings', since) && settings.paper_style !== this.settings.paper_style) {
      this.settings = settings;
      changed = true;
    }
    for (const d of days) {
      if (isLocallyChanged('day:' + d.day, since)) continue;
      const local = this.days.get(d.day);
      if (local && sameStamp(local.updated_at, d.updated_at)) continue;
      const strokes = normaliseStrokes(d.strokes);
      // Undo here would bring back ink the other device replaced.
      if (JSON.stringify(local?.strokes ?? []) !== JSON.stringify(strokes)) this.history.delete(d.day);
      this.days.set(d.day, { ...d, strokes, text: d.text ?? '' });
      changed = true;
    }
    if (changed) this.emit();
  }

  setMood(day: string, mood: Mood) {
    this.update(day, { mood: this.get(day).mood === mood ? null : mood });
  }

  toggleHabit(day: string, habitId: string) {
    const done = this.get(day).habits_done;
    this.update(day, { habits_done: done.includes(habitId) ? done.filter((x) => x !== habitId) : [...done, habitId] });
  }

  /** Replace a day's ink, recording the previous ink for undo. */
  setStrokes(day: string, strokes: Stroke[]) {
    const h = this.history.get(day) ?? { undo: [], redo: [] };
    h.undo.push(this.get(day).strokes);
    if (h.undo.length > HISTORY_LIMIT) h.undo.shift();
    h.redo = [];
    this.history.set(day, h);
    this.update(day, { strokes });
  }

  canUndo = (day: string) => !!this.history.get(day)?.undo.length;
  canRedo = (day: string) => !!this.history.get(day)?.redo.length;

  undo(day: string) {
    const h = this.history.get(day);
    const prev = h?.undo.pop();
    if (!h || !prev) return;
    h.redo.push(this.get(day).strokes);
    this.update(day, { strokes: prev });
  }

  redo(day: string) {
    const h = this.history.get(day);
    const next = h?.redo.pop();
    if (!h || !next) return;
    h.undo.push(this.get(day).strokes);
    this.update(day, { strokes: next });
  }

  /** Replace a day's typed words (the iPhone's keyboard). */
  setText(day: string, text: string) {
    if (this.get(day).text !== text) this.update(day, { text });
  }

  setPaperStyle(paper_style: PaperStyle) {
    this.settings = { ...this.settings, paper_style };
    this.emit();
    scheduleSave('settings', () => api.saveSettings(this.settings), 300);
  }
}

/** Accept the spec's bare [[x, y, p], ...] strokes as well as the richer objects. */
function normaliseStrokes(raw: unknown): Stroke[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((s) => (Array.isArray(s) ? { tool: 'pen', color: '#1E2B4A', points: s } : s)) as Stroke[];
}

export const journal = new JournalStore();

// ─── merging another device's changes ─────────────────────────────────────────
/** Same timestamp, whatever its spelling ("…Z" from here, "…+00:00" from Postgres). */
function sameStamp(a?: string, b?: string) {
  return !!a && !!b && Date.parse(a) === Date.parse(b);
}

/**
 * The server's rows win, added and deleted ones included, except rows this device changed
 * since `since` (or that `keep` says to keep): those stay as they are here, present or not.
 */
function mergeRows<T>(
  local: Map<string, T>, server: T[], id: (r: T) => string, keyPrefix: string, since: number,
  same: (a: T, b: T) => boolean, keep?: (r: T) => boolean,
) {
  const remote = new Map(server.map((r) => [id(r), r]));
  const rows = new Map<string, T>();
  let changed = false;
  for (const k of new Set([...local.keys(), ...remote.keys()])) {
    const l = local.get(k);
    const r = remote.get(k);
    if (isLocallyChanged(keyPrefix + k, since) || (l && keep?.(l))) {
      if (l) rows.set(k, l);
    } else if (r) {
      rows.set(k, l && same(l, r) ? l : r);
      if (!l || !same(l, r)) changed = true;
    } else if (l) {
      changed = true; // deleted on the other device
    }
  }
  return { rows, changed };
}

// ─── planner ──────────────────────────────────────────────────────────────────
const noteKey = (h: Horizon, period: string) => h + '|' + period;

class PlannerStore extends Emitter {
  loaded = false;
  topics: GoalTopic[] = [];
  private notes = new Map<string, Note>();
  private items = new Map<string, NoteItem>();
  private unsavedNotes = new Set<string>();
  private noteSaves = new Map<string, Promise<void>>();

  async load(topics: GoalTopic[]) {
    const [notes, items] = await Promise.all([api.listNotes(), api.listNoteItems()]);
    this.topics = topics;
    this.notes = new Map(notes.map((n) => [noteKey(n.horizon, n.period_key), n]));
    this.items = new Map(items.map((i) => [i.id, i]));
    this.loaded = true;
    this.emit();
  }

  reset() {
    this.loaded = false;
    this.notes.clear();
    this.items.clear();
    this.emit();
  }

  note(h: Horizon, period: string): Note | undefined {
    return this.notes.get(noteKey(h, period));
  }

  /** Get or create (in memory only) the note for a period. */
  private ensureNote(h: Horizon, period: string): Note {
    let n = this.note(h, period);
    if (!n) {
      n = { id: uuid(), horizon: h, period_key: period, title: null, completed_expanded: true };
      this.notes.set(noteKey(h, period), n);
      this.unsavedNotes.add(n.id);
    }
    return n;
  }

  /** Items need their note row to exist first (foreign key). */
  private noteReady(n: Note): Promise<void> {
    if (!this.unsavedNotes.has(n.id)) return this.noteSaves.get(n.id) ?? Promise.resolve();
    this.unsavedNotes.delete(n.id);
    const p = api.saveNote(n).then(
      (at) => {
        n.updated_at = at;
        markWritten('note:' + n.id);
      },
      (e) => {
        this.unsavedNotes.add(n.id);
        throw e;
      },
    );
    this.noteSaves.set(n.id, p);
    return p;
  }

  private patchNote(h: Horizon, period: string, patch: Partial<Note>) {
    const n = Object.assign(this.ensureNote(h, period), patch);
    this.emit();
    scheduleSave('note:' + n.id, async () => {
      if (this.unsavedNotes.has(n.id)) return this.noteReady(n);
      await this.noteSaves.get(n.id);
      n.updated_at = await api.saveNote(n);
    });
  }

  /** Take what another device changed, leaving alone anything this device changed since `since`. */
  merge(topics: GoalTopic[], notes: Note[], items: NoteItem[], since: number) {
    const t = mergeRows(new Map(this.topics.map((x) => [x.id, x])), topics, (x) => x.id, 'topic:', since,
      (a, b) => JSON.stringify(a) === JSON.stringify(b));
    // A note this device made but has not confirmed saved has no updated_at yet: keep it.
    const n = mergeRows(new Map([...this.notes.values()].map((x) => [x.id, x])), notes, (x) => x.id, 'note:', since,
      (a, b) => sameStamp(a.updated_at, b.updated_at), (x) => !x.updated_at);
    const i = mergeRows(this.items, items, (x) => x.id, 'item:', since, (a, b) => sameStamp(a.updated_at, b.updated_at));
    if (!t.changed && !n.changed && !i.changed) return;
    this.topics = [...t.rows.values()].sort((a, b) => a.sort - b.sort);
    // If both devices started the same period's note, keep this device's unsaved one in view.
    const byPeriod = [...n.rows.values()].sort((a, b) => Number(!a.updated_at) - Number(!b.updated_at));
    this.notes = new Map(byPeriod.map((x) => [noteKey(x.horizon, x.period_key), x]));
    this.items = i.rows;
    this.emit();
  }

  setTitle(h: Horizon, period: string, title: string | null) {
    this.patchNote(h, period, { title });
  }

  setExpanded(h: Horizon, period: string, completed_expanded: boolean) {
    this.patchNote(h, period, { completed_expanded });
  }

  itemsOf(noteId: string | undefined): NoteItem[] {
    if (!noteId) return [];
    return [...this.items.values()].filter((i) => i.note_id === noteId).sort((a, b) => a.sort - b.sort);
  }

  hasItems(h: Horizon, period: string) {
    const n = this.note(h, period);
    return !!n && [...this.items.values()].some((i) => i.note_id === n.id);
  }

  private saveItem(id: string) {
    scheduleSave('item:' + id, async () => {
      const it = this.items.get(id);
      if (!it) return;
      const n = [...this.notes.values()].find((x) => x.id === it.note_id);
      if (n) await this.noteReady(n);
      const at = await api.saveNoteItem(it);
      const cur = this.items.get(id);
      if (cur) cur.updated_at = at;
    });
  }

  /** Add an open item; with `after`, directly below that item, else at the end. */
  addItem(h: Horizon, period: string, text: string, after?: NoteItem): NoteItem {
    const n = this.ensureNote(h, period);
    const all = this.itemsOf(n.id);
    let sort: number;
    if (after) {
      const open = all.filter((i) => !i.done);
      const next = open[open.findIndex((i) => i.id === after.id) + 1];
      sort = next ? (after.sort + next.sort) / 2 : after.sort + 1;
    } else {
      sort = all.length ? Math.max(...all.map((i) => i.sort)) + 1 : 1;
    }
    const it: NoteItem = { id: uuid(), note_id: n.id, text, done: false, sort };
    this.items.set(it.id, it);
    this.emit();
    this.saveItem(it.id);
    return it;
  }

  updateItem(id: string, patch: Partial<NoteItem>) {
    const it = this.items.get(id);
    if (!it) return;
    this.items.set(id, { ...it, ...patch });
    this.emit();
    this.saveItem(id);
  }

  toggleDone(id: string) {
    const it = this.items.get(id);
    if (!it) return;
    // Unticking moves the item back to the end of the open list.
    const sort = it.done ? Math.max(...this.itemsOf(it.note_id).map((i) => i.sort)) + 1 : it.sort;
    this.updateItem(id, { done: !it.done, sort });
  }

  deleteItem(id: string) {
    if (!this.items.delete(id)) return;
    this.emit();
    scheduleSave('item:' + id, () => api.deleteNoteItem(id), 0);
  }

  /** Move an open item between two neighbours (either may be missing). */
  moveItem(id: string, before: NoteItem | undefined, after: NoteItem | undefined) {
    const sort = before && after ? (before.sort + after.sort) / 2 : before ? before.sort + 1 : after ? after.sort - 1 : 1;
    this.updateItem(id, { sort });
  }

  // ─── long-term goals: their own notebook. A goal is a topic; its items are the note 'l-<goal id>'. ───
  goalItems(goalId: string): NoteItem[] {
    return this.itemsOf(this.note('long', 'l-' + goalId)?.id);
  }

  private saveGoal(id: string, delay?: number) {
    scheduleSave('topic:' + id, async () => {
      const t = this.topics.find((x) => x.id === id);
      if (t) await api.saveGoalTopic(t);
    }, delay);
  }

  /** A new goal starts as a checklist. */
  addGoal(title: string): GoalTopic {
    const clean = title.trim();
    const t: GoalTopic = {
      id: uuid(), title: clean, short_label: shortLabel(clean), kind: 'list', created_at: new Date().toISOString(),
      sort: this.topics.length ? Math.max(...this.topics.map((x) => x.sort)) + 1 : 0,
    };
    this.topics = [...this.topics, t];
    this.emit();
    this.saveGoal(t.id, 0);
    return t;
  }

  /** Kept as typed while editing; an empty title shows as "Untitled goal". */
  renameGoal(id: string, title: string) {
    this.topics = this.topics.map((t) => (t.id === id ? { ...t, title, short_label: shortLabel(title) } : t));
    this.emit();
    this.saveGoal(id);
  }

  /**
   * Switching keeps every item. Checklist to steps: the done items go first, in the order they were
   * ticked (the path already walked), then the open ones in list order. Steps to checklist: nothing moves.
   */
  setGoalKind(id: string, kind: GoalTopic['kind']) {
    this.topics = this.topics.map((t) => (t.id === id ? { ...t, kind } : t));
    if (kind === 'steps') {
      const items = this.goalItems(id);
      const ticked = (i: NoteItem) => (i.done_at ? Date.parse(i.done_at) : -Infinity);
      const done = items.filter((i) => i.done).sort((x, y) => ticked(x) - ticked(y) || x.sort - y.sort);
      [...done, ...items.filter((i) => !i.done)].forEach((it, k) => {
        if (it.sort !== k + 1) this.updateItem(it.id, { sort: k + 1 });
      });
    }
    this.emit();
    this.saveGoal(id, 0);
  }

  /** Ticking a goal's item keeps its place (a step stays on the trail) and records when. */
  toggleGoalItem(itemId: string) {
    const it = this.items.get(itemId);
    if (!it) return;
    this.updateItem(itemId, { done: !it.done, done_at: it.done ? null : new Date().toISOString() });
  }

  /** Deletes the goal with its note and items. */
  deleteGoal(id: string) {
    const n = this.note('long', 'l-' + id);
    for (const it of this.goalItems(id)) this.deleteItem(it.id);
    if (n) {
      this.notes.delete(noteKey('long', n.period_key));
      if (this.unsavedNotes.delete(n.id)) scheduleSave('note:' + n.id, async () => undefined, 0);
      else scheduleSave('note:' + n.id, () => api.deleteNote(n.id), 0);
    }
    this.topics = this.topics.filter((t) => t.id !== id);
    this.emit();
    scheduleSave('topic:' + id, () => api.deleteGoalTopic(id), 0);
  }
}

/** The short name a goal had as a To Do tab; kept for its database column. */
export function shortLabel(title: string) {
  const clean = title.trim();
  return clean.split(/[s&,]+/)[0].slice(0, 10) || clean.slice(0, 10);
}

export const planner = new PlannerStore();

// ─── recipes ──────────────────────────────────────────────────────────────────
/** The three lists a recipe has. */
export type RecipeList = 'ingredients' | 'steps' | 'tweaks';

/** A recipe's photo at the width it is shown at (the card, or the recipe's own page). Unsplash sizes it. */
export function photoSrc(p: RecipePhoto, size: 'card' | 'page') {
  return p.raw + (p.raw.includes('?') ? '&' : '?') + (size === 'card' ? 'w=640&h=427&fit=crop' : 'w=1280&h=853&fit=crop') + '&auto=format&q=75';
}

class RecipeStore extends Emitter {
  loaded = false;
  private rows = new Map<string, Recipe>();

  async load() {
    this.rows = new Map((await api.listRecipes()).map((r) => [r.id, r]));
    this.loaded = true;
    this.emit();
    this.keepPhotos();
  }

  reset() {
    this.loaded = false;
    this.rows.clear();
    this.emit();
  }

  /** Every recipe, the newest first. */
  get all(): Recipe[] {
    return [...this.rows.values()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  }

  get(id: string | undefined): Recipe | undefined {
    return id ? this.rows.get(id) : undefined;
  }

  /** Take what another device changed, leaving alone anything this device changed since `since`. */
  merge(server: Recipe[], since: number) {
    const m = mergeRows(this.rows, server, (r) => r.id, 'recipe:', since, (a, b) => sameStamp(a.updated_at, b.updated_at), (r) => !r.updated_at);
    if (!m.changed) return;
    this.rows = m.rows;
    this.emit();
    this.keepPhotos();
  }

  private save(id: string, delay?: number) {
    scheduleSave('recipe:' + id, async () => {
      const r = this.rows.get(id);
      if (!r) return;
      const at = await api.saveRecipe(r);
      const cur = this.rows.get(id);
      if (cur) cur.updated_at = at;
    }, delay);
  }

  /** A new recipe has only its name; it starts as "to try". */
  add(name: string): Recipe {
    const r: Recipe = {
      id: uuid(), name: name.trim(), status: 'try', rating: 0, portion: '', cuisine: '',
      ingredients: [], steps: [], tweaks: [], refs: [], photo: null, created_at: new Date().toISOString(),
    };
    this.rows.set(r.id, r);
    this.emit();
    this.save(r.id, 0);
    return r;
  }

  update(id: string, patch: Partial<Recipe>) {
    const r = this.rows.get(id);
    if (!r) return;
    this.rows.set(id, { ...r, ...patch });
    this.emit();
    this.save(id);
  }

  /** Drops the lines left empty in a recipe's lists (an empty line is only ever a place to type). */
  tidy(id: string) {
    const r = this.rows.get(id);
    if (!r) return;
    const patch: Partial<Recipe> = {};
    for (const key of ['ingredients', 'steps', 'tweaks'] as const) {
      const kept = r[key].map((s) => s.trim()).filter(Boolean);
      if (kept.length !== r[key].length || kept.some((s, i) => s !== r[key][i])) patch[key] = kept;
    }
    if (Object.keys(patch).length) this.update(id, patch);
  }

  remove(id: string) {
    if (!this.rows.delete(id)) return;
    this.emit();
    scheduleSave('recipe:' + id, () => api.deleteRecipe(id), 0);
  }

  /** The cuisines in use, the most used first, leaving out one recipe's own (the one being edited). */
  cuisines(except?: string): string[] {
    const n = new Map<string, number>();
    for (const r of this.rows.values()) {
      const c = r.cuisine.trim();
      if (c && r.id !== except) n.set(c, (n.get(c) ?? 0) + 1);
    }
    return [...n.keys()].sort((a, b) => n.get(b)! - n.get(a)! || a.localeCompare(b));
  }

  /**
   * Fetches every recipe's photo once while online, so they all show offline: the installed app's
   * service worker keeps what is fetched (vite.config.ts, 'recipe-photos'). Without a service worker
   * (the dev server) there is nothing to keep them in, so it does nothing.
   */
  private kept = new Set<string>();
  private keepPhotos() {
    if (typeof navigator === 'undefined' || !navigator.onLine || !navigator.serviceWorker?.controller) return;
    const urls = this.all.flatMap((r) => (r.photo ? [photoSrc(r.photo, 'card'), photoSrc(r.photo, 'page')] : [])).filter((u) => !this.kept.has(u));
    if (!urls.length) return;
    urls.forEach((u) => this.kept.add(u));
    const next = () => {
      const u = urls.shift();
      if (!u) return;
      // the same kind of request an <img crossorigin> makes, so the kept copy answers it later
      fetch(u, { mode: 'cors', credentials: 'omit' }).catch(() => this.kept.delete(u)).finally(() => setTimeout(next, 150));
    };
    setTimeout(next, 3000);
  }
}

export const recipes = new RecipeStore();

// ─── bootstrap ────────────────────────────────────────────────────────────────
let booting: Promise<void> | null = null;

/** Load everything once per session (after sign-in in Supabase mode). */
export function bootstrap() {
  if (!booting) {
    booting = (async () => {
      const { habits, topics } = await api.ensureDefaults();
      await Promise.all([journal.load(habits), planner.load(topics), recipes.load()]);
    })().catch((e) => {
      booting = null;
      throw e;
    });
  }
  return booting;
}

export function resetStores() {
  booting = null;
  generation++;
  journal.reset();
  planner.reset();
  recipes.reset();
}

// ─── refresh: pick up what the other device saved ─────────────────────────────
// The app loads once and an installed PWA stays in memory for days, so whenever it comes
// back on screen it fetches everything again and merges it in.
let generation = 0;
let refreshing: Promise<void> | null = null;
let lastRefresh = -Infinity;

export function refresh() {
  if (!journal.loaded || !planner.loaded || !recipes.loaded || refreshing) return refreshing;
  if (performance.now() - lastRefresh < 2000) return null;
  const since = performance.now();
  const gen = generation;
  lastRefresh = since;
  refreshing = (async () => {
    const [habits, topics, days, settings, notes, items, recipeRows] = await Promise.all([
      api.listHabits(),
      api.listGoalTopics(),
      api.listJournalDays(ymd(DAY0), ymd(journalLastDay())),
      api.getSettings(),
      api.listNotes(),
      api.listNoteItems(),
      api.listRecipes(),
    ]);
    if (gen !== generation) return; // signed out meanwhile
    journal.merge(habits, days, settings, since);
    planner.merge(topics, notes, items, since);
    recipes.merge(recipeRows, since);
  })()
    .catch((e) => console.warn('Refresh failed', e))
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refresh();
  });
  window.addEventListener('focus', () => void refresh());
  window.addEventListener('online', () => void refresh());
}
