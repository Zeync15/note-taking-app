# Fixes after the first iPad test (27 Oct 2026)

The owner tested the build on an iPad in Safari. These are the changes to make, in this order. `design/SPEC.md` has been updated to match, so where this file and the old behaviour disagree, this file and the spec win.

## 1. Closed journal shows a yellow border

**What happens.** On the journal screen the closed book has a cream or yellow strip along its right and bottom edges, which reads as a border around the cover.

**What it should be.** The closed journal looks exactly like its Library cover: only the navy cover is visible. On a real hardcover the cover overhangs the pages, so the page block is hidden.

**How.** Inset the page block by about 4 px from the cover on the top, right and bottom so the cover fully hides it, and render the cover above it. Remove any outline or box-shadow in a page colour. Tapping the cover must not leave a focus ring; use `:focus-visible` only.

## 2. The open book reserves an empty strip for the ribbon

**What happens.** When the book opens there is a light empty strip down the middle between the two pages, as if space were kept for the ribbon to land in.

**What it should be.** A normal book: the left and right pages meet at the spine with only the soft gutter shadow between them. The ribbon is an overlay drawn on top of the pages along the spine line, never a gap in the layout.

**How.** Remove any width, margin or column reserved for the ribbon. Draw the ribbon as an absolutely positioned element with a z-index above both pages, centred on the spine. It is visible from the start of the opening (it was always inside the book), then lifts away and is removed (SPEC 5.6). After the opening finishes, nothing of the ribbon remains on screen.

## 3. The book is too small, and its corners

**What happens.** There is a lot of empty desk on the left and right of the open book.

**What it should be.** The book fills the screen width with only a small margin.

**How.** Size the spread as large as fits: page height = `min(available height, (available width − 2 × 16 px) / 2 × 660 / 530)`, where available height is the viewport height minus the top bar and a 16 px bottom margin; keep the 530 : 660 page ratio. In portrait, a single page uses the same rule with one page. Use real viewport sizes on iPad Safari (`100dvh` or the window size, not `100vh`).

**Corners.** Round the cover on its spine side the same as on its opening side (14 px on all four corners), both closed and on the Library shelf. When the book is open, show the navy cover boards behind the pages: a `#2A2C49` backing that extends about 10 px beyond the page block on the top, bottom and outer edges, with the same 14 px rounded outer corners, so the open journal still reads as the Ze Yen notebook. Give the pages' outer corners a small 4 px radius.

## 4. Overview header and layout

**Title.** Just "Overview". Remove the "Daily journal" subtitle (the back button already says "‹ Daily journal").

**Controls on one row.** Under the title, one row: the period navigator "‹ October 2026 ›" on the left, and the Week · Month · Quarter · Year switcher aligned right on the same line.

**Page bands.** The Mood and Habits bands show only "Mood" and "Habits". Remove the "October 2026" line under each; the navigator already says which period it is.

**Taller content.** Let the two pages fill all the height left below the controls row, with a 16 px bottom margin. Nothing may be cut off: the Mood mix section is currently clipped at the bottom. If a period still has more content than fits, the page body scrolls inside the page; the bands stay fixed.

## 5. Journal top bar

Remove "October 2026" under "Daily journal". The title is just "Daily journal". The month pill on the right stays.

## 6. Smooth transition from the Library into a notebook

**What it should be.** Opening a notebook feels like picking it up, not like a page change.

**Daily journal.** Tapping the cover makes that cover grow and move from its spot on the shelf to the closed-book position on the journal screen (about 450 ms, `cubic-bezier(.2,.8,.2,1)`). At the same time the Library title, captions and the other notebook fade out (200 ms) and the journal top bar fades in. As soon as the cover arrives, the opening sequence from SPEC 5.6 starts (strap off, ribbon, pages fall). Going back plays the closing sequence, then the closed book shrinks back to its place on the shelf while the Library fades in.

**Weekly To Do.** Tapping the pad makes the pad grow and move to the sticky-note position, the signpost top note crossfades into the current week's note (about 300 ms), and the tabs and top bar fade in. Going back reverses it.

**How.** Use the View Transitions API (`document.startViewTransition`, supported in Safari 18 and later) through React Router's view-transition support, with matching `view-transition-name`s on the cover or pad in the Library and its counterpart on the notebook screen (for example `journal-cover` and `planner-pad`). If the API is missing, do the same move with a FLIP transform animation. With reduced motion, use a 150 ms crossfade instead.

## 7. Taller ruled lines in the journal

**What happens.** The ruled lines are too close together for Pencil handwriting; normal writing spans more than one line.

**What it should be.** Each line strip is taller: a 48 px line pitch on a 660 px tall page (it was 36 px), scaled in proportion to the actual page height, so a full page has about 11 lines. Grid and dotted paper use a matching 32 px spacing, scaled the same way. Any sample or typed text on the page uses the same pitch so it sits on the lines. Keep the first rule a full line below the honey band. Strokes are stored in normalised coordinates, so existing writing keeps its place on the page.

## Checklist

1. Closed journal: no yellow edge, no focus ring after tapping.
2. Open journal: pages meet at the spine, ribbon on top while opening, then gone.
3. Open journal fills the width; cover rounded on all corners; navy boards visible around the open pages.
4. Overview: title only "Overview"; navigator left and switcher right on one row; bands say just "Mood" and "Habits"; nothing clipped.
5. Journal title is just "Daily journal".
6. Library to journal and to planner, and back, animate smoothly on the iPad.
7. Journal lines are noticeably taller (48 px pitch at a 660 px page), and handwriting fits on one line.
