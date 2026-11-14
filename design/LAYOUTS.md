# Layouts by device

How each screen is laid out on the owner's two devices: the iPhone held upright, and the iPad upright and sideways. `SPEC.md` says what the app is and how it behaves; this file says where things sit at each size. It starts as a record of what is built today (14 November 2026), including the parts that are not right yet.

**Keeping it true.** When a change moves, resizes or hides something on screen, update the screen's section here in the same pull request. When a finding in `ui-audit/findings.json` is fixed, replace its line under "Not right yet" with the new rule in the table above it. The design canvas is for trying ideas; once an idea is chosen it is written here, and where the canvas and this folder disagree, this folder wins.

## Devices

| Device | Upright | Sideways | Counts as |
|---|---|---|---|
| iPhone 17 | 402 × 874 | Not designed for | Phone |
| iPad 11 (A16 or Air 11-inch) | 820 × 1180 | 1180 × 820 | iPad |

Sizes are in CSS points, full screen, as the app runs from the home screen. On the real devices the Dynamic Island, status bar and home bar take a little of that space.

**The iPhone held sideways is not a layout this app is meant for.** A book spread and a sticky note need more height than a sideways phone has. Nothing is designed for it and the audit does not capture it (dropped on 15 November 2026). The app still turns if the phone does; it is simply not something to fix.

Two switches in `src/lib/viewport.ts` choose the layout, both from the available size and never from the device name:

- **Upright or sideways** (`usePortrait`): upright when the width is less than the height.
- **Phone or iPad** (`usePhone`): phone when the width is at most 600 or the height is at most 500. Only the To Do uses this today.

Every tap target is at least 44 × 44 at every size.

## Library

Path `/`. The heading "Notebooks" is top left and the ⋯ menu top right. The two notebooks sit side by side, each with a two-line caption underneath. A cover is 260 wide or 38% of the screen width, whichever is smaller, at 3:4.

| Size | Layout |
|---|---|
| iPhone upright | Covers 153 wide, centred vertically. |
| iPad upright | Covers 260 wide, centred vertically. |
| iPad sideways | Covers 260 wide, aligned to the bottom with 56 below. |

## Daily journal

Path `/journal`. The book is as large as fits inside a 16 margin, and every page keeps a 530:660 shape (`bookLayout` in `src/pages/journal/Journal.tsx`). Upright shows one page; sideways shows a two-page spread. Navy cover boards show 10 beyond the pages.

| Size | Pages |
|---|---|
| iPhone upright | One page, 369 × 460. |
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

## Go to date and the ⋯ menu

Both open as a popover hanging below their button, right-aligned to it, and never taller than the screen less 24. The calendar is 308 wide: seven days across, each 44 × 44, with a "Today" button under the grid.

## Overview

Path `/journal/overview/week`, `month`, `quarter` or `year`. The top bar has "‹ Daily journal" and the title. Under it is a controls row: ‹ period › and the Week / Month / Quarter / Year switch. Then two pages, Mood and Habits, each with its own yellow band.

| Size | Controls row | Pages |
|---|---|---|
| iPhone upright | Period centred on its own row; the switch on the row below, full width, its four buttons sharing the width equally. | Stacked, full width. The whole screen scrolls. |
| iPad upright | Period left, switch right. | Stacked, full width. |
| iPad sideways | Period centred, switch right. | Side by side, up to 1160 wide in total. Each page scrolls if it needs to. |

The switch is a segmented control: four buttons 44 tall in a rounded, tinted track, with the current period on a raised pill (white in light mode, a lighter brown in dark mode). On the iPhone upright it cannot sit beside the period, which is why it takes its own row.

The Week view's Habits page is a grid of day dots, one row per habit, and every dot is a button 44 tall that opens its day:

| Size | Habits grid |
|---|---|
| iPad, both ways up | One line per habit: name, seven dots, total. |
| iPhone upright | Two lines per habit, because the page is only 320 wide: name and total on the first, the seven dots on the second. The seven columns have no gap between them, so each is about 45 wide. |

On the iPhone the Mood page's seven day columns also sit with no gap, for the same reason. A habit name too long for its column, in any view, ends in an ellipsis.

## To Do

Path `/todo/week`, `month`, `quarter`, `year` or `long`. The top bar has "‹ Notebooks", the title and the saved indicator. One sticky note fills the space below it, and a bar of the five horizons sits at the bottom of the screen.

The note, top to bottom: a coloured strip; the head (title with ▾, ‹ and ›, then a row with the dates, the "This week" tag and "3 of 9 done"); the list, which scrolls; and the add box, pinned to the bottom of the note.

| Size | Layout |
|---|---|
| iPhone | Phone layout: 18 either side of the note, 17 text, 44 add button, horizon tabs 58 tall and spread across the width. The title opens the period sheet. |
| iPad, both ways up | The same layout a size up: 36 either side, 18 text, 48 add button, horizon tabs 64 tall and centred. The title is editable and its ▾ opens a small picker. Sideways, the note stops at 760 wide. |

## Choose a period

On the iPhone, and for long-term goals everywhere, the note's title opens a sheet that slides up from the bottom: full width, at most 75% of the screen's height, with a grid of periods that scrolls. On the iPad the sheet is a centred card 560 wide, and Week, Month, Quarter and Year notes use a popover picker under the ▾ in its place.
