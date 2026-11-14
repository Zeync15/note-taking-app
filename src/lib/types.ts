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
  updated_at?: string;
}

export type PaperStyle = 'lined' | 'grid' | 'dotted' | 'blank';

export interface UserSettings {
  paper_style: PaperStyle;
}

export type Horizon = 'week' | 'month' | 'quarter' | 'year' | 'long';

export interface GoalTopic {
  id: string;
  title: string;
  short_label: string;
  sort: number;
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
  sort: number;
  updated_at?: string;
}
