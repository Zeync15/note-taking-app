# Design canvas (copy)

A copy of the "Notebook App" design canvas, taken on 28 December 2026 from https://claude.ai/artifact/3pyWR65Fp9sbrtQiYrhYrq (version 1798424472-ddc8). The live canvas stays there and is where designing happens; this folder is a snapshot of its Design and Old designs pages so the design can be read and compared from the repo. The Proposed changes page is not copied (see below).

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
| Library | `Main.dc.html` | `size`; `hide` (overview, goals, recipes: that notebook's spot is empty, set by the opening boards); `cover` (book: the cookbook Recipes was before it became a pot; picture: a cover that was tried and set aside; set only by boards on the Proposed changes page); `shelf` (demo: the iPhone's shelf with 80 kept below for the DEMO pill, set by the demo's board; three: before it went two in a row, three then two; two: before its covers grew from 112 to 136; both set only by boards on the Proposed changes page) | iPad sideways (five notebooks since 24 December 2026; Recipes a pot, and the iPhone two in a row, since the same day) |
| Starting the app | `Launch.dc.html` (mounts `Main`, fading in once loaded) | `size`, `frame` (0 to 1, how far through a start that takes 2.6 s). Click the board to play it | iPad sideways, the cover breathing |
| Daily journal | `Journal.dc.html` | `size`, `view` (day, calendar, menu, closed, zoom, opening), `step` (strap, cover, riffle; with `opening`) | iPad sideways, a day's page |
| Daily journal on the iPhone, typed (8 December 2026) | `P-journal-after-phone.dc.html` (the Design page's `Journal-day-phone`, `Journal-typing-phone` and `Journal-ink-phone` mount it, with `font` cedarville) | `state` (read, typing, mixed: a day written on the iPad, typed under its ink; empty); `font` (print, segoe, marck, labelle, cedarville; cedarville is the approved one). Click the paper to type | iPhone, a typed day's page |
| Library in the demo (4 December 2026) | `P-demo-after.dc.html` (mounts `Main` with the DEMO pill under the shelf) | `size` | iPad sideways |
| Turning the page | `Turn.dc.html` | `size`, `dir` (next, prev), `frame` (0 to 1, how far through the turn) | iPad sideways, to the next day, part way |
| Overview | `Overview.dc.html` | `size`, `range` (week, month, quarter, year); `offset`, `bare`, `onPrev`, `onNext` (set by `OverviewSwipe`) | iPad sideways, week |
| Turning between periods | `OverviewSwipe.dc.html` (mounts `Overview` three times: the period on show, the one under the turning page, and sideways the back of the turning page) | `size`, `range`, `dir` (prev, next), `frame` (0 to 1, how far through the turn) | iPad sideways, month, part way back to October |
| Opening and closing the overview | `OverviewOpen.dc.html` (mounts `Main` or `Journal` behind, and `Overview` in the growing circle) | `size`, `from` (library, journal), `circle` (how long the circle takes in ms, 1130 by default; the Before board on the Proposed changes page sets 850), `frame` (0 to 1, how far through the opening; closing is the same played backwards). Click the board to play it | iPad sideways, from the Library, part way |
| Opening and closing long term goals | `GoalsOpenNew.dc.html` (mounts `Main` behind and `Goals` in the growing rectangle; `GoalsOpen.dc.html` is the iPad sideways board that mounts it) | `size`, `kind` (grow, the approved one; zoom, option B), `frame` (0 to 1, as above). Click the board to play it | iPad sideways, the rectangle part way grown |
| Opening and closing recipes (24 December 2026) | `P-pot-open.dc.html` (mounts `Main` behind, and `Recipes` in the rectangle that grows out of the pot; `RecipesOpen.dc.html` is the iPad sideways board that mounts it) | `size`, `frame` (0 to 1, as above). Click the board to play it | iPad sideways, the lid off, the screen starting out of the pot |
| To Do | `Todo.dc.html` | `size`, `horizon` (week, month, quarter, year), `picker` (none, jump), `closing` (none, cover, shrink) | iPad sideways, week |
| Long term goals | `Goals.dc.html` | `size`, `view` (list, goal, checklist, new) | iPad sideways, the list and the first goal |
| Recipes (24 December 2026) | `Recipes.dc.html` | `size` (also `desk`: a desktop window), `cuisine` (the cuisine chosen on the list), `view` (list; recipe; pasta: the aglio olio, with a link in Reference; reference: the same scrolled down to it; photos: the picker at the end of its first 24; lower: the same recipe scrolled down; typing: an ingredient being typed, the iPhone's keyboard up; new: a recipe just named; picker: choosing a photo from Unsplash; picked: the recipe with that photo and its credit) | iPad sideways, the list |

`Main`, `Journal`, `Overview`, `Todo`, `Goals` and `Recipes` also take `desk` (even: a desktop window as built, 27 December 2026; before, and after: as it was earlier, set only on the Proposed changes page) and `win` (that window's size, 1920x940 unless set). `Journal` and `Overview` take `habits` (before: Enough sleep and Travel, as they were until Cooking and Outing on 28 December 2026), and `Overview` takes `out` (another name for Outing); both are set only on the Proposed changes page. `Todo` also takes `list` (few, long: a short or a long list) and `fill` (ninety: 90% of the height, as built on a desktop; short: 95% on the iPhone and the iPad, tried and not kept; tall: all of it, and wide: 1160 wide, both only on the Proposed changes page; unset, it is as tall as its list, as it was earlier) and `bar` (the shorter tabs bar as built is what the iPhone and iPad boards draw unless set, and `small` on a desktop board; was, low: as it was earlier, only on the Proposed changes page).

## Boards on the Design page

Sizes: iPhone 17 upright 402 × 874, iPad 11 upright 820 × 1180, iPad 11 sideways 1180 × 820. A desktop window (1920 × 940) has its own boards for the Library, the journal, the overview, the To Do, long term goals and recipes, all at most 1160 wide and starting on the same line: `Library-desk`, `Journal-day-desk`, `Overview-<range>-desk`, `Todo-week-desk`, `Goals-desk`, `Recipes-list-desk` and `Recipes-recipe-desk`. Everything else in a desktop window is as on the iPad sideways. The iPhone held sideways is not designed for. Wrapper files are named `<Area>-<state>-<size>.dc.html`.

| Screen | iPhone | iPad upright | iPad sideways |
|---|---|---|---|
| Sign in | `SignIn-phone` | `SignIn-ipadV` | `SignIn` |
| Library | `Library-phone` | `Library-ipadV` | `Main` |
| Library in the demo (built with `VITE_DEMO=1`) | `Demo-library-phone` | `Demo-library-ipadV` | `Demo-library-ipadH` (all three mount `P-demo-after`) |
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
| Recipes, the list | `Recipes-list-phone` | `Recipes-list-ipadV` | `Recipes` |
| Recipes, a recipe | `Recipes-recipe-phone`; scrolled down, `Recipes-lower-phone`; at Reference, `Recipes-reference-phone` | `Recipes-recipe-ipadV` | `Recipes-recipe-ipadH` |
| Recipes, a recipe just named; typing an ingredient | `Recipes-new-phone`; `Recipes-typing-phone` | | |
| Recipes, choosing a photo; the recipe with it chosen | `Recipes-picker-phone`; `Recipes-picked-phone` | | `Recipes-picker-ipadH` |
| Opening and closing recipes | `Recipes-open-phone` | `Recipes-open-ipadV` | `RecipesOpen` |

The sample data is one consistent story: "today" is Monday 16 November 2026, the journal starts on 1 October 2026, and the habits are the app's five defaults. The Recipes boards use the owner's Notion recipes; their pictures of food are drawings standing in for photos from Unsplash.

The sections run top to bottom: Sign in, Library, Opening the journal, Daily journal, Overview, Weekly To Do, Long term goals, Turning the page, Recipes. No screen has a back button, and the app has no system back: every screen leaves through its own X at the top right (the canvas note "No back swipe").

## Proposed changes page

Every proposal goes on the live canvas's Proposed changes page first, the way the financial app's canvas does it: a numbered title per row, a Before board beside the After boards, and an orange note saying what changes, its date and whether it is approved or built. Once a proposal is approved it is drawn on the Design page, and that is what this copy keeps. The proposal boards themselves are not copied (decided 8 December 2026); look at them on the live canvas. The only files from that page kept here are the five that Design boards mount: `Launch`, `GoalsOpenNew`, `P-journal-after-phone`, `P-demo-after` and `P-pot-open`. Their entries stay in `canvas.json`; the other proposal boards and notes are left out of it.

## Old designs page

The October boards, drawn before the fix lists and audit rounds changed the design, are kept on the Old designs page for reference. They are not the design. `GoalsOpenOld.dc.html` is the book-like long term goals opening (cover and three leaves swinging open), replaced on 3 December 2026. Two kept new names because their file names were reused: `Old-Library.dc.html` (was `Main.dc.html`) and `Old-Overview.dc.html` (was `Overview.dc.html`). The rest keep their names: `Notebook`, `Turning`, `Login`, `OverviewMonth`, `OverviewQuarter`, `OverviewYear`, `Weekly`, `Monthly`, `Quarterly`, `Yearly`, `LongTerm`, `YearPicker`, `LibraryV`, `JournalV`, `OverviewV`, `WeekNoteV`, `PhoneTodo`, `PhoneTodoPicker`, `PhoneTodoLong`.

## What the canvas does not cover

- **Little motion.** The page turn, the book opening and closing, and the sticky-note peel are described in `../SPEC.md` and timed in `../prototype/notebook-prototype.html`. The exceptions are the overview turn and the Overview, Long term goals and Recipes opening boards, which play in Play mode, with their timings in their notes and in `../LAYOUTS.md`.
