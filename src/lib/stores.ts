// In-memory stores the UI reads and writes. Every change updates memory at once,
// notifies subscribers and schedules a debounced save through the data layer.
import { useSyncExternalStore } from 'react';
import * as api from './api';
import { scheduleSave } from './save';
import { DAY0, journalToday, ymd } from './dates';
import type { GoalTopic, Habit, Horizon, JournalDay, Mood, Note, NoteItem, PaperStyle, Stroke, UserSettings } from './types';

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
    const [days, settings] = await Promise.all([api.listJournalDays(ymd(DAY0), ymd(journalToday())), api.getSettings()]);
    this.habits = habits;
    this.settings = settings;
    this.days = new Map(days.map((d) => [d.day, { ...d, strokes: normaliseStrokes(d.strokes) }]));
    this.loaded = true;
    this.emit();
  }

  reset() {
    this.loaded = false;
    this.days.clear();
    this.history.clear();
    this.emit();
  }

  /** The entry for a day; days nobody touched are virtual and have no row yet. */
  get(day: string): JournalDay {
    return this.days.get(day) ?? { day, mood: null, habits_done: [], strokes: [] };
  }

  private update(day: string, patch: Partial<JournalDay>) {
    const next = { ...this.get(day), ...patch };
    this.days.set(day, next);
    this.emit();
    scheduleSave('day:' + day, () => api.saveJournalDay(this.get(day)));
    return next;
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
      n = { id: crypto.randomUUID(), horizon: h, period_key: period, title: null, completed_expanded: true };
      this.notes.set(noteKey(h, period), n);
      this.unsavedNotes.add(n.id);
    }
    return n;
  }

  /** Items need their note row to exist first (foreign key). */
  private noteReady(n: Note): Promise<void> {
    if (!this.unsavedNotes.has(n.id)) return this.noteSaves.get(n.id) ?? Promise.resolve();
    this.unsavedNotes.delete(n.id);
    const p = api.saveNote(n).catch((e) => {
      this.unsavedNotes.add(n.id);
      throw e;
    });
    this.noteSaves.set(n.id, p);
    return p;
  }

  private patchNote(h: Horizon, period: string, patch: Partial<Note>) {
    const n = Object.assign(this.ensureNote(h, period), patch);
    this.emit();
    scheduleSave('note:' + n.id, async () => {
      if (this.unsavedNotes.has(n.id)) return this.noteReady(n);
      await this.noteSaves.get(n.id);
      await api.saveNote(n);
    });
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
      await api.saveNoteItem(it);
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
    const it: NoteItem = { id: crypto.randomUUID(), note_id: n.id, text, done: false, sort };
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

  addTopic(): GoalTopic {
    const t: GoalTopic = { id: crypto.randomUUID(), title: 'New goal', short_label: 'New', sort: this.topics.length ? Math.max(...this.topics.map((x) => x.sort)) + 1 : 0 };
    this.topics = [...this.topics, t];
    this.emit();
    scheduleSave('topic:' + t.id, () => api.saveGoalTopic(t), 0);
    return t;
  }

  renameTopic(id: string, title: string) {
    const clean = title.trim() || 'Untitled goal';
    const short = clean.split(/[\s&,]+/)[0].slice(0, 10) || clean.slice(0, 10);
    this.topics = this.topics.map((t) => (t.id === id ? { ...t, title: clean, short_label: short } : t));
    this.emit();
    scheduleSave('topic:' + id, () => api.saveGoalTopic(this.topics.find((t) => t.id === id)!));
  }
}

export const planner = new PlannerStore();

// ─── bootstrap ────────────────────────────────────────────────────────────────
let booting: Promise<void> | null = null;

/** Load everything once per session (after sign-in in Supabase mode). */
export function bootstrap() {
  if (!booting) {
    booting = (async () => {
      const { habits, topics } = await api.ensureDefaults();
      await Promise.all([journal.load(habits), planner.load(topics)]);
    })().catch((e) => {
      booting = null;
      throw e;
    });
  }
  return booting;
}

export function resetStores() {
  booting = null;
  journal.reset();
  planner.reset();
}
