export type Mood = 0 | 1 | 2 | 3 | 4; // happy, meh, sad, angry, sick

export interface Habit {
  id: string;
  name: string;
  icon: string; // asset key, e.g. 'habit-water'
  sort: number;
  archived: boolean;
}

/** One point of ink: x and y normalised 0..1 of the writing area, then pressure. */
export type InkPoint = [number, number, number];

export interface Stroke {
  tool: 'pen' | 'hl';
  color: string;
  points: InkPoint[];
}

export interface JournalDay {
  day: string; // YYYY-MM-DD
  mood: Mood | null;
  habits_done: string[];
  strokes: Stroke[];
  /** What was typed on the iPhone, as plain text; shown on the ruled lines under the ink. */
  text: string;
  updated_at?: string;
}

export type PaperStyle = 'lined' | 'grid' | 'dotted' | 'blank';

export interface UserSettings {
  paper_style: PaperStyle;
}

/** 'long' is no longer a To Do horizon: it is the note that holds a long-term goal's items. */
export type Horizon = 'week' | 'month' | 'quarter' | 'year' | 'long';

/** The To Do's horizons: Long term moved out into its own notebook on 16 November 2026. */
export type PlanHorizon = Exclude<Horizon, 'long'>;

/** How a goal is shown: a checklist (done items fold away) or a path of steps (in order, with the trail). */
export type GoalKind = 'list' | 'steps';

/** A long-term goal. Its items are the note with horizon 'long' and period_key 'l-<id>'. */
export interface GoalTopic {
  id: string;
  title: string;
  short_label: string;
  sort: number;
  kind: GoalKind;
  created_at?: string;
}

export interface Note {
  id: string;
  horizon: Horizon;
  period_key: string;
  title: string | null;
  completed_expanded: boolean;
  updated_at?: string;
}

export interface NoteItem {
  id: string;
  note_id: string;
  text: string;
  done: boolean;
  /** When it was ticked off (null while open, and for items ticked before goals had steps). */
  done_at?: string | null;
  sort: number;
  updated_at?: string;
}
