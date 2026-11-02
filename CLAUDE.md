# Ze Yen Notebook

A personal, single-user note-taking app for iPad, built as a PWA (installed to the iPad home screen from Safari; there is no Mac, so no native build). It has two notebooks: a **Daily journal** that looks and turns like a real book, and a **Weekly To Do** planner made of sticky notes that peel off a pad.

The full product spec is in `docs/SPEC.md`. Read it before starting any milestone. Fix lists from iPad testing are in `docs/FIXES-01.md` and `docs/FIXES-02.md`; apply them in order. A working single-file prototype of the Library, the journal (page flip, Pencil ink, open and close animations) and the sticky-note planner (peel, lists) is in `docs/prototype/notebook-prototype.html`; port behaviour and timings from it rather than reinventing them.

## Stack

React 19, Vite, TypeScript, React Router 7, Tailwind CSS 4 (no component library, and specifically no Ant Design). `vite-plugin-pwa` for the manifest and service worker. Supabase for auth (Google sign-in only) and Postgres, called directly from the client with Row Level Security as the security boundary. Deployed on Vercel. Package manager is pnpm.

Page turning uses `page-flip` (StPageFlip, 2.0.7) through `react-pageflip`, or the vanilla library directly if the React wrapper gets in the way. Ink uses Pointer Events plus `perfect-freehand`. Mood and habit icons are Noto Emoji SVGs in `public/assets/emoji/` (Apache 2.0), plus one custom dumbbell icon.

## Conventions (mirrors the owner's other project, github.com/Zeync15/financial-app)

Pages never call supabase-js directly; they go through a small data layer in `src/lib/api.ts`. Every table has a `user_id uuid` column defaulting to `auth.uid()` and an RLS policy of `user_id = auth.uid()`, so the anon key can live in the client. Schema changes go in `supabase/migrations/` as SQL files. Keep the README accurate when the architecture changes.

## Rules that matter

Build the smallest version that works first, then extend; the milestones in `docs/SPEC.md` are in order. The target device is an iPad in landscape and portrait, used with fingers and an Apple Pencil, so every tap target is at least 44 by 44 px. Apple Pencil only ever writes; fingers only ever turn pages or peel notes (check `PointerEvent.pointerType === 'pen'` and `Touch.touchType === 'stylus'`). Respect `prefers-reduced-motion` by replacing the long animations with a short fade. Never ship test-only controls such as "Reset test".

## Commands

`pnpm install`, `pnpm dev`, `pnpm build`, `pnpm preview`. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

## Git

Never commit or push to `main`. Work on a feature branch (`feature/…` or `fix/…`), push it and open a pull request; the owner merges it, never you. Commit, push and open PRs only when asked. Never mention Claude, Claude Code or Anthropic in commit messages, branch names, PR titles or PR descriptions (no co-author trailer, no "generated with" line).
