# Design canvas (copy)

A copy of the "Notebook App" design canvas, taken on 14 November 2026 from https://claude.ai/artifact/3pyWR65Fp9sbrtQiYrhYrq (version 1794664240-c96c). The live canvas stays there and is where designing happens; this folder is a snapshot so the design can be read and compared from the repo.

- **It goes stale.** Copy it again after any change to the canvas, and update the date and version above.
- **It is for reading, not viewing.** Each board is the canvas's own source file. Opened from here it will not display properly: the boards need the canvas's runtime, and ten of them use images that live on the canvas and were not copied.
- **Do not edit these files by hand.** A change made here does not reach the canvas.

`canvas.json` holds the canvas itself: where each board sits, the three row titles and eleven sticky notes of design commentary.

## Boards

Names in the first column are the titles shown on the canvas.

### Notebook: iPad PWA (sideways, 1180 × 820)

| Board | File |
|---|---|
| Library | `Main.dc.html` |
| Daily journal: one page per day | `Notebook.dc.html` |
| Turning: finger drags the page | `Turning.dc.html` |
| Sign in | `Login.dc.html` |
| Daily journal: week overview | `Overview.dc.html` |
| Daily journal: month overview | `OverviewMonth.dc.html` |
| Daily journal: quarter overview | `OverviewQuarter.dc.html` |
| Daily journal: year overview | `OverviewYear.dc.html` |
| To do: week | `Weekly.dc.html` |
| To do: month | `Monthly.dc.html` |
| To do: quarter | `Quarterly.dc.html` |
| To do: year | `Yearly.dc.html` |
| To do: long term | `LongTerm.dc.html` |
| To do: jump to a year | `YearPicker.dc.html` |

### iPad upright (820 × 1180)

| Board | File |
|---|---|
| Upright: Library | `LibraryV.dc.html` |
| Upright: Daily journal, one page | `JournalV.dc.html` |
| Upright: week overview | `OverviewV.dc.html` |
| Upright: Weekly To Do, week | `WeekNoteV.dc.html` |

### Phone: To Do (390 × 844)

| Board | File |
|---|---|
| Phone: To do, week | `PhoneTodo.dc.html` |
| Phone: To do, jump to a month | `PhoneTodoPicker.dc.html` |
| Phone: To do, long term | `PhoneTodoLong.dc.html` |

## What the canvas does not cover

Compared with `../LAYOUTS.md` and the screens the app has today:

- **No phone boards except To Do.** The Library, journal and overviews have never been designed for a phone, which is where most of the audit's findings are.
- **The phone boards are 390 × 844.** The owner's iPhone 17 is 402 × 874.
- **No sideways phone boards at all.**
- **No dark mode boards.**
