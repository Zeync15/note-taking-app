# Design canvas (copy)

A copy of the "Notebook App" design canvas, taken on 8 December 2026 from https://claude.ai/artifact/3pyWR65Fp9sbrtQiYrhYrq (version 1796727395-bf35). The live canvas stays there and is where designing happens; this folder is a snapshot so the design can be read and compared from the repo.

**The canvas wins.** Its Design page has a board for every screen at every size the app supports, and the code follows those boards. Its Proposed changes page holds proposals that are not approved yet, each as a numbered row with an orange note (see below). A change to what is on screen is drawn on the canvas first, then built to match. Where the canvas and anything else disagree, the canvas is right.

- **It goes stale.** Copy it again after any change to the canvas, and update the date and version above.
- **It is for reading, not viewing.** Each board is the canvas's own source file. Opened from here it will not display properly: the boards need the canvas's runtime, and the mood, habit and cover images live on the canvas and were not copied.
- **Do not edit these files by hand.** A change made here does not reach the canvas.

`canvas.json` holds the canvas itself: its three pages, where each board sits, the section titles and the sticky notes of design commentary.

## How the boards are built

Each area is one component board that draws every state at every size, chosen by props (`size` is `phone`, `ipadV` or `ipadH`). The other boards are small wrappers that mount it with different props, so a design change to an area is made once, in its component. Every board also has a `theme` prop, `dark` (the default) or `light`, switched in its Tweaks.

| Area | Component | Its own props | Shows by default |
|---|---|---|---|
| Sign in | `SignIn.dc.html` | `size` | iPad sideways |
| Library | `Main.dc.html` | `size`; `hide` (overview, goals: that notebook's spot is empty, set by the opening boards) | iPad sideways (four notebooks) |
| Starting the app | `Launch.dc.html` (mounts `Main`, fading in once loaded) | `size`, `frame` (0 to 1, how far through a start that takes 2.6 s). Click the board to play it | iPad sideways, the cover breathing |
| Daily journal | `Journal.dc.html` | `size`, `view` (day, calendar, menu, closed, zoom, opening), `step` (strap, cover, riffle; with `opening`) | iPad sideways, a day's page |
| Daily journal on the iPhone, typed (8 December 2026) | `P-journal-after-phone.dc.html` (the Design page's `Journal-day-phone`, `Journal-typing-phone` and `Journal-ink-phone` mount it, as do the Proposed changes boards of rows 5 and 6) | `state` (read, typing, mixed: a day written on the iPad, typed under its ink; empty); `font` (print, segoe, marck, labelle, cedarville: proposal 6). Click the paper to type | iPhone, a typed day's page |
| Turning the page | `Turn.dc.html` | `size`, `dir` (next, prev), `frame` (0 to 1, how far through the turn) | iPad sideways, to the next day, part way |
| Overview | `Overview.dc.html` | `size`, `range` (week, month, quarter, year); `offset`, `bare`, `onPrev`, `onNext` (set by `OverviewSwipe`) | iPad sideways, week |
| Turning between periods | `OverviewSwipe.dc.html` (mounts `Overview` three times: the period on show, the one under the turning page, and sideways the back of the turning page) | `size`, `range`, `dir` (prev, next), `frame` (0 to 1, how far through the turn) | iPad sideways, month, part way back to October |
| Opening and closing the overview | `OverviewOpen.dc.html` (mounts `Main` or `Journal` behind, and `Overview` in the growing circle) | `size`, `from` (library, journal), `circle` (how long the circle takes in ms, 1130 by default; the Before board on the Proposed changes page sets 850), `frame` (0 to 1, how far through the opening; closing is the same played backwards). Click the board to play it | iPad sideways, from the Library, part way |
| Opening and closing long term goals | `GoalsOpenNew.dc.html` (mounts `Main` behind and `Goals` in the growing rectangle; `GoalsOpen.dc.html` is the iPad sideways board that mounts it) | `size`, `kind` (grow, the approved one; zoom, option B), `frame` (0 to 1, as above). Click the board to play it | iPad sideways, the rectangle part way grown |
| To Do | `Todo.dc.html` | `size`, `horizon` (week, month, quarter, year), `picker` (none, jump), `closing` (none, cover, shrink) | iPad sideways, week |
| Long term goals | `Goals.dc.html` | `size`, `view` (list, goal, checklist, new) | iPad sideways, the list and the first goal |

## Boards on the Design page

Sizes: iPhone 17 upright 402 × 874, iPad 11 upright 820 × 1180, iPad 11 sideways 1180 × 820. The iPad sideways boards also stand for a desktop window, which uses the same layout. The iPhone held sideways is not designed for. Wrapper files are named `<Area>-<state>-<size>.dc.html`.

| Screen | iPhone | iPad upright | iPad sideways |
|---|---|---|---|
| Sign in | `SignIn-phone` | `SignIn-ipadV` | `SignIn` |
| Library | `Library-phone` | `Library-ipadV` | `Main` |
| Starting the app | `Start-phone` | `Start-ipadV` | `Start` (all three mount `Launch`) |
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
| Overview, turning to another month | `Overview-swipe-phone` | `Overview-swipe-ipadV` | `OverviewSwipe` |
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

## Proposed changes page

Every proposal goes here first, the way the financial app's canvas does it: a numbered title per row, a Before board (how it is now) beside the After boards (the proposal) where there is a Before to show, and an orange note saying what changes, its date and whether it is approved or built. Once a proposal is approved it is drawn on the Design page too, and once it is built its note says so.

1. Starting the app: `Launch-phone`, `Launch-ipadV`, `Launch` (After only; it replaced the "Opening…" text). Approved and built 3 December 2026, and drawn on the Design page.
2. Overview opening and closing back to 1640 ms with no pages turning: `P-overview-before` (this branch, 1360 ms) beside `P-overview-after`, `P-overview-after-phone`, `P-overview-after-ipadV` (the circle over 1130 ms). Approved and built 3 December 2026.
3. A new long term goals opening and closing, no book. Approved 3 December 2026: option A, the cover's rectangle growing into the screen (`P-goals-after-phone`, `P-goals-after-ipadV`, `GoalsOpenNew`), now also drawn on the Design page; built 3 December 2026. Beside it the Before boards (`P-goals-before-phone`, `P-goals-before`, which mount `GoalsOpenOld`) and, under it, option B, zooming through the cover (`P-goals-zoom-phone`, `P-goals-zoom-ipadV`, `P-goals-zoom`), kept for reference.

## Old designs page

The October boards, drawn before the fix lists and audit rounds changed the design, are kept on the Old designs page for reference. They are not the design. `GoalsOpenOld.dc.html` is the book-like long term goals opening (cover and three leaves swinging open), replaced on 3 December 2026. Two kept new names because their file names were reused: `Old-Library.dc.html` (was `Main.dc.html`) and `Old-Overview.dc.html` (was `Overview.dc.html`). The rest keep their names: `Notebook`, `Turning`, `Login`, `OverviewMonth`, `OverviewQuarter`, `OverviewYear`, `Weekly`, `Monthly`, `Quarterly`, `Yearly`, `LongTerm`, `YearPicker`, `LibraryV`, `JournalV`, `OverviewV`, `WeekNoteV`, `PhoneTodo`, `PhoneTodoPicker`, `PhoneTodoLong`.

## What the canvas does not cover

- **Little motion.** The page turn, the book opening and closing, and the sticky-note peel are described in `../SPEC.md` and timed in `../prototype/notebook-prototype.html`. The exceptions are the overview turn and the Overview and Long term goals opening boards, which play in Play mode, with their timings in their notes and in `../LAYOUTS.md`.
