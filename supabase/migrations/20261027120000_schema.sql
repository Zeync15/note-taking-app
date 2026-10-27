-- ─────────────────────────────────────────────────────────────────────────────
-- Ze Yen Notebook schema (docs/SPEC.md section 8).
-- Every table carries user_id = auth.uid(); RLS is the security boundary
-- because the anon key ships in the client.
-- ─────────────────────────────────────────────────────────────────────────────

create table habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  icon text not null,            -- asset key, e.g. 'habit-water'
  sort int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table journal_days (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  mood smallint check (mood between 0 and 3),   -- 0 happy, 1 meh, 2 sad, 3 angry, null = not logged
  habits_done uuid[] not null default '{}',     -- habit ids done that day
  -- [{ "tool": "pen" | "hl", "color": "#1E2B4A", "points": [[x, y, p], ...] }, ...]
  -- x and y normalised 0..1 of the writing area, rounded to 4 decimals
  strokes jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table user_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  paper_style text not null default 'lined' check (paper_style in ('lined','grid','dotted','blank'))
);

create type horizon as enum ('week','month','quarter','year','long');

create table goal_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,           -- e.g. 'Home & coffee'
  short_label text not null,     -- tab text, e.g. 'Home'
  sort int not null default 0
);

create table notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  horizon horizon not null,
  period_key text not null,      -- 'w-2026-10-19' (Monday), 'm-2026-10', 'q-2026-4', 'y-2026', 'l-<topic id>'
  title text,                    -- null = use the period name
  completed_expanded boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (user_id, horizon, period_key)
);

create table note_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  note_id uuid not null references notes on delete cascade,
  text text not null,
  done boolean not null default false,
  sort double precision not null,  -- fractional ordering so a move updates one row
  updated_at timestamptz not null default now()
);

create index note_items_note_id on note_items (note_id);

-- Row Level Security ----------------------------------------------------------
alter table habits        enable row level security;
alter table journal_days  enable row level security;
alter table user_settings enable row level security;
alter table goal_topics   enable row level security;
alter table notes         enable row level security;
alter table note_items    enable row level security;

create policy habits_select on habits for select using (user_id = auth.uid());
create policy habits_insert on habits for insert with check (user_id = auth.uid());
create policy habits_update on habits for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy habits_delete on habits for delete using (user_id = auth.uid());

create policy journal_days_select on journal_days for select using (user_id = auth.uid());
create policy journal_days_insert on journal_days for insert with check (user_id = auth.uid());
create policy journal_days_update on journal_days for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy journal_days_delete on journal_days for delete using (user_id = auth.uid());

create policy user_settings_select on user_settings for select using (user_id = auth.uid());
create policy user_settings_insert on user_settings for insert with check (user_id = auth.uid());
create policy user_settings_update on user_settings for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy user_settings_delete on user_settings for delete using (user_id = auth.uid());

create policy goal_topics_select on goal_topics for select using (user_id = auth.uid());
create policy goal_topics_insert on goal_topics for insert with check (user_id = auth.uid());
create policy goal_topics_update on goal_topics for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy goal_topics_delete on goal_topics for delete using (user_id = auth.uid());

create policy notes_select on notes for select using (user_id = auth.uid());
create policy notes_insert on notes for insert with check (user_id = auth.uid());
create policy notes_update on notes for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notes_delete on notes for delete using (user_id = auth.uid());

create policy note_items_select on note_items for select using (user_id = auth.uid());
create policy note_items_insert on note_items for insert with check (user_id = auth.uid());
create policy note_items_update on note_items for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy note_items_delete on note_items for delete using (user_id = auth.uid());
