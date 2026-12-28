# Ze Yen Notebook: product and build spec

This document compiles every decision made while designing the app. The visual source of truth is the design canvas (one board per screen; the board titles and the coloured sticky notes on the canvas are explanations, not app UI). The behavioural source of truth is the prototype in `design/prototype/notebook-prototype.html`.

A copy of the canvas's boards is kept in `design/canvas/` (see its README for the date it was taken and how the boards map to screens).

Where things sit on each screen on the owner's iPhone 17 and iPad 11, upright and sideways, is recorded in `design/LAYOUTS.md`. That file writes down the measurements the canvas's boards show. Since 16 November 2026 the canvas wins: where it and anything else disagree, including this document and the code, the canvas is right and the others are brought into line.

## 1. What the app is

A self-use iPad app of notebooks on a Library screen: the Daily journal, the Weekly To Do, Overview, Long term goals and Recipes. The **Daily journal** has one page per day, turns like a real book, and is written in with the Apple Pencil; each page also records a mood and a set of habits, which feed weekly, monthly, quarterly and yearly overviews. The **Weekly To Do** is a planner of sticky notes for the week, month, quarter and year; notes are typed lists in the style of Google Keep and Notion, and swiping peels the top note off the pad.

The app is a PWA because the owner has no Mac. It must work offline enough to keep writing when the connection drops (see section 9) and must feel native on iPad Safari when launched from the home screen.

## 2. Screens and navigation

| Screen | Reached from | Canvas board |
|---|---|---|
| Library ("Notebooks") | App start | Library |
| Daily journal (closed book, then one page per day) | Tap the Ze Yen cover | Daily journal: one page per day; Turning |
| Overview: Week, Month, Quarter, Year | Its own notebook on the Library (the colour pie), or the overview button in the journal's band | Overview (`Overview*`) |
| Weekly To Do: Week, Month, Quarter, Year | Tap the sticky-note pad | To Do (`Todo*`) |
| Long term goals: the goals, one goal | Its own notebook on the Library (the trail cover) | Long term goals (`Goals*`) |
| Recipes: the list, one recipe, choosing a photo | Its own notebook on the Library (a red cooking pot) | Recipes (canvas, Proposed changes, rows 7 to 7d) |
| Pickers (week calendar, month grid, quarter grid, year grid) | Note title, or the calendar tab on the Week note | To do: jump to a year |

No screen has a back control (decided 16 November 2026): the system's own back, an edge swipe on the iPad and iPhone or the browser's back on a desktop, returns to where a screen was opened from. Going back from the journal therefore no longer plays the closing animation. Only one screen shows at a time, full screen.

## 3. Design tokens

| Token | Value | Use |
|---|---|---|
| Desk | `#ECE9E3` | App background behind books and notes |
| Paper | `#FFF6C7` | Journal page (notepad yellow) |
| Band | `#FBE591` | Journal page header band |
| Rule | `#EAD98E` | Ruled lines (48 px pitch at a 660 px page) and dividers on journal paper |
| Ink | `#1E2B4A` | Primary text and default Pencil ink |
| Accent | `#2B4C9B` | Links and back buttons |
| Today tag | `#6B4A1F` background, `#FFF6C7` text | "Today", "This week" and similar tags |
| Honey | `#FFE07A` fill, `#E3C14F` border, `#C9971C` strong | Done states, progress ring |
| Journal cover | `#2A2C49` | Navy cover |
| Cover speckles | `#8FD3E8` (light blue), `#C9A85A` (gold) | ~150 small flecks |
| Cover strap | `#171829` | Elastic closure band |
| Ribbon | `#1B1C22` | Bookmark ribbon |
| Week note | `#FFF3A6`, strip `#F6E486`, ink `#7A5C0E` | Lemon |
| Month note | `#FFDDC2`, strip `#F7CBA9`, ink `#8A4520` | Peach |
| Quarter note | `#D4F0DA`, strip `#BFE6C8`, ink `#2E6143` | Mint |
| Year note | `#D6E8FB`, strip `#C2DBF6`, ink `#24497A` | Sky |
| Goals | paper `#FBF1E4`, band `#F6D7AE`, ink `#3B2E22`, muted `#6B5A4E`, steps `#5F6B38`, flag `#C8392F` | Long term goals (golden hour, like its cover) |
| Mood colours (charts) | happy `#E3B12C`, meh `#B59F5C`, sad `#5B9BD5`, angry `#DE5F3D`, sick `#7DB46C`, not logged `#D6C27A` | Overviews |

Typography is Instrument Sans (Google Fonts) for all UI text. Caveat appears only as stand-in "handwriting" in mockups; real handwriting is Pencil ink. Minimum touch target is 44 by 44 px everywhere. Support light and dark system appearance for the desk and chrome; the paper, notes and covers keep their colours in dark mode.

## 4. Library

