# Layouts by device

How each screen is laid out on the owner's two devices: the iPhone held upright, and the iPad upright and sideways. `SPEC.md` says what the app is and how it behaves; this file says where things sit at each size. It starts as a record of what is built today (14 November 2026), including the parts that are not right yet.

**Keeping it true.** When a change moves, resizes or hides something on screen, update the screen's section here in the same pull request. When a finding in `ui-audit/findings.json` is fixed, replace its line under "Not right yet" with the new rule in the table above it. The design canvas is the design: every screen has a board there at each of these sizes, and this file writes down the measurements those boards show. A change to a screen is drawn on the canvas first and recorded here in the same pull request. Where the canvas and this file disagree, the canvas wins and this file is corrected.

## Devices

| Device | Upright | Sideways | Counts as |
|---|---|---|---|
| iPhone 17 | 402 × 874 | Not designed for | Phone |
| iPad 11 (A16 or Air 11-inch) | 820 × 1180 | 1180 × 820 | iPad |

Sizes are in CSS points, full screen, as the app runs from the home screen. On the real devices the Dynamic Island, status bar and home bar take a little of that space.

**The iPhone held sideways is not a layout this app is meant for.** A book spread and a sticky note need more height than a sideways phone has. Nothing is designed for it and the audit does not capture it (dropped on 15 November 2026). The app still turns if the phone does; it is simply not something to fix.

Two switches in `src/lib/viewport.ts` choose the layout, both from the available size and never from the device name:

- **Upright or sideways** (`usePortrait`): upright when the width is less than the height.
- **Phone or iPad** (`usePhone`): phone when the width is at most 600 or the height is at most 500. The To Do switches to its phone layout, and the journal drops its Pencil tools and lets the page fill the height.

**A desktop window** (decided 27 December 2026; canvas Proposed changes, rows 13 to 19) is one that is sideways and wider than the iPad's 1180 (`isDesktop`, and the media query at the end of `src/index.css`). It uses the iPad sideways layout, but the shelf and every notebook stay in the middle of the window, **1160 wide at most**. They also share one frame, 800 tall at most and centred up and down, and **every one starts on its top line**: 14 from the top of the window, or half of what the window has over 800 if that is more (70 in a window 940 tall; `--over` in `src/index.css`). The journal, long term goals and the recipes list fill that frame; the overview is as tall as what is on it; the To Do's note takes nine tenths of the height between that line and 22 above its tabs; one recipe scrolls down to the bottom of the window. The To Do's note stops at 760 wide, as on the iPad. Each screen's own numbers are in its "Desktop" row below.

Every tap target is at least 44 × 44 at every size.

**No back buttons, and no system back** (decided 24 November 2026; the canvas note "No back swipe"). The app never stacks screens: every move replaces the screen on show (`useGo` in `src/lib/nav.ts`), so the history never grows past one entry and the left-edge back swipe on the iPad and iPhone does nothing, like Instagram once you reach its camera. (The blur at the top of the home-screen app on iOS 26 is a different thing, the system's Liquid Glass scroll edge effect: a 6 px bar in the desk colour, fixed along the top edge and shown only in the home-screen app, stops it on every screen. It sits above everything at the top but lets taps through, and every screen's top row starts below it; on the iPhone only the invisible tap areas of the overview's and the goals' top buttons reach under it. Added 3 December 2026, as in the financial app.) Every screen has its own way out instead, a plain X at the top right (44, no background): the journal and the To Do close to the Library; the overview closes to where it was opened from (the Library, or that day in the journal); the goals list closes to the Library; one goal on the iPhone and iPad upright goes back to the list; on the iPad sideways the X on the goal closes to the Library; the recipes list closes to the Library, and one recipe goes back to the list at every size. On a desktop the browser's back leaves the app. Signing in with Google leaves the app and comes back, which can leave one page behind until the app is next opened.

**No desktop scrollbars.** A scroll area shows a thin iOS-style indicator instead: 3 wide and rounded, 3 in from its right edge, as long as the visible share of the content (at least 36), shown while scrolling and fading 0.9 s after (`src/lib/scroll.ts`). It is dark on paper and notes, and follows the light or dark chrome on the desk and in sheets.

## Library

Path `/`. The heading "Notebooks" is top left and the ⋯ menu top right. The five notebooks sit on a shelf, each with only its name underneath: bold, lowercase, centred. Covers are 3:4; the To Do pad, the Overview pie and the Recipes pot are squares centred up and down in that space, so their middles line up with the journal cover's.

