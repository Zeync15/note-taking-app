# Ze Yen Notebook

A personal iPad note-taking app, installed to the home screen as a PWA. Notebooks sit in a Library: a **Daily journal** that turns like a paper book and takes Apple Pencil ink, a **Weekly To Do** planner of sticky notes that peel off a pad, **Overview**, the journal's moods and habits by week, month, quarter and year, **Long term goals**, each a checklist or a path of steps, and **Recipes**, a gallery of typed recipes with photos chosen from Unsplash. It is also used on an iPhone.

Two folders keep the app honest. [design/](design/) says what the app should be; [ui-audit/](ui-audit/) checks whether it is.

| In `design/` | What it holds |
|---|---|
| [SPEC.md](design/SPEC.md) | What the app is and how it behaves: screens, colours, type, data, build order. |
| [LAYOUTS.md](design/LAYOUTS.md) | Where things sit on each screen on the iPhone 17 (upright) and the iPad 11 (upright and sideways), including what is not right yet. |
| [FIXES-01.md](design/FIXES-01.md), [FIXES-02.md](design/FIXES-02.md) | Decisions from the two rounds of iPad testing. |
| [prototype/](design/prototype/notebook-prototype.html) | The working prototype: the reference for behaviour and timings. |
| [canvas/](design/canvas/README.md) | A dated copy of the design canvas's Design and Old designs pages: one file per board. The live canvas, linked from its README, is the design: every screen at every size, and the code follows it. |

A change that moves, resizes or hides something on screen updates `design/LAYOUTS.md` in the same pull request, so the design never trails the code.

