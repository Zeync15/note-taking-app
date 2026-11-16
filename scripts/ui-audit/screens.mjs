// Every screen and state the audit captures. `path` is opened fresh each time;
// `ready` is a selector that must be visible; `after` runs extra steps (opening
// a menu, for example) and may return { note, held, cleanup, skip }.
import { EMPTY_WEEK_DAY, FILLED_DAY, FIXED_TIME } from './seed.mjs';

const JOURNAL_READY = '.book-host:not(.closed) .page-inner';

/**
 * Tap a control the way a person would and wait for what it opens. If the
 * control is covered or cut off so a real tap cannot land, say so in the note
 * and open it by script, so the opened state is still captured.
 */
async function open(page, selector, appears) {
  // Find a point on the control where a tap would really land on it. Tapping at
  // that point, rather than asking the browser to click the element, keeps the
  // browser from scrolling a cut-off control into view first.
  const target = await page.evaluate((sel) => {
    const els = [...document.querySelectorAll(sel)].filter((el) => el.getBoundingClientRect().width > 0);
    for (const [index, el] of els.entries()) {
      const r = el.getBoundingClientRect();
      for (const fx of [0.5, 0.25, 0.75, 0.1, 0.9]) {
        for (const fy of [0.5, 0.25, 0.75]) {
          const x = r.left + r.width * fx;
          const y = r.top + r.height * fy;
          const top = document.elementFromPoint(x, y);
          if (top && (el === top || el.contains(top))) return { index, x, y };
        }
      }
    }
    return els.length ? { index: 0 } : null;
  }, selector);
  if (!target) return { note: 'The control for this state was not on screen, so the state is not shown.' };
  let note;
  if (target.x === undefined) {
    note = 'The control for this state could not be tapped (covered or cut off). It was opened by script.';
    await page.evaluate((sel) => [...document.querySelectorAll(sel)].find((el) => el.getBoundingClientRect().width > 0).click(), selector);
  } else {
    await page.mouse.click(target.x, target.y);
  }
  const opened = await page
    .locator(appears)
    .first()
    .waitFor({ state: 'visible', timeout: 4000 })
    .then(() => true, () => false);
  if (!opened) note = 'Tapping the control opened nothing.';
  return { note };
}

/**
 * The closed book only shows for a moment while the journal opens from the
 * Library. Pausing the page clock holds the opening sequence (it runs on
 * timers), so the book can be captured lying shut on the desk.
 */
async function closedBook(page) {
  await page.locator('.book-journal').click();
  await page.locator('.scene .group').waitFor({ state: 'attached', timeout: 10000 });
  await page.clock.pauseAt(new Date(FIXED_TIME.getTime() + 30 * 60_000));
  await page.waitForTimeout(1200); // real time: the move from the shelf finishes
  return { held: true, cleanup: () => page.clock.resume() };
}

/**
 * Scroll the screen's scroll areas to the end, to show what sits below the
 * first view. Where nothing scrolls, the screen is the same as the unscrolled
 * one and is skipped.
 */
const scrolled = (selector) => async (page) => {
  const moved = await page.evaluate((sel) => {
    let n = 0;
    for (const el of document.querySelectorAll(sel)) {
      if (el.scrollHeight <= el.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
      el.scrollTop = el.scrollHeight;
      n++;
    }
    return n;
  }, selector);
  return moved ? {} : { skip: 'Nothing scrolls at this size' };
};

const overview = (range, title, query = '') => ({ id: 'overview-' + range + (query ? '-empty' : ''), group: 'Overview', title, path: `/overview/${range}${query}`, ready: '.ov-spread' });
const todo = (h, title) => ({ id: 'todo-' + h, group: 'To Do', title, path: '/todo/' + h, ready: '.sticky.current' });

export const SCREENS = [
  { id: 'library', group: 'Library', title: 'Library', path: '/', ready: '.library .book-pad' },

  { id: 'journal-today', group: 'Journal', title: 'Open on today, nothing written', path: '/journal', ready: JOURNAL_READY },
  { id: 'journal-filled', group: 'Journal', title: 'Open on a filled day', path: '/journal?day=' + FILLED_DAY, ready: JOURNAL_READY },
  {
    id: 'journal-calendar',
    group: 'Journal',
    title: 'Go to date',
    path: '/journal?day=' + FILLED_DAY,
    ready: JOURNAL_READY,
    after: (page) => open(page, 'button[aria-label="Go to date"]', '.popover'),
  },
  {
    id: 'journal-settings',
    group: 'Journal',
    title: 'Settings menu',
    path: '/journal?day=' + FILLED_DAY,
    ready: JOURNAL_READY,
    after: (page) => open(page, 'button[aria-label="Settings"]', '.popover'),
  },

  overview('week', 'Week'),
  overview('month', 'Month'),
  overview('quarter', 'Quarter'),
  overview('year', 'Year'),
  overview('week', 'Week with no entries', '?d=' + EMPTY_WEEK_DAY),
  { id: 'overview-week-end', group: 'Overview', title: 'Week, scrolled to the end', path: '/overview/week', ready: '.ov-spread', after: scrolled('.ov-stage, .ov-body') },
  { id: 'overview-month-end', group: 'Overview', title: 'Month, scrolled to the end', path: '/overview/month', ready: '.ov-spread', after: scrolled('.ov-stage, .ov-body') },

  todo('week', 'Week'),
  { id: 'todo-week-end', group: 'To Do', title: 'Week, list scrolled to the end', path: '/todo/week', ready: '.sticky.current', after: scrolled('.sticky.current .sticky-body') },
  todo('month', 'Month'),
  todo('quarter', 'Quarter'),
  todo('year', 'Year'),
  { id: 'goals', group: 'Long term goals', title: 'The goals (sideways: with the first goal)', path: '/goals', ready: '.goal-list' },
  { id: 'goals-steps', group: 'Long term goals', title: 'A goal shown as steps', path: '/goals/seed-goal-0', ready: '.goal-page' },
  { id: 'goals-checklist', group: 'Long term goals', title: 'A checklist goal', path: '/goals/seed-goal-1', ready: '.goal-page' },
  { id: 'goals-new', group: 'Long term goals', title: 'A new, empty goal', path: '/goals/seed-goal-4', ready: '.goal-page' },
  {
    id: 'todo-jump',
    group: 'To Do',
    title: 'Choose a month',
    path: '/todo/month',
    ready: '.sticky.current',
    after: (page) => open(page, '.sticky.current [aria-label^="Choose"]', '.popover, .sheet'),
  },

  // Last, because it pauses the page clock.
  { id: 'journal-closed', group: 'Journal', title: 'Closed book, opening from the Library', path: '/', ready: '.library .book-journal', after: closedBook },
];