**Changed on 24 December 2026:** Recipes is a fifth notebook, so the shelf is one row of five sideways, three then two, centred, on the iPad upright, and two in a row on the iPhone (two, two, then the fifth centred); it stands on the shelf as a tomato-red cooking pot, not a book, and opens by its lid coming off to the right and its screen coming out of the pot (`LAYOUTS.md`, Recipes). The rest of this paragraph describes the shelf of four it replaced.

**Changed on 16 November 2026 (canvas board `Main` and its size wrappers):** the shelf is a grid made for four notebooks: one row of four sideways, two by two upright. Each item has only its name underneath, in bold, lowercase and centred. The pad and the pie sit centred up and down against the journal cover beside them. The four items are the Daily journal, the Weekly To Do, Overview and Long term goals. `LAYOUTS.md` has the sizes.

The **Overview** item is not a book either: it is a round pie of ten equal slices in ten bright colours, clockwise from the top red, orange, yellow, lime, green, teal, blue, indigo, purple and pink, with thin cream lines between the slices. Tapping it opens the week overview.

The **Long term goals** item is a picture, edge to edge with rounded corners and no spine: a dotted trail winding up a snow-capped peak to a red flag, at golden hour, with a big low sun partly behind the mountain. Tapping it opens the goals.

The **Daily journal cover** is a navy book (`#2A2C49`) with 14 px rounded corners on all four corners (spine side as well as the opening edge), a darker spine strip, about 150 speckles in light blue and gold, the owner's yellow signature "Ze Yen" (`public/assets/covers/ze-yen-signature.png`, about 47% of the cover width, near the top), a dark blue elastic strap running vertically near the right edge and overhanging the top and bottom by a few pixels, and a dark ribbon tail. Generate the speckles from a seeded random so they never shift.

The **Weekly To Do** is not a book. It is a square sticky-note pad: four notes in the peach, mint, sky and lilac planner colours sit slightly askew underneath, and the top note is the signpost photo with "Weekly" and "To Do" painted on the arms (`public/assets/covers/weekly-todo-note.jpg`), with a faint adhesive strip along its top and a lifted-corner shadow.

Every cold start shows the journal's cover breathing in the middle of the desk until the notebooks have loaded, unless they load within 300 ms (3 December 2026; it replaced the "Opening…" text; timings in `design/LAYOUTS.md`). Tapping the journal cover moves and grows that cover into the closed book on the journal screen, which opens as soon as it lands (section 5.6). The other three notebooks open in the journal's rhythm (decided 27 November 2026), 1640 ms each: they fly from the shelf (0–450 ms) and open as soon as they land, on the journal's page-turn curve `cubic-bezier(.35,.1,.2,1)` (the To Do in one 850 ms move with four things following one after another, 850 ms each; the overview and long term goals in one 1130 ms move, 510–1640 ms); the Library behind the overview and long term goals darkens where it is and never shrinks (3 December 2026); there is no small step before the main move and no pause or fade at the end. Tapping the pad grows it into the current week's sticky note, peels the signpost note off and drops the four horizon tabs into place one by one. Tapping the Overview pie flies it to the middle of the screen and opens the overview out of it through a growing circle, with no pages turning past it (dropped 3 December 2026; opened from the journal there is no flight, so it takes 1130 ms). Tapping the Long term goals cover flies it to the middle of the screen, keeping its shape, and its rectangle grows into the whole screen with the goals screen in it (3 December 2026; it used to swing open like a book with three leaves following, which stretched the cover and shook on the iPhone). Each X plays its opening exactly backwards. Timings are in `design/LAYOUTS.md` and on the canvas boards "Closing the To Do", "Opening and closing the overview" and "Opening and closing long term goals".

## 5. Daily journal

### 5.1 Pages

A day is **one page across the whole width, at every size** (built 16 November 2026), never a left and a right half. Sideways the whole wide page turns over in one turn; upright the same page is fitted to the width. One turn is always one day.

The journal starts on **1 October 2026**. There is one page per calendar day from that date up to and including 31 December of the current year, created automatically even if the owner writes nothing that day, so a missed day can be filled in later by turning back and days ahead can be written in by turning forward. Opening the journal always lands on today's page. Treat days as virtual: do not insert a database row until something on that day changes.

Index 0 of the book is an inside-cover page (pale `#F4EBC4`, label "Daily journal, from 1 October 2026"); from then on day N (1 October = 1) is page N. Rotating the iPad keeps the same day open. Detect orientation from the available size and re-lay out live.

The page is as large as fits inside a margin: 16 all round upright; sideways 56 left and right and 24 above and below, so the book stands clear of the edges. In a desktop window the book is 1160 × 800 at most, its cover included, in the middle of the window. A navy `#2A2C49` cover backing shows 10 px beyond the page on all four sides, with 14 px rounded corners; the page's corners have a 4 px radius. `LAYOUTS.md` has the sizes on each device.

### 5.2 Page template

