# Layouts by device

How each screen is laid out on the owner's two devices, upright and sideways. `SPEC.md` says what the app is and how it behaves; this file says where things sit at each size. It starts as a record of what is built today (14 November 2026), including the parts that are not right yet.

**Keeping it true.** When a change moves, resizes or hides something on screen, update the screen's section here in the same pull request. When a finding in `ui-audit/findings.json` is fixed, replace its line under "Not right yet" with the new rule in the table above it. The design canvas is for trying ideas; once an idea is chosen it is written here, and where the canvas and this folder disagree, this folder wins.

## Devices

| Device | Upright | Sideways | Counts as |
|---|---|---|---|
| iPhone 17 | 402 × 874 | 874 × 402 | Phone, both ways up |
| iPad 11 (A16 or Air 11-inch) | 820 × 1180 | 1180 × 820 | iPad |

Sizes are in CSS points, full screen, as the app runs from the home screen. On the real devices the Dynamic Island, status bar and home bar take a little of that space.

Two switches in `src/lib/viewport.ts` choose the layout, both from the available size and never from the device name:

- **Upright or sideways** (`usePortrait`): upright when the width is less than the height.
- **Phone or iPad** (`usePhone`): phone when the width is at most 600 or the height is at most 500. Only the To Do uses this today.

Every tap target is at least 44 × 44 at every size.

## Library

Path `/`. The heading "Notebooks" is top left and the ⋯ menu top right. The two notebooks sit side by side, each with a two-line caption underneath. A cover is 260 wide or 38% of the screen width, whichever is smaller, at 3:4.

| Size | Layout |
|---|---|
| iPhone upright | Covers 153 wide, centred vertically. |
| iPhone sideways | Covers 260 wide, aligned to the bottom of the screen. |
| iPad upright | Covers 260 wide, centred vertically. |
| iPad sideways | Covers 260 wide, aligned to the bottom with 56 below. |

Not right yet:

- **F003** iPhone sideways: the covers are 411 tall with their captions on a 402-tall screen, so they are cut off and overlap the heading. Covers must also shrink to fit the height.

## Daily journal

Path `/journal`. The book is as large as fits inside a 16 margin, and every page keeps a 530:660 shape (`bookLayout` in `src/pages/journal/Journal.tsx`). Upright shows one page; sideways shows a two-page spread. Navy cover boards show 10 beyond the pages.

| Size | Pages |
|---|---|
| iPhone upright | One page, 369 × 460. |
| iPhone sideways | Two pages, 297 × 370 each. |
| iPad upright | One page, 787 × 981. |
| iPad sideways | Two pages, 573 × 714 each. |

Each page has a yellow band at the top, then the ruled writing area. The band's top row, 52 tall, holds the controls:

- **Left group:** back, then the Pencil tools (pen, highlighter, eraser, lasso), a divider, undo and redo.
- **Right group:** the month button, calendar and ⋯ menu.

Sideways, the left group is on the left page and the right group on the right page. Upright, both groups share the one page's row.

Under the top row, a day's first page shows the date (with a "Today" tag on today) and its second page shows five mood buttons and five habit buttons. These are 44 sideways and 52 upright. Both bands are meant to be the same height.

Ruled lines are 80 apart on a 530-wide page and scale with the page width, as does the ink.

Not right yet:

- **F001** iPhone upright: both control groups need about 560 in a row that is about 340 wide. Undo and redo overlap the month button, and the calendar and menu run off the page.
- **F004** iPhone upright: the page fills about half the screen's height.
- **F005** iPhone sideways: the left group does not fit a 297-wide page, so undo is cut and redo is hidden at the spine.
- **F006** iPhone sideways: the mood and habit buttons wrap onto two rows, making the right band 166 tall against 122 on the left.

## Go to date and the ⋯ menu

Both open as a popover hanging below their button, right-aligned to it, and never taller than the screen less 24. The calendar is 280 wide with a "Today" button under the grid.

Not right yet:

- **F007** iPhone sideways: the calendar starts 82 down a 402-tall screen and is 378 tall, so its last row and Today are off the bottom.
- **F013** Every size: calendar days are 40 × 40, under the 44 minimum.

## Overview

Path `/journal/overview/week`, `month`, `quarter` or `year`. The top bar has "‹ Daily journal" and the title. Under it is a controls row: ‹ period › and the Week / Month / Quarter / Year switch. Then two pages, Mood and Habits, each with its own yellow band.

| Size | Controls row | Pages |
|---|---|---|
| iPhone upright | Period centred on its own row; the switch on the row below, full width, its four buttons sharing the width equally. | Stacked, full width. The whole screen scrolls. |
| iPhone sideways | Period centred, switch right. | Side by side. Each page scrolls. |
| iPad upright | Period left, switch right. | Stacked, full width. |
| iPad sideways | Period centred, switch right. | Side by side, up to 1160 wide in total. Each page scrolls if it needs to. |

The switch is a segmented control: four buttons 44 tall in a rounded, tinted track, with the current period on a raised pill (white in light mode, a lighter brown in dark mode). On the iPhone upright it cannot sit beside the period, which is why it takes its own row.

Not right yet:

- **F008** iPhone: the Week habits grid is wider than the page, cutting off Sunday and the totals.
- **F010** iPhone sideways: each page is only 207 tall under its band. The pages should stack, as they do upright.
- **F011** iPhone: long habit names in the Quarter view are clipped with no ellipsis.
- **F013** Every size: Week habit dots are 32 tall, and on the iPhone the day columns are 41 wide.

## To Do

Path `/todo/week`, `month`, `quarter`, `year` or `long`. The top bar has "‹ Notebooks", the title and the saved indicator. One sticky note fills the space below it, and a bar of the five horizons sits at the bottom of the screen.

The note, top to bottom: a coloured strip; the head (title with ▾, ‹ and ›, then a row with the dates, the "This week" tag and "3 of 9 done"); the list, which scrolls; and the add box, pinned to the bottom of the note.

| Size | Layout |
|---|---|
| iPhone, both ways up | Phone layout: 18 either side of the note, 17 text, 44 add button, horizon tabs 58 tall and spread across the width. The title opens the period sheet. |
| iPad, both ways up | The same layout a size up: 36 either side, 18 text, 48 add button, horizon tabs 64 tall and centred. The title is editable and its ▾ opens a small picker. Sideways, the note stops at 760 wide. |

Not right yet:

- **F009** iPhone sideways: the head (92), add box (67) and horizon bar (71) leave 74 for the list, room for one item.

## Choose a period

On the iPhone, and for long-term goals everywhere, the note's title opens a sheet that slides up from the bottom: full width, at most 75% of the screen's height, with a grid of periods that scrolls. On the iPad the sheet is a centred card 560 wide, and Week, Month, Quarter and Year notes use a popover picker under the ▾ in its place.

Not right yet:

- **F012** iPhone sideways: the sheet shows three rows, so the selected month can be out of view. It should open scrolled to the selection.