| Size | Layout |
|---|---|
| iPhone upright | Two in a row: two, two, then the fifth centred under them (decided 24 December 2026; canvas Proposed changes, row 9; it was three, then two, 108 wide, for a day). Covers 136 wide (27 December 2026; row 12; they were 112), 42 apart across and 20 between the rows, centred vertically with nothing kept below. The two columns start and end 44 from the edges, in line with the heading. The covers are as wide as fits between those edges, or as tall as lets all three rows fit with 12 clear above and below, whichever is smaller: 155 wide on a Pro Max, 104 on an iPhone SE. The name is 14 (17 on the iPad), 10 under its cover, on one line; the covers' corners are 10 round (14 on the iPad) and the journal's ribbon is two thirds its iPad size. |
| iPad upright | Three, then two centred under them. Covers 200 wide, 56 apart across and between the rows, centred vertically with 80 kept below. |
| iPad sideways | One row of five, covers 188 wide, 44 apart, centred vertically with 80 kept below. |
| Desktop | One row of five, 1160 wide, or 64 narrower than the window if that is less: the covers stay 188 and the gaps take the rest (55 at 1160). The heading and the ⋯ line up with the two ends of the shelf, and start on the top line (28 at least). The shelf stays centred where it would be with the heading at 28. |

The five notebooks, in order: daily journal, weekly to do, overview, long term goals and recipes (the fifth since 24 December 2026; with four the shelf was one row sideways, 236 wide, and two by two upright, 260 wide on the iPad and 160 on the iPhone). Recipes is not a book (decided 24 December 2026; canvas Proposed changes, row 10; it was a tomato-red cookbook for a day): it is a cooking pot in tomato red (`#B8402E`) standing on the shelf by itself, with a lid and its knob, a handle each side, three wisps of steam in the journal's gold (`#C9A85A`) and a green sprig of two leaves on its front. It has no cover behind it and casts its own soft shadow, which follows its outline. A narrower window shrinks the covers; except on the iPhone, they never grow past these widths.

**The demo build only** (decided 4 December 2026; canvas Proposed changes, row 4). A label sits centred in the 80 kept clear under the shelf (on the iPhone too, there, so its covers are 116 wide), its bottom 20 above the home bar: a pill in the menu colour (radius 22, padding 8 16 8 8) holding a bordered DEMO tag (12, bold) and "Sample notebooks. What you add stays in this browser." (14, muted). At most 520 wide, and 48 narrower than the screen, so on the iPhone it wraps to two lines. It takes no taps. The real app never shows it.

**Starting the app** (decided 3 December 2026; canvas boards "Starting the app"). On every cold start, while the session is found and the notebooks load: for the first 300 ms only the desk shows, and if they are loaded by then the Library comes straight in. Otherwise the journal's cover fades in (200 ms) at the middle of the desk, 112 wide on the iPhone, 156 on the iPad upright and 148 sideways, and breathes, 100% to 103% and a touch brighter and back every 1.6 s, until they are loaded; then it fades out over the Library (250 ms). It replaced the "Opening…" text. Nothing inside a notebook shows a loading animation. With Reduce Motion on the cover stays still.

## Daily journal

Path `/journal`. Designed on the canvas on 16 November 2026 (boards `Journal*`) and built the same day.

**One page per day, at every size.** A day is one sheet across the whole width of the book, never a left and a right half. The book is as large as fits inside the safe areas and a margin (16 upright; sideways the book stands clear of the edges, 56 left and right and 24 above and below), and navy cover boards show 10 beyond the page on all four sides, the left edge included.

| Size | Page (left, top) | Ruled line pitch | Handwriting |
|---|---|---|---|
| iPhone upright | 370 × 746 (16, 78) | 27.92 | fitted to the width: about a third of iPad sideways size |
| iPad upright | 788 × 1104 (16, 40) | 59.47 | fitted to the width: about 70% of iPad sideways size |
| iPad sideways | 1068 × 728 (56, 48) | 80.60 | full size |
| Desktop | at most 1140 × 780, which is 1160 × 800 with its cover boards, in the middle of the window | 86.04 | 7% larger than iPad sideways |

Sizes are on the real devices, after the safe areas (62 top and 34 bottom on the iPhone, 24 and 20 on the iPad).

