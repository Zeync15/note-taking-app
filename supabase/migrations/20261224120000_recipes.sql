-- Recipes become a fifth notebook (24 December 2026), taking over from the owner's Notion Recipe Book.
-- One row per recipe. Its three lists (ingredients, instructions, tweaks for next time) are kept on the row
-- as arrays of lines, so a recipe saves and loads as one piece.
-- A photo is chosen from Unsplash and is never stored here: Unsplash's rules have the app show each photo
-- straight from Unsplash, so the row keeps only where it is and who to credit.

create table recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default '',
  status text not null default 'try' check (status in ('try', 'tried', 'perfect')),
  rating smallint not null default 0 check (rating between 0 and 5),   -- 0 = not rated
  portion text not null default '',
  cuisine text not null default '',
  ingredients jsonb not null default '[]',   -- ["60ml whiskey", "25ml lemon juice", ...]
  steps jsonb not null default '[]',
  tweaks jsonb not null default '[]',
  -- null, or { "id": Unsplash's photo id, "raw": the photo's base address, "by": the photographer,
  --            "by_url": their Unsplash profile, "color": the photo's main colour }
  photo jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table recipes enable row level security;

create policy recipes_select on recipes for select using (user_id = auth.uid());
create policy recipes_insert on recipes for insert with check (user_id = auth.uid());
create policy recipes_update on recipes for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy recipes_delete on recipes for delete using (user_id = auth.uid());
