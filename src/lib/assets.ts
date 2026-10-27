import type { Horizon, Mood } from './types';

export const SIGNATURE = '/assets/covers/ze-yen-signature.png';
export const TODO_PHOTO = '/assets/covers/weekly-todo-note.jpg';
export const iconSrc = (key: string) => `/assets/emoji/${key}.svg`;

export const MOODS: { value: Mood; label: string; icon: string; color: string }[] = [
  { value: 0, label: 'Happy', icon: 'mood-happy', color: '#E3B12C' },
  { value: 1, label: 'Meh', icon: 'mood-meh', color: '#B59F5C' },
  { value: 2, label: 'Sad', icon: 'mood-sad', color: '#5B9BD5' },
  { value: 3, label: 'Angry', icon: 'mood-angry', color: '#DE5F3D' },
];
export const NOT_LOGGED_COLOR = '#D6C27A';

export const INK_COLORS = [
  { value: '#111111', label: 'Black' },
  { value: '#1E2B4A', label: 'Navy' },
  { value: '#C2410C', label: 'Orange' },
  { value: '#2F6B4F', label: 'Green' },
];

export const HORIZONS: Horizon[] = ['week', 'month', 'quarter', 'year', 'long'];

export const HZ: Record<Horizon, { label: string; note: string; strip: string; ink: string; decor: [string, string]; now: string; tabs: [string, string] }> = {
  week: { label: 'Week', note: '#FFF3A6', strip: '#F6E486', ink: '#7A5C0E', decor: ['#FBEA92', '#FFF6BC'], now: 'This week', tabs: ['#F6E486', '#EDD56B'] },
  month: { label: 'Month', note: '#FFDDC2', strip: '#F7CBA9', ink: '#8A4520', decor: ['#F9CFAE', '#FFE6D2'], now: 'This month', tabs: ['#F7CBA9', '#EEB88F'] },
  quarter: { label: 'Quarter', note: '#D4F0DA', strip: '#BFE6C8', ink: '#2E6143', decor: ['#C3E7CB', '#E0F5E5'], now: 'This quarter', tabs: ['#BFE6C8', '#A9D9B4'] },
  year: { label: 'Year', note: '#D6E8FB', strip: '#C2DBF6', ink: '#24497A', decor: ['#C6DDF7', '#E2EFFC'], now: 'This year', tabs: ['#C2DBF6', '#ABCBEF'] },
  long: { label: 'Long term', note: '#E6DDF8', strip: '#D7CAF1', ink: '#4E3A82', decor: ['#D9CDF3', '#EEE8FB'], now: '', tabs: ['#D7CAF1', '#C6B5E9'] },
};

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
