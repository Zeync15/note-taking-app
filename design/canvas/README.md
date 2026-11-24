# Design canvas (copy)

A copy of the "Notebook App" design canvas, taken on 24 November 2026 from https://claude.ai/artifact/3pyWR65Fp9sbrtQiYrhYrq (version 1795518275-a98d). The live canvas stays there and is where designing happens; this folder is a snapshot so the design can be read and compared from the repo.

**The canvas wins.** Its Design page has a board for every screen at every size the app supports, and the code follows those boards. A change to what is on screen is drawn on the canvas first, then built to match. Where the canvas and anything else disagree, the canvas is right.

- **It goes stale.** Copy it again after any change to the canvas, and update the date and version above.
- **It is for reading, not viewing.** Each board is the canvas's own source file. Opened from here it will not display properly: the boards need the canvas's runtime, and the mood, habit and cover images live on the canvas and were not copied.
- **Do not edit these files by hand.** A change made here does not reach the canvas.

`canvas.json` holds the canvas itself: its two pages, where each board sits, the section titles and the sticky notes of design commentary.

## How the boards are built

Each area is one component board that draws every state at every size, chosen by props (`size` is `phone`, `ipadV` or `ipadH`). The other boards are small wrappers that mount it with different props, so a design change to an area is made once, in its component. Every board also has a `theme` prop, `dark` (the default) or `light`, switched in its Tweaks.

