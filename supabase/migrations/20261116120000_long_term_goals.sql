-- Long term goals become their own notebook (16 November 2026). A goal is still a goal_topics row,
-- and its items still live on that goal's 'l-<goal id>' note, so nothing written so far moves.
-- New: a goal is shown as a checklist or as a path of steps, it remembers when it was started,
-- and an item remembers when it was ticked off (turning a checklist into steps puts the done
-- items first, in the order they were ticked).

alter table goal_topics
  add column kind text not null default 'list' check (kind in ('list', 'steps')),
  add column created_at timestamptz not null default now();

alter table note_items
  add column done_at timestamptz;
