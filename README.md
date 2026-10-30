# Ze Yen Notebook

A personal iPad note-taking app, installed to the home screen as a PWA. Two notebooks sit in a Library: a **Daily journal** that turns like a paper book and takes Apple Pencil ink, and a **Weekly To Do** planner of sticky notes that peel off a pad. The product spec is [docs/SPEC.md](docs/SPEC.md); the behavioural reference is the prototype in [docs/prototype/](docs/prototype/notebook-prototype.html).

## Running it

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm build      # type-check, then build to dist/ with the service worker
pnpm preview
```

Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to use Supabase. With both left empty the app runs in **local mode**: there is no sign-in and everything is stored in this browser's IndexedDB. Local mode is handy for development, but data does not leave the device, so use Supabase on the iPad.

### Supabase setup

1. Create a project, then run `supabase/migrations/20261027120000_schema.sql` (SQL editor, or `supabase db push`).
2. Sign-in is with Google only. In Google Cloud Console, create an OAuth client ID of type "Web application" whose authorised redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`, then paste its client ID and secret into Supabase under Authentication → Sign In / Providers → Google.
3. Under Authentication → URL Configuration, set the Site URL to the Vercel address and add `http://localhost:5173` (the dev server's port) and the Vercel address to the redirect URLs.
4. Put the project URL and publishable (anon) key in `.env` locally and in the Vercel project's environment variables.
5. Sign in with Google once, which creates your user, then turn off "Allow new users to sign up" under Authentication → Sign In / Providers, since the app is single-user.

Every table has `user_id uuid default auth.uid()` and a `user_id = auth.uid()` RLS policy, so the anon key can safely ship in the client. The five default habits and three goal topics are seeded on first sign-in.

### Deploying

Vercel builds with `pnpm build` and serves `dist/`; `vercel.json` rewrites every path to the SPA. On the iPad, open the site in Safari, then Share, then Add to Home Screen.

## How it is built

React 19, Vite, TypeScript, React Router 7, Tailwind CSS 4, `vite-plugin-pwa`. No component library.

| Path | What it holds |
|---|---|
| `src/lib/api.ts` | The data layer. Pages never call supabase-js; every read and write goes through here, to Supabase or to IndexedDB (`src/lib/idb.ts`) in local mode. |
| `src/lib/stores.ts` | In-memory journal and planner stores the screens read. Changes apply at once and are saved through `src/lib/save.ts`, which debounces per day, note or item (about 1.2 s), shows "Saved", and retries failed writes when the device comes back online. |
| `src/pages/journal/` | The book. `Journal.tsx` drives `page-flip` (StPageFlip 2.0.7, vanilla) and renders each page into it with React portals; `BookScene.tsx` is the closed book and the open and close sequences; `InkCanvas.tsx` and `ink.ts` are Pencil ink with `perfect-freehand`. |
| `src/pages/planner/` | The sticky-note planner: periods, the Keep-style checklist, peel gesture, index tabs and pickers. |
| `src/pages/overview/` | Week, month, quarter and year overviews, computed on the client from the daily entries. |
| `supabase/migrations/` | Schema and RLS. |
| `scripts/gen-icons.mjs` | Regenerates the app icons from the cover art (`pnpm gen:icons`). |

### Behaviour worth knowing

- **Pencil writes, fingers turn.** Only `pointerType === 'pen'` draws (Shift plus mouse drag on a computer). A stylus `touchstart` on the canvas is stopped so page-flip never sees the Pencil; finger touches fall through and turn pages or peel notes.
- **Days are virtual.** The book has a page for every day from 1 October 2026 to today, but a `journal_days` row is only written once something on that day changes.
- **Ink format.** `journal_days.strokes` is an array of `{ tool: 'pen' | 'hl', color, points: [[x, y, pressure], ...] }`, with x and y normalised to 0..1 of the writing area so pages redraw at any size. Bare `[[x, y, p], ...]` arrays from the spec are read as navy pen strokes.
- **Ordering.** Checklist items use a fractional `sort`, so a reorder updates one row.
- **Reduced motion.** With `prefers-reduced-motion`, the book opens and closes with a short fade and the peel becomes a fade.

## Status against the spec's milestones

| Milestone | State |
|---|---|
| M0 Scaffold | Done: PWA manifest and service worker, Supabase client, data layer, Google sign-in, migrations, Vercel config. |
| M1 Library and journal pages | Done. |
| M2 Pencil ink | Done: pressure pen, highlighter, stroke eraser, lasso select (move and delete), three colours, per-page undo and redo. Needs a check on a real iPad with a Pencil. |
| M3 Book animations | Done, ported from the prototype's timings, skippable by tapping. |
| M4 Planner | Done: all five horizons, Keep-style lists with drag reorder, peel, left index tabs, pickers, new long-term topics. |
| M5 Overviews | Done, with tap-a-day links back into the journal. |
| M6 Polish | Partly: JSON export (⋯ menu), dark mode for the chrome, persistent storage request, save retry when offline. Still to do: a local-first Dexie cache so the app opens and edits fully offline, and the habit-list editor. |

Still undecided in the spec (section 13): pinch-to-zoom between the journal and overviews, the habit and goal-topic editing screens, the year-tab window (currently two years either side of now plus any year with notes), and whether the journal's month pill should read "Overview".
