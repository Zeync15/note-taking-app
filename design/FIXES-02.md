# Fixes, round 2

Changes agreed after `design/FIXES-01.md`. Do FIXES-01 first if it is not finished. `design/SPEC.md` and the prototype in `design/prototype/notebook-prototype.html` have been updated to match; where FIXES-01 and this file disagree, this file wins (item 2 replaces the navigator position in FIXES-01 item 4).

## 1. Overview arrows must work

**What happens.** The ‹ and › arrows next to the period title do nothing.

**What it should be.** On every overview (Week, Month, Quarter, Year) the arrows step to the previous or next period, and the whole screen recomputes for it: the period title, the mood faces or calendar, the mood mix, the habit grid, the progress ring, and the best and weakest habit lines.

**Limits.** The arrows only go from the period that contains 1 October 2026 (the journal's first day) up to the current period. At either end the arrow is dimmed to 30% opacity, marked `aria-disabled="true"`, and does nothing. For the Week overview that means 28 Sep – 4 Oct 2026 up to this week. Month, Quarter and Year therefore start disabled until a second period exists.

**Partial periods.** Days before 1 October 2026 show as faded "Before" cells and are not counted. Every count, percentage and "x of y" uses only the days from the journal start up to today, so the first week reads "4 of 4 days logged", not "of 7". Future days show as outlined, not missed.

**Empty-day reminder.** "Thursday 22/10 is still empty, fill it in" is computed: it names the first past day in the period (not today) with no mood and no habits ticked, and disappears if there is none. Tapping it opens the journal on that day.

## 2. Overview controls row

**Landscape.** Use a three-column row (`grid-template-columns: 1fr auto 1fr`): an empty left column, the "‹ 19 – 25 Oct 2026 ›" navigator centred in the middle (directly under the "Overview" title), and the Week · Month · Quarter · Year switcher right-aligned in the third column.

**Portrait.** There is not enough width to centre it, so put the navigator on the left and the switcher on the right of the same row.

## 3. No focus border in the to-do lists

When adding or editing a to-do item (and the note title), show only the blinking caret, tinted in the note's ink colour (`caret-color`). No outline, box-shadow, border or iOS appearance styling on these inputs, in any focus state. The checkbox and × buttons must not keep a focus ring after a tap either: keep a visible ring only for keyboard focus (`:focus-visible`).

## 4. "+ List item" adds a row immediately

**What it should be.** Tapping "+ List item" instantly adds a real row at the end of the open items, with its drag handle and empty checkbox, and puts the caret in it, so the owner can type or write with the Pencil straight away. "+ List item" is a button, not a text field.

**Details.** Return in a row adds another row below it. A row that is still empty when it loses focus is removed. The "N completed" toggle and its divider are hidden when nothing is completed (an element with `display: flex` overrides the `hidden` attribute, so add `[hidden] { display: none }` for them). The "x of y done" label counts only rows that have text.

## 5. Upright and sideways layouts

The canvas has an "iPad upright" row with the four reference screens (Library, Daily journal, week overview, Weekly To Do week note).

**Daily journal.** Upright: one page at a time, as large as fits (keep the 530 : 660 ratio), and every turn moves exactly one day. Sideways: the two-page spread, where a turn moves two days. When the iPad rotates, stay on the same day. The navy cover boards show around the page in both orientations (FIXES-01 item 3), and the band's mood and habit buttons grow to 52 px when upright because there is room.

**Overviews.** Upright: Mood on top, Habits below, each full width; habit grid columns stretch to the width. Sideways: side by side, as before.

**Weekly To Do.** Upright: the sticky note grows taller (about 620 by 930 px on an 11-inch iPad) and keeps its left-edge tabs.

**Library.** Upright: both notebooks side by side, centred vertically.

Detect orientation from the available size (`matchMedia('(orientation: portrait)')` or width < height), not from the device, and re-lay out live on rotation.

## 6. Left page jumps at the end of the opening animation

**What happens.** During the opening animation the left page's header sits too low, then jumps to the top when the live book takes over. Once the book is open, the ruled lines may also only appear behind written text.

**Why.** The page-flip library sets its own `display`, width and height on every `.page` element, which breaks a flex layout placed directly on `.page`; and the copy of the left page drawn on the back of the turning sheet was not sized to the full page.

**How.** Put each page's contents in an inner wrapper, `.page-inner { position: absolute; inset: 0; display: flex; flex-direction: column; }`, and never rely on layout styles on `.page` itself. Inside the animation scene, size every page copy to 100% of its sheet or face. The header must land exactly where it stays, with no movement at the hand-over.

## Checklist

1. Week overview arrows go back to 28 Sep – 4 Oct and forward to this week, counts use only real days, the reminder updates.
2. Arrows centred under the title with the switcher on the right (landscape); left and right when upright.
3. No blue or any focus border when typing a to-do.
4. "+ List item" gives a ready-to-type row instantly; no "0 completed" line.
5. Rotating the iPad switches between one page and the spread without losing the day; overviews stack upright.
6. No header jump at the end of the opening animation; ruled lines fill the whole page.