**Ink is a drawing and never re-wraps.** It is measured against the page width, and a day's ink spans the full width (the same span as the old two pages side by side, so writing made before this change keeps its place). Ruled lines are 80 apart for every 1060 of page width. On a narrower page the same lines show smaller, with the same line breaks. On the iPhone a pinch zooms in (the canvas shows 250%) and pans across the line; a pinch in returns to fit (double-tap no longer zooms since 8 December 2026: on typed words it selects a word). Decided on 16 November 2026: the phone fits the width (option A) rather than scrolling sideways at a readable size, so a sideways swipe always turns the page at fit, and only pans the line when zoomed in.

**The yellow band runs across the whole page.**

- **Top row, left:** the Pencil tools (pen, highlighter, eraser, lasso), a divider, undo and redo. There is no back button.
- **Top row, right:** overview (its bar-chart icon only, no month name), calendar, ⋯ menu and the close X, in that order at every size. All four are plain 44 × 44 icon buttons with no background.
- **Second row:** the date (with a Today tag on today). Sideways, the five moods, a divider and the five habits sit at its right, 44 each.
- **Upright:** the moods and habits drop to their own row, 52 each, on the iPad; on the iPhone the moods take one row and the habits another, 52 each.

Band heights: 122 sideways, 178 on the iPad upright, 230 on the iPhone.

**The iPhone types; the iPad writes** (decided and built 8 December 2026; canvas, Proposed changes, row 5). An iPhone has no Apple Pencil, so the phone has no Pencil tools and no undo or redo: its top row has overview, calendar, ⋯ and X on the right and nothing on the left. Turning pages, the calendar, the menu and the mood and habit buttons work as on the iPad. On the iPhone each tracker row spans the page: the five moods, and under them the five habits, spread evenly, the first icon in line with the date (40 in from the page) and the last in line with the X.

**Typing on the iPhone.** A tap on the paper brings up the keyboard with the caret where the finger landed (after the last word if it landed below them). An empty day stays blank. The words are in Cedarville Cursive, so they look handwritten (canvas, Proposed changes, row 6; only the typed words use it, everything else keeps its print), in the ink colour, 18 on the iPhone's 27.92 line, 3 below the line's top (so they sit just above the rule), 20 in from each side; they start on the first line, or one ruled line clear under the lowest Pencil ink of a day written on the iPad. They are saved as they are typed, with no Saved notice. While typing:

