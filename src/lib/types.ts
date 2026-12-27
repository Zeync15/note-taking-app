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

/** Where a recipe stands, as in the Notion book: to try, tried, perfected. */
export type RecipeStatus = 'try' | 'tried' | 'perfect';

/**
 * A recipe's photo, chosen from Unsplash. Only where it is and who to credit is kept: Unsplash's rules
 * have the app show the photo straight from Unsplash (`raw` is its base address, sized when shown).
 */
export interface RecipePhoto {
  id: string;
  raw: string;
  by: string;
  by_url: string;
  color?: string;
}

/** One recipe. Its three lists are lines of text, in order. */
export interface Recipe {
  id: string;
  name: string;
  status: RecipeStatus;
  /** 0 (not rated) to 5 stars. */
  rating: number;
  portion: string;
  cuisine: string;
  ingredients: string[];
  steps: string[];
  tweaks: string[];
  /** Where it came from: websites, opened with a tap, or plain words. */
  refs: string[];
  photo: RecipePhoto | null;
  created_at: string;
  updated_at?: string;
}

/** One page of an Unsplash search, and whether there is another after it. */
export interface PhotoPage {
  photos: PhotoResult[];
  more: boolean;
}

/** One photo from an Unsplash search, as the picker shows it. */
export interface PhotoResult extends RecipePhoto {
  alt: string;
  /** Unsplash asks to be told when a photo is chosen; this is the address to tell. */
  download_location: string;
}