Each page has a honey header band across the whole page and a writing area. The band's top row holds the journal's controls (section 5.5). Below it come the date and the tracker row: the trackers sit at the right of the date's row sideways (44 px each), on their own row upright (52 px), and on the iPhone the moods take one row and the habits another.

The **band** shows the date on one line in the format `Saturday, 24/10/2026` (weekday, comma, DD/MM/YYYY), in 21 px bold `#3A2E0A`, and a brown "Today" tag beside it on today's page only. The tracker row has the five **mood** buttons, a thin vertical divider (`#D9B94A`), then the **habit** buttons.

Moods are a radio group with no visible radio circles; the emoji themselves are the options. In order: happy (`mood-happy.svg`, Noto U+1F642), meh (`mood-meh.svg`, U+1F611, "-_-"), sad (`mood-sad.svg`, U+1F622, ":'("), angry (`mood-angry.svg`, U+1F621, the red one), sick (`mood-sick.svg`, U+1F927, the sneezing face). When nothing is picked all five are full colour; once one is picked, the others turn grey and 30% opaque. Tapping the picked one again clears it.

Habits are toggles. Default list, in order: exercise (`habit-exercise.svg`, a man running), cooking (`habit-cooking.svg`, a frying pan; added 28 December 2026), read (`habit-read.svg`), chores (`habit-chores.svg`, a broom), outing (`habit-travel.svg`, an airplane: a meal out or a trip; added November 2026 as Travel, renamed 28 December 2026). Defaults missing by icon are created on load, so existing users get new ones too. Water (`habit-water.svg`) was dropped in November 2026 and enough sleep (`habit-sleep.svg`, a bed) on 28 December 2026, when cooking took its place; both are archived, not deleted. A done habit sits on a 36 px paper-coloured disc at full colour; a not-done habit is grey and 30% opaque with no disc. The habit list must be editable later (add, rename, reorder, archive), so store habits in their own table rather than hard-coding them; archived habits keep their history.

The **writing area** is lined paper: an 80 px line pitch for every 1060 px of page width, scaled with the real page width, rule colour `#EAD98E`. Grid and dotted paper use 40 px spacing, scaled the same way. It scrolls up and down; a sideways swipe turns the page. Paper style (lined, grid, dotted, blank) is a per-user setting reached from the ⋯ menu.

### 5.3 Pencil ink

Draw on a canvas laid over the writing area. Only `pointerType === 'pen'` draws; on a computer, Shift plus mouse drag also draws (for testing). Use pressure for stroke width (the prototype uses `1.1 + pressure × 2.6` scaled by page width) and `getCoalescedEvents()` for smooth lines; render with `perfect-freehand` in the real app. Store strokes as arrays of `[x, y, pressure]` with x running from 0 to 2 across the page's full width (the span of the two pages a day used to have, so older writing keeps its place) and y in the same units (half the page width), rounded to 4 decimals, so pages redraw correctly at any size and rotation. Ink is a drawing and never re-wraps: on a narrower page the same lines show smaller, with the same line breaks.

On the iPhone a pinch out zooms the page to 250%; zoomed in, a finger drag pans along the line in any direction and never turns the page, and the 250% pill (with the hint "Drag to read on · pinch to fit") or a pinch in fits the page again. Turning the page also fits it. (Double-tap zoomed too until 8 December 2026; on typed words it now selects a word.)

### 5.3a Typing on the iPhone (8 December 2026)

The iPhone has no Pencil, so its journal is typed with the keyboard; the iPad keeps the Pencil and doesn't type. A tap on the paper brings up the keyboard, the caret where the finger landed. A day's typed words are plain text (`journal_days.text`), in Cedarville Cursive (so they look like handwriting; only these words use it) in the ink colour on the ruled lines, one line clear under any Pencil ink, and measured against the page width like ink (18 on the iPhone), so they break in the same places on the iPad. While typing, the page ends 16 above the keyboard, the band shrinks to one row (the date and Done) and the page doesn't turn. An empty day stays blank. Layout details are in `LAYOUTS.md`; the canvas boards are on the Proposed changes page, rows 5 and 6.

On the canvas, a `touchstart` whose touches include `touchType === 'stylus'` must call `stopPropagation()` and `preventDefault()` so the page-flip library never sees the Pencil and Safari never shows the magnifier. Fingers are not stopped and fall through to the page flip.

Toolbar, at the start of the band's top row, black on the band's colour: pen, highlighter, eraser, lasso select, then three ink colours (navy `#1E2B4A`, orange `#C2410C`, green `#2F6B4F`), then undo and redo. Pen and navy are the defaults.

### 5.4 Page turning