## Running it

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # type-check, then build to dist/ with the service worker
pnpm preview
```

Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to use Supabase. With both left empty the app runs in **local mode**: there is no sign-in and everything is stored in this browser's IndexedDB. Local mode is handy for development, but data does not leave the device, so use Supabase on the iPad.

### Supabase setup

1. Create a project, then run every file in `supabase/migrations/` in date order (SQL editor, or `supabase db push`).
2. Sign-in is with Google only. In Google Cloud Console, create an OAuth client ID of type "Web application" whose authorised redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`, then paste its client ID and secret into Supabase under Authentication → Sign In / Providers → Google.
3. Under Authentication → URL Configuration, set the Site URL to the Vercel address and add `http://localhost:5173` (the dev server's port) and the Vercel address to the redirect URLs.
4. Put the project URL and publishable (anon) key in `.env` locally and in the Vercel project's environment variables.
5. Sign in with Google once, which creates your user, then turn off "Allow new users to sign up" under Authentication → Sign In / Providers, since the app is single-user.

Every table has `user_id uuid default auth.uid()` and a `user_id = auth.uid()` RLS policy, so the anon key can safely ship in the client. The five default habits are seeded on first sign-in.

### Recipe photos (Unsplash)

A recipe's photo is chosen from Unsplash and shown straight from Unsplash, as their API rules require: nothing is uploaded, and the recipe keeps only the photo's address and credit. Unsplash's key has to stay secret, so the app never holds it. Searches go through one Supabase Edge Function, `supabase/functions/unsplash`, which holds the key and only answers a signed-in user. To set it up once:

1. Make a free developer account at unsplash.com/developers and register an application there. Copy its **Access Key**.
2. With the [Supabase CLI](https://supabase.com/docs/guides/cli), linked to the project: `supabase secrets set UNSPLASH_ACCESS_KEY=<the Access Key>`, then `supabase functions deploy unsplash`.
3. Set `VITE_UNSPLASH_APP` (in `.env` and in Vercel) to the name the application is registered under. It goes on the credit links back to Unsplash, which their rules ask for.

A newly registered application is in Unsplash's demo mode: 50 searches an hour, which is plenty for one person (1,000 an hour once Unsplash has reviewed it). The picker loads 24 photos at a time, and each further 24 is one more of those searches. A change to the function needs `supabase functions deploy unsplash` again; the app works with an older one, but shows only the first 24. Until the function is deployed the picker opens and says it couldn't search; everything else in Recipes works. Local mode and the demo have no Supabase, so they have no photo search and no "Add a photo".

### Deploying

Vercel builds with `pnpm build` and serves `dist/`; `vercel.json` rewrites every path to the SPA. On the iPad, open the site in Safari, then Share, then Add to Home Screen.

### The demo

A copy anyone can open from a link, to show the app without the owner's account. It is the same code built with `VITE_DEMO=1`, which forces local mode even if the Supabase settings are present: there is no sign-in, and what a visitor writes stays in their own browser. A DEMO label sits under the Library's shelf. The first time it opens in a browser, `src/demo/seed.ts` writes sample notebooks, every date counted from that day: To Do notes for last, this and next week and for this month, quarter and year (keyed with the planner's own `period()`), two long term goals, four recipes (no photos: the demo has no photo search), and a mood and habits for the last six weeks of journal days so the Overview has something to show. The journal's pages stay blank. It never seeds that browser again, so a visitor's changes are kept.

To put it online: a second Vercel project from this repository (Add New → Project, the same repo), with the environment variable `VITE_DEMO` set to `1` and no Supabase variables. Every merge to `main` then updates the demo too. Locally: `VITE_DEMO=1 pnpm dev`.

## How it is built

React 19, Vite, TypeScript, React Router 7, Tailwind CSS 4, `vite-plugin-pwa`. No component library.

| Path | What it holds |
|---|---|
| `src/lib/api.ts` | The data layer. Pages never call supabase-js; every read and write goes through here, to Supabase or to IndexedDB (`src/lib/idb.ts`) in local mode. |
| `src/lib/stores.ts` | In-memory journal, planner and recipe stores the screens read. Changes apply at once and are saved through `src/lib/save.ts`, which debounces per day, note or item (about 1.2 s), saves anything waiting when a screen closes, and retries failed writes when the device comes back online. Whenever the app comes back on screen (or online), the stores fetch everything again and merge in what another device saved; a day, note, item, goal or recipe this device changed since the fetch began is left as it is here. |
| `src/lib/scroll.ts` | The iOS-style scroll indicator every scroll area uses in place of the browser's scrollbar. |
| `src/lib/nav.ts` | `useGo`, the only way screens move to another screen. It always replaces the current one, never stacking it. |
| `src/lib/shelfMove.tsx` | Opening and closing the Overview (a circle growing out of the pie, or out of the journal's overview button) Long term goals (the cover flying to the middle of the screen, then its rectangle growing into the screen with the goals screen in it; the cover is only moved and scaled, never resized) and Recipes (the pot flying to the middle, its lid swinging off to the right, then the recipes screen growing out of the pot's mouth). While one plays, the Library (or a still copy of the journal's screen) is drawn behind it. Closing plays the opening's timeline backwards. |
| `src/pages/journal/` | The book. `Journal.tsx` drives `page-flip` (StPageFlip 2.0.7, vanilla) and renders each page into it with React portals; `BookScene.tsx` is the closed book (the same size as the open page) and the opening and closing sequences; `InkCanvas.tsx` and `ink.ts` are Pencil ink with `perfect-freehand`. |
| `src/pages/planner/` | The sticky-note planner: periods, the Keep-style checklist, peel gesture, index tabs and pickers. |
| `src/pages/goals/` | Long term goals (`/goals`, `/goals/<id>`): the list of goals and one goal, as a checklist or a path of steps. Goals are `goal_topics` rows; their items live on the `l-<goal id>` note. |
| `src/pages/recipes/` | Recipes (`/recipes`, `/recipes/<id>`): the gallery of cards and one recipe. A recipe is one `recipes` row; its ingredients, instructions, references and tweaks are arrays of lines on that row. `PhotoPicker.tsx` searches Unsplash through the `unsplash` Edge Function, 24 photos at a time. |
| `supabase/functions/unsplash/` | The Edge Function that searches Unsplash for the photo picker, so Unsplash's key never reaches the app (see "Recipe photos" above). |
| `src/pages/overview/` | Overview (`/overview/<range>`): week, month, quarter and year, computed on the client from the daily entries. Its own notebook on the Library, also opened from the journal's overview button. The periods are the pages of a `page-flip` book, turned as the journal's are: a spread sideways, one page upright. The journal's page-turn helpers (the mirrored turn back, finishing past the middle, the plain back of a turning page, every page soft paper) are shared in `src/lib/flip.ts`. |
| `supabase/migrations/` | Schema and RLS. |
| `scripts/gen-icons.mjs` | Regenerates the app icons from the cover art (`pnpm gen:icons`). |
| `scripts/ui-audit/` | The UI audit (`pnpm ui-audit`), described below. Its record is `ui-audit/findings.json`. |

### Behaviour worth knowing

- **Pencil writes, fingers turn.** Only `pointerType === 'pen'` draws (Shift plus mouse drag on a computer). A stylus `touchstart` on the canvas is stopped so page-flip never sees the Pencil; finger touches fall through and turn pages or peel notes.
- **The iPhone types.** A phone-sized screen has no Pencil, so a tap on the paper brings up the keyboard (`TypingSheet.tsx`): a copy of the page lies over the book while typing, because resizing the book for the keyboard would make page-flip rebuild it and drop the keyboard. It stays mounted and hidden so the tap can focus its text box at once, which iOS needs to show the keyboard. The words are `journal_days.text`, plain text, drawn on the ruled lines one line clear under any ink and measured against the page width like ink, so they break in the same places on the iPad.
- **Days are virtual.** The book has a page for every day from 1 October 2026 to today, but a `journal_days` row is only written once something on that day changes.
- **Ink format.** `journal_days.strokes` is an array of `{ tool: 'pen' | 'hl', color, points: [[x, y, pressure], ...] }`, with x running 0 to 2 across the page's full width and y in the same units (half the page width), so pages redraw at any size and ink never re-wraps. Bare `[[x, y, p], ...]` arrays from the spec are read as navy pen strokes.
- **Ordering.** Checklist items use a fractional `sort`, so a reorder updates one row.
- **Typing a recipe.** Each line of a recipe's lists is its own text box, and the next one must take the cursor inside the same key press or iOS puts the keyboard away. So a new line, and a new recipe's page, are drawn with `flushSync` before the cursor moves (`Recipes.tsx`); a new recipe's address only catches up afterwards.
- **Recipe photos offline.** Photos load from `images.unsplash.com`; the service worker keeps a copy of each one fetched (`recipe-photos` in `vite.config.ts`), and once loaded the app fetches every recipe's photo in the background (`RecipeStore.keepPhotos`), so a photo still shows when the connection drops while the app is open. The app itself still needs a connection to start (see M6 below).
- **Reduced motion.** With `prefers-reduced-motion`, the book opens and closes with a short fade and the peel becomes a fade.
- **No system back.** Screens never stack (`useGo`), so the history stays one entry long and the iOS left-edge back swipe does nothing, which also avoids the blur iOS leaves at the top after a cancelled back swipe. The blur iOS 26 draws at the top of the home-screen app (its scroll edge effect) is stopped by `.top-edge`, a 6 px bar in the desk colour fixed along the top in standalone mode (`src/App.tsx`, `src/index.css`). Every screen leaves through its own X at the top right. Don't use `useNavigate` directly.

## UI audit

`pnpm ui-audit` screenshots every screen at four sizes (the owner's iPhone 17 upright at 402 × 874, the iPad 11 upright and sideways at 820 × 1180, and a desktop window as an extra), in light and dark mode, measures what can be measured, and builds one page that shows each finding beside its screenshot: `ui-audit/report/index.html`. Open it straight from disk. The report's theme button switches the page and the screenshots together, so "Dark theme" shows the app as captured in dark mode.

```bash
pnpm exec playwright install webkit   # once per machine
pnpm ui-audit                         # everything: 190 screenshots, about 9 minutes
pnpm ui-audit --theme=light           # one theme, about half that
pnpm ui-audit --only=journal          # screens whose id contains "journal"
pnpm ui-audit --device=phone-portrait # one size
pnpm ui-audit:review                  # open the report with Accept, Reject and feedback
pnpm ui-audit:mark F002 fixed --note="what the rerun showed"
```

**How it works.** The script starts the app in local mode on port 4517, so there is no sign-in, and fills it with fixed data under a pinned clock (Saturday 14 November 2026). Two runs of the same code therefore give identical screenshots, and the report says how many changed since the last run. It drives WebKit through Playwright, the closest thing to iPad Safari on Windows. Nothing under `src/` is involved.

| File | What it holds |
|---|---|
| `scripts/ui-audit/devices.mjs` | The four sizes, and the ones no longer captured. Change them here if the devices change; an iPad Pro 11-inch (M4 or later) is 834 × 1210. The iPhone held sideways was dropped on 15 November 2026: it is not a layout this app is meant for. |
| `scripts/ui-audit/screens.mjs` | Every screen and state captured, and how to reach it (open a menu, scroll to the end). Add new screens here. |
| `scripts/ui-audit/seed.mjs` | The fixed journal days, ink and to-do lists. |
| `scripts/ui-audit/checks.mjs` | The automatic checks: page scrolls sideways, control cut off, text clipped, controls overlapping, tap target under 44px. |
| `scripts/ui-audit/report.mjs` | Builds the report page. |
| `scripts/ui-audit/check.mjs` | The picture check that ends every run. |
| `scripts/ui-audit/review.mjs` | Review mode: serves the report and saves decisions and feedback. |
| `scripts/ui-audit/mark.mjs` | Sets a finding's status from the command line and records the commit, pull request and proof. |
| `scripts/ui-audit/findings.mjs` | Shared by the scripts: reads and writes the record and the run log, and adds history lines. |
| `ui-audit/findings.json` | The record, kept in git: one entry per finding with its dated history, plus the checks set aside with a reason. |
| `ui-audit/runs.json` | The run log, kept in git: one line per full run with the date, commit, screenshot count and findings by status. |
| `ui-audit/evidence/` | Before and after images for each finding, in both themes, kept in git. Written once and never overwritten. |
| `ui-audit/report/` | The generated report and full screenshots. Not in git; rebuilt by every run. |

**How it ties to the design.** A finding's `expected` line is the rule the screen should follow. Each open finding is listed under "Not right yet" in the matching section of `design/LAYOUTS.md`; when it is fixed, that line is replaced by the rule in the section's table, in the same pull request as the fix.

**Giving feedback in the report.** `pnpm ui-audit:review` opens the report at http://localhost:4518 with three buttons on every finding (Accept, Reject, Undecided) and a "Your feedback" box. Each choice is saved into `ui-audit/findings.json` as it is made: the finding's `status`, and your words in its `feedback` field. Feedback is the owner's instruction and wins over `suggestedFix`. Opened from disk, the same report is read-only and shows the feedback as text. The command only listens on this computer and stops with Ctrl+C; `scripts/ui-audit/review.mjs` is the whole of it.

**Tracing a finding.** Every finding carries a `history`: one dated line each time it is found, accepted, rejected, given feedback, re-rated, updated or fixed, with the commit the repo was at. Review mode and `pnpm ui-audit:mark` write these lines; nothing else should change a status. A fix is recorded after it is committed and before its pull request is opened, with a note of what the rerun showed, which `mark` insists on:

```bash
pnpm ui-audit:mark F002 fixed --note="Rerun no longer flags the switch; buttons are 44px tall."
pnpm ui-audit    # saves the after pictures and logs the run
```

Commit that record on the same branch, then open the pull request. **One pull request per round of fixes is all there is**: it carries the fix and its record, and nothing has to be added after it is merged.

A fixed finding shows on the Findings tab as "Fixed, waiting for merge" until its pull request is merged, and then on the **Done** tab with its before and after pictures. "Merged" is never written down. Each time the report is built, the scripts ask git whether the commit recorded with the fix is part of `main`; if it is, the finding is done, and the merge's date and pull request link are read from GitHub's merge commit and shown as the last line of its history. This reads the local copy of `origin/main`, so fetch first.

The report shows the history as a timeline on each finding, and its Runs tab lists every full run from `ui-audit/runs.json`, so the counts can be followed from the first run onwards. Together with the before and after pictures, a finding can be traced from the run that found it to the pull request that closed it. Whole-app screenshots from earlier runs are not kept; to see an old version, check out its commit and run the audit.

**Showing the right picture.** Three things keep the report from showing a wrong or old picture. Every run ends with a picture check (`scripts/ui-audit/check.mjs`): each screenshot exists and is exactly its device's size, light and dark come in pairs, each finding has its before picture at every one of its sizes (and its after, once fixed), and each outline sits inside its screen. A problem fails the run and shows as a red notice at the top of the report. Each picture's address carries a version, so a browser never shows a copy it kept from an earlier run. And a finding's pictures open as themselves: "Before" opens the saved before picture, and the latest run's screenshot is labelled with when it was captured and at which commit. In review mode the open page reloads itself when the report is rebuilt.

A finding that is still open, but that the latest run no longer detects, shows "Before" beside "Now, in the latest run". That only happens at sizes listed in the finding's `measuredOn`, the sizes where the script has itself detected it; at a size where it was logged by eye, the script's silence proves nothing.

**Review flow.** The checks only raise candidates. After a run, each screenshot is looked at, and every candidate either joins a finding in `findings.json` (through its `fingerprints`) or goes into `ignored` with a reason; the report's "Checks to review" tab lists whatever is left. A finding starts as `proposed`, becomes `open` once accepted, and `fixed` when a rerun no longer detects it and the after image matches its `expected` line. `rejected` findings stay in the file so they are not raised again. In the report each finding sits on exactly one tab: **Findings** for what is still to do (proposed, accepted, or fixed and waiting for its merge), **Done** for merged fixes, and **Rejected** for what the owner decided not to fix. In review mode a rejected finding can be brought back by setting it to Undecided or Accept.

**Severity.** High: something cannot be used (a control is hidden, covered or cut off), or the screen looks broken at a glance (things overlapping, cut off or out of line). Medium: everything works and nothing looks broken, but it is cramped or awkward. Low: polish most people would not notice, such as a tap target a few pixels under 44. How often a size is used does not lower the severity; a broken layout on the phone is as serious as one on the iPad.

**When to run it.** When the owner asks for it. It is not required before a pull request (decided 16 November 2026).

**What it cannot see.** WebKit on Windows is not the iPad: home-screen mode, safe-area insets and Apple Pencil behaviour still need the device. The sign-in screen is not covered, because it only shows with Supabase configured. The checks measure layout, not colour, so contrast problems in either theme are only caught by looking.

## Status against the spec's milestones

| Milestone | State |
|---|---|
| M0 Scaffold | Done: PWA manifest and service worker, Supabase client, data layer, Google sign-in, migrations, Vercel config. |
| M1 Library and journal pages | Done. |
| M2 Pencil ink | Done: pressure pen, highlighter, stroke eraser, lasso select (move and delete), three colours, per-page undo and redo. Needs a check on a real iPad with a Pencil. |
| M3 Book animations | Done, ported from the prototype's timings, skippable by tapping. |
| M4 Planner | Done: week, month, quarter and year, Keep-style lists with drag reorder, peel, left index tabs, pickers. Long-term goals moved to their own notebook on 16 November 2026. |
| M5 Overviews | Done, with tap-a-day links back into the journal. |
| M6 Polish | Partly: JSON export (⋯ menu), dark mode for the chrome, persistent storage request, save retry when offline. Still to do: a local-first Dexie cache so the app opens and edits fully offline, and the habit-list editor. |

Still undecided in the spec (section 13): pinch-to-zoom between the journal and overviews, the habit and goal-topic editing screens, the year-tab window (currently two years either side of now plus any year with notes), and whether the journal's month pill should read "Overview".
