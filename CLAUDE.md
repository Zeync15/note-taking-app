# Ze Yen Notebook

A personal, single-user note-taking app for iPad, built as a PWA (installed to the iPad home screen from Safari; there is no Mac, so no native build). It has two notebooks: a **Daily journal** that looks and turns like a real book, and a **Weekly To Do** planner made of sticky notes that peel off a pad.

The full product spec is in `design/SPEC.md`. Read it before starting any milestone. Fix lists from iPad testing are in `design/FIXES-01.md` and `design/FIXES-02.md`; apply them in order. A working single-file prototype of the Library, the journal (page flip, Pencil ink, open and close animations) and the sticky-note planner (peel, lists) is in `design/prototype/notebook-prototype.html`; port behaviour and timings from it rather than reinventing them.

`design/` is what the app should be; `ui-audit/` checks whether it is. **The design canvas wins.** The live canvas (https://claude.ai/artifact/3pyWR65Fp9sbrtQiYrhYrq) has a board for every screen at every size the app supports, and the code follows those boards. Any change that is visible on screen is drawn on the canvas first and shown to the owner, then built to match. Never put screenshots of the app on the canvas: its boards are designs, not copies of the product. Where the canvas and anything else in `design/` or the code disagree, the canvas wins and the others are brought into line. `design/LAYOUTS.md` records where things sit on each screen on the owner's iPhone 17 (402 × 874, upright only) and iPad 11 (820 × 1180, upright and sideways). The iPhone held sideways is not a layout this app is meant for: do not design, audit or fix for it. Any change that moves, resizes or hides something on screen updates that file in the same pull request, and a fixed audit finding replaces its "Not right yet" line there with the new rule. `design/canvas/` is a dated copy of the design canvas's Design and Old designs boards (not the Proposed changes boards, apart from files a Design board mounts), for reading only; never edit it by hand, and re-copy it from the link in its README when the canvas changes.

## Stack

React 19, Vite, TypeScript, React Router 7, Tailwind CSS 4 (no component library, and specifically no Ant Design). `vite-plugin-pwa` for the manifest and service worker. Supabase for auth (Google sign-in only) and Postgres, called directly from the client with Row Level Security as the security boundary. Deployed on Vercel. Package manager is pnpm.

Page turning uses `page-flip` (StPageFlip, 2.0.7) through `react-pageflip`, or the vanilla library directly if the React wrapper gets in the way. Ink uses Pointer Events plus `perfect-freehand`. Mood and habit icons are Noto Emoji SVGs in `public/assets/emoji/` (Apache 2.0), plus one custom dumbbell icon.

## Conventions (mirrors the owner's other project, github.com/Zeync15/financial-app)

Pages never call supabase-js directly; they go through a small data layer in `src/lib/api.ts`. Every table has a `user_id uuid` column defaulting to `auth.uid()` and an RLS policy of `user_id = auth.uid()`, so the anon key can live in the client. Schema changes go in `supabase/migrations/` as SQL files. Keep the README accurate when the architecture changes.

## Rules that matter

Build the smallest version that works first, then extend; the milestones in `design/SPEC.md` are in order. The target device is an iPad in landscape and portrait, used with fingers and an Apple Pencil, so every tap target is at least 44 by 44 px. Apple Pencil only ever writes; fingers only ever turn pages or peel notes (check `PointerEvent.pointerType === 'pen'` and `Touch.touchType === 'stylus'`). Respect `prefers-reduced-motion` by replacing the long animations with a short fade. Never ship test-only controls such as "Reset test".

## Commands

`pnpm install`, `pnpm dev`, `pnpm build`, `pnpm preview`. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

`pnpm ui-audit` screenshots every screen at phone, iPad and desktop sizes and builds `ui-audit/report/index.html`. It is not required before a pull request (decided 16 November 2026): run it only when the owner asks. Findings are recorded in `ui-audit/findings.json`, each with a dated `history`. Never edit a finding's status by hand: the owner decides in `pnpm ui-audit:review`, and a fix is recorded with `pnpm ui-audit:mark <id> fixed --note="what the rerun showed"` after the fix is committed and before its pull request is opened, followed by a full `pnpm ui-audit` for the after pictures; commit that record on the same branch so the pull request is complete when it opens. One pull request per round of fixes: never add to it, or follow it with another, after it is merged. Whether a fix is merged is not stored; the report works it out from git each time it is built and shows merged fixes on its Done tab. The owner's `feedback` on a finding wins over its `suggestedFix`. See "UI audit" in the README.

## Git

Never commit or push to `main`. Work on a feature branch (`feature/…` or `fix/…`), push it and open a pull request; the owner merges it, never you. Commit, push and open PRs only when asked. Never mention Claude, Claude Code or Anthropic in commit messages, branch names, PR titles or PR descriptions (no co-author trailer, no "generated with" line).