Use `page-flip` in HTML mode with these settings, which were tuned in the prototype: the page's own size (section 5.1), `size: 'stretch'`, `minWidth` 60% of the page width (so the book, one page wide, always shows one page at a time), `showCover: false`, `usePortrait: true`, `mobileScrollSupport: false`, `drawShadow: true`, `maxShadowOpacity: 0.45`, `flippingTime: 800`, `disableFlipByClick: true`, `swipeDistance: 100` (30 turned the page on accidental brushes), `startPage` set to today's index. Turning the page (canvas section "Turning the page", 17 November 2026): going to the next day, today's page curls up from its bottom-right corner, follows the finger to the left and turns away onto the next day; going to the day before is the same curl, mirrored: it curls up from the bottom-left corner, follows the finger to the right and turns away onto the day before. Let go past the middle and it turns, before it and it springs back; a quick swipe plays the whole turn. The curled-up back of the page is plain paper in both directions. page-flip's own backward turn (a flat sheet sliding in from the left) is not used, and its copy of the turning page is drawn as plain paper so its band, date and buttons never show under the curl. The library ignores touches that start on a `<button>`, so give every image inside a button `pointer-events: none`, otherwise taps on emoji start a page drag.

### 5.5 Journal controls

There is no top bar, no back button and no "Saved" indicator. The controls are drawn in black in the top row of the page's band, so they turn with the page: the Pencil toolbar on the left (iPad only; the iPhone has no Pencil), and on the right a bar-chart icon (no month name) that opens the current page's month in the overview, a calendar icon to jump to any date, a ⋯ menu (paper style and future settings), and the X that closes the journal. All four are plain icon buttons.

An **X**, last in the band's top row at every size (after overview, calendar and ⋯), closes the journal with the closing sequence (section 5.7), then shows the Library. It is the same plain X as the To Do's, with no background. The system's back (an edge swipe, or the browser's back) still returns to the Library, without the animation.

### 5.6 Opening animation (closed book to today)

The book is the **same size closed, opening and open** (16 November 2026): its boards are the open page's boards, so nothing grows or shrinks. Sideways the closed book is half the page wide plus its outer board, centred; as it opens it slides right until its spine is the page's centre line, so its two open halves become the one full page. Upright it is the page plus its boards and the cover swings away off the left edge. Each hinge uses `perspective(8 × the book's width)`, so a turning sheet looks the same at every size.

Opened from the Library, the closed book comes onto the desk with the strap on and the ribbon's tail hanging below the bottom edge by the spine, and opens straight away (16 November 2026: no tap). The paper inside is the journal's own, never blank: the page block is the day that opens (its right half sideways), and the three leaves are the three days before it, each showing its band, lines and writing; sideways each leaf's back is the left half of the next day, so the last leaf to land is the open page's left half. The book opens onto the real page. The sequence (times from the moment the book lands, 510 ms after the tap):