| Area | Component | Its own props | Shows by default |
|---|---|---|---|
| Sign in | `SignIn.dc.html` | `size` | iPad sideways |
| Library | `Main.dc.html` | `size`; `hide` (overview, goals: that notebook's spot is empty, set by the opening boards) | iPad sideways (four notebooks) |
| Daily journal | `Journal.dc.html` | `size`, `view` (day, calendar, menu, closed, zoom, opening), `step` (strap, cover, riffle; with `opening`) | iPad sideways, a day's page |
| Turning the page | `Turn.dc.html` | `size`, `dir` (next, prev), `frame` (0 to 1, how far through the turn) | iPad sideways, to the next day, part way |
| Overview | `Overview.dc.html` | `size`, `range` (week, month, quarter, year); `offset`, `slide`, `depth`, `titleFx`, `titleOnly`, `ease`, `bare`, `onPrev`, `onNext` (set by `OverviewSwipe`) | iPad sideways, week |
| Swiping between periods | `OverviewSwipe.dc.html` (mounts `Overview` twice: the current period and the one sliding in) | `size`, `range`, `drag` (-1 to 1, how far the finger has moved; positive is to the right, towards the period before) | iPad sideways, month, part way to October |
| Opening and closing the overview | `OverviewOpen.dc.html` (mounts `Main` or `Journal` behind, and `Overview` in the growing circle) | `size`, `from` (library, journal), `frame` (0 to 1, how far through the opening; closing is the same played backwards). Click the board to play it | iPad sideways, from the Library, part way |
| Opening and closing long term goals | `GoalsOpen.dc.html` (mounts `Main` behind and `Goals` under the cover) | `size`, `frame` (0 to 1, as above). Click the board to play it | iPad sideways, the cover part way open |
| To Do | `Todo.dc.html` | `size`, `horizon` (week, month, quarter, year), `picker` (none, jump), `closing` (none, cover, shrink) | iPad sideways, week |
| Long term goals | `Goals.dc.html` | `size`, `view` (list, goal, checklist, new) | iPad sideways, the list and the first goal |

## Boards on the Design page

Sizes: iPhone 17 upright 402 × 874, iPad 11 upright 820 × 1180, iPad 11 sideways 1180 × 820. The iPad sideways boards also stand for a desktop window, which uses the same layout. The iPhone held sideways is not designed for. Wrapper files are named `<Area>-<state>-<size>.dc.html`.

| Screen | iPhone | iPad upright | iPad sideways |
|---|---|---|---|
| Sign in | `SignIn-phone` | `SignIn-ipadV` | `SignIn` |
| Library | `Library-phone` | `Library-ipadV` | `Main` |
| Journal, a day's page | `Journal-day-phone` | `Journal-day-ipadV` | `Journal` |
| Journal, pinch-zoomed | `Journal-zoom-phone` | | |
| Journal, go to date | `Journal-calendar-phone` | `Journal-calendar-ipadV` | `Journal-calendar-ipadH` |
| Journal, settings menu | `Journal-menu-phone` | `Journal-menu-ipadV` | `Journal-menu-ipadH` |
| Opening the journal, 1 · closed, opens by itself | `Journal-closed-phone` | `Journal-closed-ipadV` | `Journal-closed-ipadH` |
| Opening the journal, 2 · strap off | `Journal-open-strap-phone` | `Journal-open-strap-ipadV` | `Journal-open-strap-ipadH` |
| Opening the journal, 3 · cover turning | `Journal-open-cover-phone` | `Journal-open-cover-ipadV` | `Journal-open-cover-ipadH` |
| Opening the journal, 4 · pages riffling | `Journal-open-riffle-phone` | `Journal-open-riffle-ipadV` | `Journal-open-riffle-ipadH` |
| Turning the page, to the next day | `Turn-next-phone` | `Turn-next-ipadV` | `Turn` |
| Turning the page, to the previous day (mirrored) | `Turn-prev-phone` | `Turn-prev-ipadV` | `Turn-prev-ipadH` |
| Overview, week | `Overview-week-phone` | `Overview-week-ipadV` | `Overview` |
| Overview, month, quarter, year | `Overview-<range>-phone` | `Overview-<range>-ipadV` | `Overview-<range>-ipadH` |
| Overview, swiping to another month | `Overview-swipe-phone` | `Overview-swipe-ipadV` | `OverviewSwipe` |
| Opening and closing the overview | `Overview-open-phone` | `Overview-open-ipadV` | `OverviewOpen` |
| To Do, week | `Todo-week-phone` | `Todo-week-ipadV` | `Todo` |
| To Do, month, quarter, year | `Todo-<horizon>-phone` | `Todo-<horizon>-ipadV` | `Todo-<horizon>-ipadH` |
| To Do, jump to a week | `Todo-jump-week-phone` | `Todo-jump-week-ipadV` | `Todo-jump-week-ipadH` |
| To Do, jump to a month | `Todo-jump-month-phone` | `Todo-jump-month-ipadV` | `Todo-jump-month-ipadH` |
| Closing the To Do, 1 · cover sticking back on | `Todo-close-cover-phone` | `Todo-close-cover-ipadV` | `Todo-close-cover-ipadH` |
| Closing the To Do, 2 · pad shrinking to the shelf | `Todo-close-shrink-phone` | `Todo-close-shrink-ipadV` | `Todo-close-shrink-ipadH` |
| Long term goals, the list | `Goals-list-phone` | `Goals-list-ipadV` | `Goals` (the list and the chosen goal side by side) |
| Long term goals, a goal shown as steps | `Goals-goal-phone` | `Goals-goal-ipadV` | `Goals` |
| Long term goals, a checklist goal | `Goals-checklist-phone` | `Goals-checklist-ipadV` | `Goals-checklist-ipadH` |
| Long term goals, a new, empty goal | `Goals-new-phone` | `Goals-new-ipadV` | `Goals-new-ipadH` |
| Opening and closing long term goals | `Goals-open-phone` | `Goals-open-ipadV` | `GoalsOpen` |

The sample data is one consistent story: "today" is Monday 16 November 2026, the journal starts on 1 October 2026, and the habits are the app's five defaults.

The sections run top to bottom: Sign in, Library, Opening the journal, Daily journal, Overview, Weekly To Do, Long term goals. No screen has a back button, and the app has no system back: every screen leaves through its own X at the top right (the canvas note "No back swipe").

## Old designs page

The October boards, drawn before the fix lists and audit rounds changed the design, are kept on the Old designs page for reference. They are not the design. Two kept new names because their file names were reused: `Old-Library.dc.html` (was `Main.dc.html`) and `Old-Overview.dc.html` (was `Overview.dc.html`). The rest keep their names: `Notebook`, `Turning`, `Login`, `OverviewMonth`, `OverviewQuarter`, `OverviewYear`, `Weekly`, `Monthly`, `Quarterly`, `Yearly`, `LongTerm`, `YearPicker`, `LibraryV`, `JournalV`, `OverviewV`, `WeekNoteV`, `PhoneTodo`, `PhoneTodoPicker`, `PhoneTodoLong`.

## What the canvas does not cover

- **Little motion.** The page turn, the book opening and closing, and the sticky-note peel are described in `../SPEC.md` and timed in `../prototype/notebook-prototype.html`. The exceptions are the overview swipe and the Overview and Long term goals opening boards, which play in Play mode, with their timings in their notes and in `../LAYOUTS.md`.