- The page stays where it is (16, 78) and ends 16 above the keyboard (370 × 444 with the iPhone 17's 336 keyboard), so the line being typed never hides; the desk shows around it as usual.
- The band is one row, 68 tall: the date at 18 (in line with the words, 20 in) with its Today tag, and Done at the right (44 tall, a soft brown tint). The moods, habits and the four buttons come back with Done, or when anything else takes the focus.
- The page doesn't turn while the keyboard is up.
- A day's Pencil ink shows above the words, as it is.

**Typed words on the iPad** show on the same ruled lines in the same Cedarville Cursive, measured against the page width like ink (18 for every 370 of page width, so about 52 sideways), so their lines break where they did on the phone. The iPad doesn't type.

**Turning.** A finger swipe turns the whole page over, sideways as well as upright; there is no half-page leaf.

**The book is the same size closed, opening and open.** Its boards are the open page's boards (10 beyond the page on every side), so nothing grows or shrinks. Sideways it is half the open page's width plus its outer board (544 × 748 on the iPad), centred: as it opens the cover swings to the left while the book slides right until its spine is the page's centre line, so its two open halves become the one full page. Upright it is the page plus its boards (808 × 1124 on the iPad, 390 × 766 on the iPhone), and the cover swings away off the left edge. Opened from the Library it opens as soon as it lands, onto the real page: the paper inside is the journal's own days, never blank. The canvas section "Opening the journal" shows the frames (closed, strap off, cover turning, pages riffling), with the timings from `SPEC.md`.

**Closing.** The X, last in the band's top row at every size, plays the closing sequence, then shows the Library. It is the same plain X as the To Do's: in the band's ink with no background, 22 on the iPad and 20 on the iPhone, in a 44 × 44 target. Nothing sits on the desk or in the page's corners.

**Dark mode** (the canvas default): the desk and the popovers go dark; the paper, the band, its controls and the cover keep their colours.

## Go to date and the ⋯ menu

Both open as a popover hanging below their button, right-aligned to it, and never taller than the screen less 24. A popover never runs off the left edge: if right-aligning would push it past, it sits 8 in from the left instead (the calendar on the iPhone). The calendar is 308 wide: seven days across, each 44 × 44, with a "Today" button under the grid. While a popover is open its button keeps a soft tint, as it has under a pointer.

## Overview

Path `/overview/week`, `month`, `quarter` or `year`. Overview is its own notebook on the Library, and the journal's overview button (top row) opens it too. There is no title bar and no back button: the top of the screen is the controls row, 60 tall: ‹ period ›, the Week / Month / Quarter / Year switch and a plain X at the top right, which goes back to where Overview was opened from (the Library, or that day in the journal). Then the book of periods (25 November 2026): Mood and Habits, each with its own yellow band.

| Size | Controls row | Pages |
|---|---|---|
| iPhone upright | Period centred on its own row, the X at that row's right end; the switch on the row below, full width, its four buttons sharing the width equally. The column right of the period is never narrower than the X, so a long week title ("28 Sep – 4 Oct 2026") sits a little left of centre rather than run into it. | One page a period, 16 clear at the sides and below and 12 under the controls: Mood above Habits on the one page, which scrolls as a whole. |
| iPad upright | Period left; the switch right, then the X, 12 apart. | One page a period, as on the iPhone. |
| iPad sideways | Period centred; the switch right, then the X, 12 apart. | A spread: Mood on the left page, Habits on the right, up to 1160 wide in total. Each page scrolls if it needs to. |
| Desktop | As on the iPad sideways, but the row sits over the book, its X at the book's right end. | The same spread, 1160 wide, and only as tall as the range's fullest page: week 548, month 728 (six weeks, its days 62 tall in place of square), quarter 404, year 586, with five habits. More habits make it taller, up to the window; past that a page scrolls. The row starts on the top line and the book 68 below it, in every range. |

The switch is a segmented control: four buttons 44 tall in a rounded, tinted track, with the current period on a raised pill (white in light mode, a lighter brown in dark mode). On the iPhone upright it cannot sit beside the period, which is why it takes its own row.

**Turning between periods** (decided 25 November 2026, in place of the slide decided on 24 November; canvas boards "Overview, turning to another month"). The periods are the pages of a book that turns with page-flip exactly as the journal's does: the same curl, shadow (45% at most) and 400 ms turn. On the iPad sideways each period is a spread, and a turn lifts the right-hand page over the spine onto the next period, or the left-hand one back onto the one before, as a real book. On the iPhone and the iPad upright each period is one page, turned as the journal's day is: forward the page curls up from its right-hand corner; back is that curl mirrored, from the left-hand corner; let go past the middle of the page and it turns, before it and it falls back. A flick turns the page if it travels 100 sideways within 250 ms; a slower drag follows the finger. ‹ › turn it the same way. The book never moves: only the turning page does, the pages under it are already drawn, and the controls row stays put while the title changes once the page lands. Before the first period (the one holding 1 October 2026) and after the current one there is no page to turn to. A finger that moves up or down first scrolls the page and never curls it; the Apple Pencil never turns a page; a turn never opens a day, a tap on a day does, anywhere on the page (page-flip's turn at a tap on a corner is off).

**Opening and closing** (decided 24 November 2026; in the journal's rhythm from 27 November 2026; no pages turning past and nothing behind shrinking from 3 December 2026; canvas boards "Opening and closing the overview"), 1640 ms. Tapping the pie on the Library lifts it off the shelf and flies it to the middle of the screen, growing to 120% (0–450 ms, MOVE_EASE, cubic-bezier(0.2, 0.8, 0.2, 1)), while the Library darkens (35% black) where it is, at its own size. As it lands the overview opens out of it in one 1130 ms move (510–1640 ms, as long as the opening was when pages turned past) on the journal's page-turn curve, cubic-bezier(0.35, 0.1, 0.2, 1): it shows through a circle that grows past the farthest corner of the screen, its pages rising from 90% to full size, while the pie swells to 130% and dissolves (510–810 ms). It ends on the real page at 1640 ms: no pages turn past, with no pause and no fade. Opened from the journal's overview button there is no flight: the circle grows out of that button at once, over a still copy of the journal's screen, which darkens with it where it is, so it takes 1130 ms. The X plays the opening exactly backwards: the overview shrinks into a circle that lands on the pie (or the journal's button), and the pie flies back to its spot, then the Library (or that day in the journal) shows. With Reduce Motion on, the overview fades in, and closing to the Library fades the Library in.

The Week view's Habits page is a grid of day dots, one row per habit, and every dot is a button 44 tall that opens its day:

| Size | Habits grid |
|---|---|
| iPad, both ways up | One line per habit: name, seven dots, total. |
| iPhone upright | Two lines per habit, because the page is only 320 wide: name and total on the first, the seven dots on the second. The seven columns have no gap between them, so each is about 45 wide. |

On the iPhone the Mood page's seven day columns also sit with no gap, for the same reason. A habit name too long for its column, in any view, ends in an ellipsis.

## To Do

Path `/todo/week`, `month`, `quarter` or `year` (Long term goals are their own notebook). There is no top bar: no title and no "Saved" notice. A plain X on the note goes back to the Library at every size, playing the opening backwards (the canvas boards "Closing the To Do" show it). The opening is in the journal's rhythm (27 November 2026), 1640 ms: the pad grows from its shelf square into the note (0–450 ms, opening out from a square in the first 220 ms); as it lands the signpost note peels off in one 850 ms move (510–1360 ms, cubic-bezier(0.35, 0.1, 0.2, 1)), fading as it goes; the horizon bar's background fades in (510–810 ms) and its four tabs drop 10 px into place one by one, Week, Month, Quarter, Year, starting at 600, 670, 730 and 790 ms, 850 ms each. The closing is exactly that backwards, 1640 ms. One sticky note fills the screen from just under the status bar, and a bar of the four horizons sits at the bottom of the screen.

The note, top to bottom: a coloured strip; the head (title with ▾, then the X at the top right (no ‹ › at any size: a swipe peels to the next or previous period), then a row with the dates, the "This week" tag and "3 of 9 done"); the list, which scrolls; and the add box, pinned to the bottom of the note.

| Size | Layout |
|---|---|
| iPhone | Phone layout: 18 either side of the note, 17 text, 44 add button, horizon tabs 48 tall and spread across the width. The title opens the period sheet; a swipe peels to the next or previous period (no ‹ ›). The X at the top right is plain, in the note's ink, with no background (44 target). |
| iPad, both ways up | The same layout a size up: 36 either side, 18 text, 48 add button, horizon tabs 54 tall and centred. The title is plain text (it can't be renamed) and its ▾ opens a small picker. At the top right, only the X (plain, in the note's ink, 22, in a 44 target). Sideways, the note stops at 760 wide. |
| Desktop | As on the iPad sideways, but the note starts on the top line. |

However short its list, the note goes down to 16 above the horizon tabs on the iPhone and 22 on the iPad. On a desktop it takes 90% of that height and the rest is left empty under it: 100 above the tabs in a window 940 tall.

The bar the horizon tabs sit in keeps 4 below them, as above, or 14 on the iPhone and the iPad, just clear of the home bar's line (its bottom 13), not its whole area. It is 67 tall on the iPhone, 73 on the iPad, and 63 in a desktop window.

At every size the note sits straight with a close shadow, and the two sheets under it line up with its top edge and fan out only at the bottom, so nothing pokes out above it.

Done items sit under a "N completed" label and always show: they never fold away. Their text is the same size as the open items (17 on the iPhone, 18 on the iPad), struck through and greyed.

## Choose a period

On the iPhone the note's title opens a sheet that slides up from the bottom: full width, at most 75% of the screen's height, with a grid of periods that scrolls. On the iPad the sheet is a centred card 560 wide, and Week, Month, Quarter and Year notes use a popover picker under the ▾ in its place.

## Long term goals

Path `/goals` for the list, `/goals/<goal id>` for one goal. There is no title bar and no back button.

**Opening and closing** (decided 24 November 2026; redesigned 3 December 2026 with no book, because the cover was stretched out of shape and shook on the iPhone; canvas boards "Opening and closing long term goals"), 1640 ms at every size. 0–450 ms the cover lifts off the shelf and flies to the middle of the screen, growing to 120% and keeping its 3:4 shape (MOVE_EASE), while the Library darkens (35% black) where it is, at its own size. As it lands, the cover's own rectangle grows into the whole screen (510–1640 ms, on the journal's page-turn curve, cubic-bezier(0.35, 0.1, 0.2, 1)), its corners going from the cover's to square. Everything in it grows with it: the goals screen is there, solid, from the moment it lands, and the cover's picture over it fades out (510–910 ms), both scaled evenly to fill the rectangle, while the cover's shadow fades round it (510–1110 ms). The cover is only ever moved and scaled as one piece, never resized. The X that closes the notebook (on the list, and on the goal on the iPad sideways) plays this exactly backwards and ends with the cover back on the shelf. The X that goes back from one goal to the list does not. With Reduce Motion on, the screen fades in, and closing fades the Library in. On the iPhone and iPad upright the list has a plain X at its top right, above the cards, closing to the Library, and one goal has an X after the ⋯ on its band, going back to the list. On the iPad sideways, where both show, the X on the goal closes to the Library (with no goal yet, the list shows the X instead).

| Size | Layout |
|---|---|
| iPhone upright | The list or one goal, 18 either side, 10 below the status bar. Cards full width; title 24; items 17. |
| iPad upright | The list or one goal, 36 either side. Cards two across; title 30; items 18; sub line 15; add box 18. |
| iPad sideways | Both: the list 360 wide on the left (picking a goal marks its card with an orange ring and swaps the right page in place), the chosen goal on the right; 28 either side, 24 between. Title 28; items 18; sub line 15; add box 18. |
| Desktop | As on the iPad sideways, in a box 1160 × 800 at most in the middle of the window: the list 360, the goal 776. |

Done items are the same size as open ones at every size.

**The list.** Cards on the desk, cream paper, 14 rounded, at least 116 tall: the title (two lines at most), the progress line, then the trail for a path of steps or the next open items for a checklist. Under the cards, the "New goal" box with a red + button (44).

**One goal.** A cream page, 8 rounded. Its band is the golden-hour sky colour: the title (editable) and ⋯ on the top row, the progress and the start month under it, and for a path of steps the trail (14 stops, a 24 × 28 flag). The items scroll under the band; each row is a drag handle, a round 22 checkbox in a 44 target, the text, and a × (44). The "Add an item" or "Add a step" box is pinned to the bottom of the page with an olive + button (44).

## Recipes

Path `/recipes` for the list, `/recipes/<recipe id>` for one recipe. Decided and built 24 December 2026 (canvas, Proposed changes, rows 7 to 7d), in place of the owner's Notion Recipe Book. There is no title bar and no back button. Every size shows the list or one recipe, never both. Nothing sits on paper: cards and the recipe are on the desk and take the light or dark chrome.

**Opening and closing** (decided and built 24 December 2026; canvas boards "Opening and closing recipes"; `usePotMove` in `src/lib/shelfMove.tsx`). 1640 ms at every size, like the Overview and Long term goals. 0–450 ms: the pot lifts off the shelf and flies to the middle of the screen, growing to 150%, while the Library darkens where it is. 510–900 ms: its lid lifts and swings off to the right, tilting 22°, and stays there; the steam fades (510–700 ms) and the pot's dark mouth shows. 760–1640 ms: the recipes screen comes out of the open pot, starting as the pot's mouth and growing to the whole screen on the page-turn curve, its top and sides first and its bottom edge from 900 ms, so the pot stays in view under it for a moment; the screen fades in over the first 180 ms. The pot and its lid are only ever moved, turned and scaled as whole pieces. The X on the list plays it backwards; the X on a recipe goes back to the list with no animation. With Reduce Motion on it is a short fade.

**The list.** A top row 44 tall: the tabs All, To try, Tried and Perfected (44 tall, 15; the chosen one on a pill in the menu colour), and a plain X at the right that closes to the Library. Under it (4 below the tabs) **the cuisines in use** (27 December 2026; canvas, Proposed changes, row 11a): one line of pills (34 tall in a 44 target, 14, 6 apart) that slides sideways and fades out at its right end, the most used first, after "Any cuisine"; the chosen one is in the ink colour with the desk's colour for its words. It filters together with the tab above it, and is not there until a recipe has a cuisine. On the iPhone it runs to the screen's edge. Then a gallery of cards, the newest first, that scrolls. Then the "New recipe" box with a red + (44), as on the goals list: type a name, press Return, and the recipe opens with the cursor on its first ingredient.

| Size | The list |
|---|---|
| iPhone upright | 18 either side. Cards two across, 12 apart. |
| iPad upright | 36 either side. Cards three across, 16 apart. |
| iPad sideways | 28 either side. Cards four across, 16 apart. |

A card is 12 rounded, in the menu colour: its photo on top at 3:2, then the name (16, two lines at most) and its status pill (24 tall, 13: grey To try, green Tried, gold Perfected, each with a dot). A recipe with no photo shows a plain tinted block with a plate, fork and knife; so does one whose photo can't be loaded. With no recipes the list says "No recipes yet. Type a name below to start your first."; an empty tab says "Nothing here yet."

**One recipe.** A top row with the ⋯ menu (Add a photo or Change photo, Remove photo, Delete recipe) and a plain X that goes back to the list. Under it the whole page scrolls:

- **The photo**, 14 rounded, with its credit on its own line 4 under it, kept small (10, muted and fainter; canvas, Proposed changes, row 8, option A): the photographer's name, a dot and "Unsplash", both links. It was "Photo by [name] on Unsplash" at 12 until 24 December 2026.
- **The name** (editable; 28 on the iPhone, 32 on the iPad upright, 30 sideways). With no photo, a dashed "Add a photo" button (44) sits under it.
- **Four details**, each a row 44 tall with its label (15, muted; 84 wide on the iPhone, 96 on the iPad): Status (three buttons in a tinted track, the chosen one in its status colour and bold; no dot, and each button as wide as its own word plus 14 either side and the track's 4, so they are 74, 69 and 101 wide and the track 245: until 24 December 2026 they were three equal thirds of a track up to 320 wide, each with a dot), Rating (five stars, 44 each; a tap on the same star clears it), Portion and Cuisine (plain text, 16; only the cursor shows while typing, no ring round the field, since 27 December 2026).
- **The cuisine line**, under Cuisine and starting where its text does: the cuisines already used, as pills (34 tall in a 44 target, 14), always one line that slides sideways and fades out at its right end, the most used first. Typing in Cuisine narrows it to the ones that match; it goes once the cuisine is one of them. On the iPhone it runs to the screen's edge.
- **Ingredients, Instructions and Tweak next time** (headings 20, bold). Each is a list of lines 44 tall (17 on the iPhone, 18 on the iPad; a longer line wraps), with a dot, or its number for Instructions, in a 26 gutter. An empty line always waits at the end ("Add an ingredient", "Add a step", "Add a note for next time"). Return in the last line moves to it; Return inside a line starts a new one under it; Backspace on an empty line removes it; a pasted list becomes one line a row, its bullets and numbers dropped. There is no edit mode and no Save.
- **Reference**, between Instructions and Tweak next time (27 December 2026; canvas, Proposed changes, row 11), in lines of the same size with a dot. A website is a link: its address without https:// and www., underlined, on one line that is cut short if it is long, then a small arrow; a tap opens it in a new tab. Anything else stays plain words and wraps. Each has a small X (44 target) after it that takes it off; an entry is not edited in place. The empty line at the end says "Add a link".

| Size | One recipe |
|---|---|
| iPhone upright | One column, 18 either side: photo (16:9), name, details, Ingredients, Instructions, Reference, Tweak next time. |
| iPad upright | 36 either side. The photo (300 wide, 4:3) beside the name and details, 36 apart; under them Ingredients (300 wide) beside Instructions, Reference and Tweak next time, 36 apart, so the name lines up with Instructions. |
| iPad sideways | 28 either side. Three columns 40 apart: the photo (3:2) over the name and details, 360 wide; Ingredients; Instructions over Reference and Tweak next time. The last two share the room that is left 30 to 70, Ingredients never under 290: 290 and 394 on the iPad. |
| Desktop | As on the iPad sideways, in a column 1160 wide in the middle of the window, the ⋯ and the X at its right end: Ingredients 290 and Instructions 430. The list is the same 1160, four cards across. Both start on the top line; the list ends with New recipe level with New goal, and a recipe scrolls to the bottom of the window. |

**Choosing a photo** (canvas row 7d). "Add a photo" or "Change photo" opens a picker already searching Unsplash for the recipe's name; typing searches again 450 ms after the last key. A tap on a photo makes it the recipe's photo and closes the picker; the scrim behind it, its X or Escape closes it with nothing chosen. Its head says "Choose a photo"; under it the search box (44), the photos (3:2, 10 rounded, 8 apart; 24 at a time, the next 24 loading by themselves within 400 of the end, with "Loading more…" under them, since 27 December 2026), and "Photos from Unsplash" at the bottom. On the iPhone it is a sheet from the bottom, its top 48 under the status bar, photos two across. On the iPad it is a panel in the middle of the screen: 760 × 620 sideways with photos four across, 700 × 760 upright with three. Local mode and the demo have no photo search, so they show no "Add a photo".