| Time | What happens |
|---|---|
| 20 to 400 ms | The strap slides off past the right edge (translate right 22% of the page block's width, rotate 7°, fade out) |
| 140 to 300 ms | The ribbon gets a small tug upward (16 px) and settles (6 px) |
| 360 ms | The cover turns (0° to −180° around the spine, 850 ms, `cubic-bezier(.35,.1,.2,1)`); sideways the book slides to its open place over 900 ms. The ribbon fades out as the cover lifts, so no dark line ever lies across the pages |
| 450, 520, 580 ms | The three leaves (the days before) riffle over the same way |
| 630, 720, 790, 850 ms | As each sheet passes upright (0.27 s into its turn) it moves to the left stack, above the ones before it (cover first) |
| 1800 ms | The live page shows under the book |
| 1830 to 2100 ms | The book fades away over the open page, which is the same picture |

The strap is a flat band with no shadow, and it sits on the cover itself, so it shows with the book from the first frame. No sheet has shading or an edge line at the spine, so no line runs down the middle while the book opens or closes. Tapping during the animation skips to the end. With reduced motion, fade straight to the open page. Opened any other way (a link to a day, or with reduced motion) the journal opens straight on the page.

### 5.7 Closing animation

The X plays the opening backwards, exactly (17 November 2026): the opening's moves from the strap coming off (20 ms) to the last leaf landing (1430 ms), mirrored in time, each with its easing reversed (`cubic-bezier(a,b,c,d)` becomes `(1−c,1−d,1−a,1−b)`). It starts from the page as it is (same day, same scroll), so nothing on the page disappears. The opening's still tail (lying open, then the fade to the identical live page) has no move to reverse, so the closing starts at once. Times from the tap on the X:

| Time | What happens |
|---|---|
| 20, 80, 150 ms | The three leaves fall back, the last to land first (850 ms each); the open page underneath goes as the first lifts |
| 190 ms | Sideways the book slides back to the centre (900 ms) |
| 240 ms | The cover falls back (850 ms) |
| 600, 660, 730, 820 ms | As each sheet passes upright (0.58 s into its fall, with the reversed easing) it moves to the right stack, on top of the ones before it, so the cover never slides under the pages |
| 890 to 1090 ms | The ribbon's tail shows again under the shut cover, with its tug backwards (up 16 px, then back down) |
| 1050 to 1430 ms | The strap slides back on |
| 1510 to 1960 ms | The closed book flies back onto its spot on the shelf (the grow from the shelf, backwards, easing `cubic-bezier(.8,0,.8,.2)`), and the Library shows |

Opened without the Library's move (a link to a day, a reload), the closed book fades where it lies instead. Skippable by tapping; with reduced motion it is a short fade.

## 6. Overview

Overview is its own notebook (path `/overview/<range>`), opened from the Library or from the journal's overview button. Four screens with the same two-page layout. There is no title bar and no back button: the top of the screen is one row (60 tall): in landscape the period navigator ("‹ October 2026 ›") is centred and the Week · Month · Quarter · Year switcher is right-aligned (three-column grid); in portrait the navigator is on the left and the switcher on the right. The arrows step through periods from the one containing 1 October 2026 up to the current one, are dimmed and inert at either end, and every number on the screen recomputes for the chosen period using only the days from the journal start up to today. In portrait each period is one page, Mood above Habits, and the page scrolls as a whole. The periods are the pages of a book and turn with page-flip exactly as the journal's pages do (a spread sideways, one page upright; `LAYOUTS.md` has the details). The left page is **Mood**, the right page is **Habits**; their bands say only that, with no period subtitle. The pages fill all the height below the controls row (16 px bottom margin) and nothing is clipped; if content is still too tall, the page body scrolls inside the page. Everything is derived from the daily entries; there is nothing extra to fill in. Days before 1 October 2026 and days after today are shown as faded or outlined, never as "missed".

**Week** (Monday to Sunday). Mood: seven columns, each with weekday, date and the picked emoji in a white circle; a skipped day is a dashed empty circle; today has a brown ring and tag; then a "Mood mix" list with a bar per mood plus "Not logged", counted in days; then a button for the first empty past day ("Thursday 22/10 is still empty, fill it in") that opens that page. Habits: a progress ring (done check-ins over habits × days so far), a "Best: …" and "Needs love: …" line, and a grid of habits × seven days with honey ticks and a per-row count such as 4/7.

**Month**. Mood: a Monday-first calendar of the month with the emoji in each day cell, dashed cells for skipped days, faint cells for future days, today ringed; then a single stacked mood-mix bar with a legend. Habits: the ring and best and weakest lines, then one row per habit with one small square per day of the month (filled honey `#C9971C` when done, light when missed, outlined when still to come) and a count over days so far.

**Quarter**. Mood: one card per month with the most common mood's emoji, "Mostly happy", a small mood-mix bar and days logged; future months say "Not yet". Habits: the ring and best and weakest lines, then a table of habit × month percentage with a mini bar, plus a total in days.

**Year**. Mood: a "year in pixels", 12 columns (January to December) by 31 rows of 13 px squares coloured by mood, with impossible dates left empty, pre-start days faded and future days outlined; beside it the most common mood so far and a legend with counts. Habits: the ring and best and weakest lines, then per habit twelve small vertical bars whose height is the share of that month's days the habit was done.

Linking: the overview opens on the period of the journal page being viewed. Tapping any day (a week column, a month cell, a year pixel) should return to the journal on that day's page. A pinch-in gesture on the journal to zoom out into the overview (and pinch-out to go back) was proposed but not confirmed; build the pill and tap-a-day links first.

## 7. Weekly To Do planner

### 7.1 Layout

One sticky note at a time, about 600 by 560 px in landscape and about 620 by 930 px in portrait, centred on the desk and rotated −0.5°, with a 34 px darker adhesive strip along the top, a lifted-corner shadow, and two notes of the same horizon peeking out askew behind it. Under the top bar is a horizon switcher: Week, Month, Quarter, Year, Long term, each with a small swatch of its note colour.

A column of index tabs sits on the **left** edge of the note, fully outside it and fully readable (rounded on the outer end). The tab for the current period is the note's own colour; the others alternate between two darker shades of it. A small dot on a tab means that period has items.

| Horizon | Left-edge tabs | Note title | Subtitle |
|---|---|---|---|
| Week | A single calendar tab that opens a week picker (weeks are too many for tabs) | `19 – 25 Oct` (or `26 Oct – 1 Nov` across months) | `Week 43, 2026` (ISO week) |
| Month | Jan to Dec of the note's year | `October 2026` | `1 – 31 Oct` |
| Quarter | Q1 to Q4 | `Q4 2026` | `Oct – Dec` |
| Year | Years in **descending** order (for example 2028, 2027, 2026, 2025, 2024) | `2026` | `Jan – Dec 2026` |

Weeks start on Monday. A brown tag ("This week", "This month", "This quarter", "This year") marks the current period. The title is editable; a custom title (for example the year note called "2026 upgrade") replaces the period name, and the subtitle then shows the period. Tapping the title (it carries a small ▾) opens the picker for that horizon: a small calendar for weeks, a 12-month grid for months, Q1 to Q4 per year for quarters, and a grid of years for years. Pickers show the current period highlighted, a dot on periods with items, and a button to snap back to the current one. There are no side arrows and no strip of chips under the note in the final design.

### 7.2 Lists (Google Keep and Notion style)

Each note is a checklist. Open items come first, each with a six-dot drag handle, a square checkbox in the note's ink colour, and an editable text line; then a "+ List item" button. Tapping it immediately adds a real row (handle and empty checkbox) at the end of the open items with the caret in it. Inputs show no focus border of any kind, only a caret in the note's ink colour; buttons keep a ring for keyboard focus only. Return creates a new item below and focuses it; Backspace in an empty item deletes it and focuses the previous one; an item left empty on blur is removed; a × appears on hover or focus (faintly always on touch devices) to delete. Dragging the handle reorders open items (pointer capture on the row, swap with a neighbour when crossing its midpoint).

Ticking moves an item into a collapsible "N completed" section under a divider, where it shows a filled checkbox and struck-through grey text; unticking moves it back to the end of the open list. A progress label at the top right reads "3 of 7 done", counting only items that have text. The completed toggle and its divider are hidden when nothing is completed. The note body scrolls when long; style its scrollbar to blend in (transparent track, thin rounded thumb in the note's ink colour at about 30% opacity).

With the Apple Pencil, writing into an item uses the iPad's built-in Scribble to turn handwriting into text, so items are always plain text inputs.

### 7.3 Peel-off swiping

Dragging the note sideways with a finger or mouse (never the Pencil) peels it off the pad. The gesture only starts when horizontal movement exceeds 10 px and is clearly more horizontal than vertical; it must not start on buttons or drag handles, and with a mouse not on text inputs. As soon as the direction is known, render the destination note underneath (drag left = next period, drag right = previous). While dragging, the note hinges on its top edge: `transformOrigin: top center`, translateX by half the drag, lift up to 30 px, `rotateX` up to 40° and `rotateZ` up to 12° in the drag direction, with a growing shadow; if there is no period in that direction the note moves at a quarter of the distance and springs back. Releasing past 110 px, or faster than 0.6 px/ms, completes the peel: 480 ms `cubic-bezier(.45,0,.8,.3)` to `translate(±520px, −160px) rotateX(72deg) rotateZ(∓30deg)` while fading out, then the note underneath becomes the current one. Otherwise it springs back in 300 ms. Index tabs and pickers jump without animation or with a single peel.

## 7b. Long term goals

**Added on 16 November 2026** (canvas boards `Goals*`): long-term goals moved out of the To Do into their own notebook. A goal is a title and its items, and there can be as many goals as the owner likes. Each goal is shown one of two ways:

- **A checklist** (the default for a new goal): order does not matter. The open items show in order with drag handles; ticked items fold under an "N done" toggle, struck through, in the order they were ticked. Its card shows "4 to do · 12 done" and previews the next open items.
- **A path of steps**: every item is a step, in order, with drag handles, and done steps stay in place, ticked. The next step to take is bold. The band and the card show the trail: one stop per step, filled when done, with a flag that turns red when every step is done. The card says "3 of 7 steps done".

The goal's ⋯ menu switches between the two ("Show as steps" / "Show as a checklist") and deletes the goal. A new goal with no items also offers "Make it a path of steps" once. Switching keeps every item: checklist to steps puts the done items first, in the order they were ticked (the path already walked), then the open ones in list order; steps to checklist folds the done items away.

The list of goals has a "New goal" box under it. The goal's title is edited in place in its band, which also says how far along it is and when it was started; items are added in the box pinned to the bottom of the page and edited in place. There is no back button: the system's back returns from a goal to the list, and from the list to the Library. `LAYOUTS.md` has the sizes.

## 7c. Recipes

**Added on 24 December 2026** (canvas, Proposed changes, rows 7 to 7d): a fifth notebook, in place of the owner's Notion Recipe Book, built to be quicker to type in.

- **The list** is a gallery of cards, the newest first: each recipe's photo, name and status. Four tabs filter it: All, To try, Tried, Perfected; under them, one sliding line of the cuisines in use filters it by cuisine as well (27 December 2026). A box under it starts a new recipe from its name alone and opens it with the cursor on its first ingredient.
- **A recipe** has a name, a status (to try, tried or perfected), a rating (0 to 5 stars), a portion, a cuisine, and four lists of lines: Ingredients, Instructions (numbered by themselves), Reference (27 December 2026: websites that open with a tap, or plain words) and Tweak next time. Everything is edited in place and saved as it is typed; there is no edit mode.
- **Lists** are typed a line at a time: an empty line always waits at the end, Return moves on to the next line, Return inside a line splits it, Backspace on an empty line removes it, and a pasted list becomes one line a row with its bullets and numbers dropped.
- **Cuisine** is free text. The cuisines already used are offered under it on one line that slides sideways, the most used first, narrowed by what is typed.
- **A photo** is chosen from Unsplash in a picker that opens searching for the recipe's name and loads more photos as it is scrolled. Unsplash's rules shape it: the photo is shown straight from Unsplash and never stored, its credit (the photographer's name and "Unsplash", both links, kept small) shows under it, Unsplash is told when a photo is chosen, and the app's key stays secret in a Supabase Edge Function that does the searching. Photos from the owner's own camera are not built.

Left out on purpose: search, tags, timers and shopping lists. `LAYOUTS.md` has the sizes.

## 8. Data model (Supabase)

All tables have `user_id uuid not null default auth.uid() references auth.users` and the RLS policy `using (user_id = auth.uid()) with check (user_id = auth.uid())` for select, insert, update and delete. All timestamps are `timestamptz default now()`.

```sql
create table habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users,
  name text not null,
  icon text not null,            -- asset key, e.g. 'habit-water'
  sort int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table journal_days (
  user_id uuid not null default auth.uid() references auth.users,
  day date not null,
  mood smallint check (mood between 0 and 4),   -- 0 happy, 1 meh, 2 sad, 3 angry, 4 sick, null = not logged
  habits_done uuid[] not null default '{}',     -- habit ids done that day
  strokes jsonb not null default '[]',          -- [[ [x,y,p], ... ], ...] normalised 0..1
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table user_settings (
  user_id uuid primary key default auth.uid() references auth.users,
  paper_style text not null default 'lined' check (paper_style in ('lined','grid','dotted','blank'))
);

create type horizon as enum ('week','month','quarter','year','long');

create table goal_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users,
  title text not null,           -- a long-term goal, e.g. 'Run a half marathon'
  short_label text not null,     -- its old To Do tab text; still filled in
  sort int not null default 0,
  kind text not null default 'list' check (kind in ('list', 'steps')),  -- checklist or path of steps
  created_at timestamptz not null default now()                         -- "started"
);
-- A goal's items are the note with horizon 'long' and period_key 'l-<goal id>';
-- note_items.done_at (timestamptz) records when an item was ticked off.

create table notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users,
  horizon horizon not null,
  period_key text not null,      -- 'w-2026-10-19' (Monday), 'm-2026-10', 'q-2026-4', 'y-2026', 'l-<topic id>'
  title text,                    -- null = use the period name
  completed_expanded boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (user_id, horizon, period_key)
);

create table note_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users,
  note_id uuid not null references notes on delete cascade,
  text text not null,
  done boolean not null default false,
  sort double precision not null,  -- fractional ordering so a move updates one row
  updated_at timestamptz not null default now()
);
```

Recipes (24 December 2026) are one more table, `recipes`, with the same `user_id` column and policies: name, status ('try', 'tried', 'perfect'), rating (0 to 5), portion, cuisine, three jsonb arrays of lines (ingredients, steps, tweaks) and `photo` (null, or the Unsplash photo's id, base address, photographer, profile link and colour). See `supabase/migrations/20261224120000_recipes.sql`. A fourth array, `refs` (the Reference section), was added on 27 December 2026 (`20261227120000_recipe_refs.sql`).

Seed the five default habits for a new user on first sign-in (goals start empty). Overviews are computed on the client from `journal_days` for the visible range; if that gets slow, add a Postgres view or RPC later.

## 9. Saving and offline

Milestone 1: save to Supabase one to two seconds after the last change (debounced per day or per note), silently: no "Saved" notice anywhere in the app (decided 16 November 2026; only a quiet warning when a save fails). Later: make it local-first with Dexie (IndexedDB) as the store the UI reads and writes, with a background push to Supabase when online; resolve conflicts per row by latest `updated_at`, which is enough for a single user. Call `navigator.storage.persist()` on first launch. Settings ⋯ should eventually offer an export of all data as JSON.

## 10. Build order

| Milestone | Scope | Done when |
|---|---|---|
| M0 Scaffold | Vite + React + TS + Tailwind 4 + React Router 7 + vite-plugin-pwa; Supabase client and `src/lib/api.ts`; Google sign-in; migrations for section 8; Vercel deploy | Installable to the iPad home screen and can sign in |
| M1 Library and journal pages | Library with both covers; journal with page-flip over the virtual days, opening on today; header band with mood and habits saving | Moods and habits persist across reloads, spreads pair as in section 5.1 |
| M2 Pencil ink | Canvas per page, Pencil-only drawing with pressure, toolbar, strokes saved and redrawn at any size | Writing never turns a page; a finger never draws |
| M3 Book animations | Opening and closing sequences of 5.6 and 5.7, skip on tap, reduced motion | Matches the prototype's timing on the iPad |
| M4 Planner | Notes for all five horizons, lists per 7.2, peel per 7.3, left tabs, pickers | Items persist, peel feels right with a finger |
| M5 Overviews | Week, Month, Quarter, Year per section 6, links to and from the journal | Numbers match the daily entries |
| M6 Polish | Local-first cache, editable habits list, export, dark mode for chrome | App is usable offline for a day |

## 11. Known pitfalls from the prototype

The page-flip library sets its own display, width and height on every `.page`, so lay each page's contents out in an inner `.page-inner` wrapper (`position: absolute; inset: 0; display: flex; flex-direction: column`) and size every page copy in the opening scene to its full sheet; otherwise the left page's header jumps at the end of the opening and ruled lines stop short. The library also starts a drag on any touch that does not begin on a button, which is why images inside buttons need `pointer-events: none`. The library must be initialised while its container is laid out (it can be visually hidden, but not `display: none`), otherwise its size calculations come out as zero. Keep the closed-book scene and the live book aligned by reading `pageFlip.getBoundsRect()` and the container's position. `100vh` misbehaves on iPad Safari; size full-screen layouts with `height: 100%` on `html` and `body` and pad for `env(safe-area-inset-*)`. Use a `viewport-fit=cover` viewport and disable text selection and the long-press callout on the book (`-webkit-user-select: none; -webkit-touch-callout: none`) but not inside text inputs.

## 12. Assets

| File | Source | Licence |
|---|---|---|
| `public/assets/emoji/mood-*.svg`, `habit-water.svg` | Google Noto Emoji, 2D SVGs from github.com/googlefonts/noto-emoji | Apache 2.0 |
| `public/assets/emoji/habit-exercise.svg` (man running, U+1F3C3 U+200D U+2642), `habit-cooking.svg` (cooking, U+1F373), `habit-sleep.svg` (bed, U+1F6CF), `habit-read.svg` (open book, U+1F4D6), `habit-chores.svg` (broom, U+1F9F9), `habit-travel.svg` (airplane, U+2708) | Microsoft Fluent Emoji, Flat SVGs from github.com/microsoft/fluentui-emoji (the Windows 11 emoji design) | MIT |
| `public/assets/covers/ze-yen-signature.png` | Owner's own signature logo, recoloured to `#F3D836` on transparency | Owner's |
| `public/assets/covers/weekly-todo-note.jpg` | Owner-supplied signpost photo with "Weekly" and "To Do" painted on in Permanent Marker | Supplied by the owner |

## 13. Change log

27 Dec 2026: on the iPhone the Library's notebooks are bigger, still two in a row, and sized from the screen.

27 Dec 2026: on a desktop the Library and every notebook stay in the middle of the window, 1160 wide at most, and every one starts on the same line. The overview is only as tall as what is on it (`LAYOUTS.md`, "A desktop window"). As the To Do opens, at every size, the signpost note peels away whole instead of being cut off at its edges. Dragging a page back keeps its corner under the finger. A long list of goals scrolls instead of squashing its cards. On every screen the bar with the To Do's tabs is shorter, and on a desktop the note stops short of it, at 90% of the height.

27 Dec 2026: Recipes gets a Reference section of links, a filter by cuisine, Ingredients and Instructions 30 to 70 on a desktop, no ring on Portion and Cuisine, and more than 24 photos to choose from (section 7c; `LAYOUTS.md`, Recipes).

24 Dec 2026: on the iPhone the Library shows two notebooks in a row (`LAYOUTS.md`, Library).

24 Dec 2026: on the Library, Recipes is a cooking pot, not a book, and opens by its lid coming off to the right and its screen coming out of the pot (`LAYOUTS.md`, Library and Recipes).

24 Dec 2026: Recipes, a fifth notebook (section 7c): the shelf holds five, a `recipes` table, and photos chosen from Unsplash through the `unsplash` Edge Function.

14 Nov 2026: this folder was renamed from `docs/` to `design/`. `design/LAYOUTS.md` was added to record each screen's layout on the iPhone 17 and iPad 11; the app is used on an iPhone as well as the iPad. A UI audit (`pnpm ui-audit`, results in `ui-audit/`) now checks the screens against it; see "UI audit" in the README. A copy of the design canvas was added in `design/canvas/`.

30 Oct 2026: sign-in is with Google only, through Supabase; there is no email and password sign-in. The first Google sign-in creates the single user, after which sign-ups are turned off in Supabase.

Round 2: see `design/FIXES-02.md` (working overview arrows with real limits, centred navigator, no focus borders in lists, "+ List item" adds a row at once, upright and sideways layouts, opening-animation page jump).

27 Oct 2026, after the first iPad test: see `design/FIXES-01.md` (closed-book edge, no ribbon gap, larger book with rounded cover and visible cover boards, overview header row, journal title, Library-to-notebook transitions, taller ruled lines).

## 14. Not decided yet

Pinch-to-zoom between the journal and its overviews; the screens for editing the habit list and renaming goal topics; whether the planner's year tabs should show a fixed window around the current year or every year that has notes; and whether the journal's "October" pill should read "Overview" instead.
