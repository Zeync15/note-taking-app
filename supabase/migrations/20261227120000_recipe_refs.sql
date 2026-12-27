-- A recipe's Reference section (27 December 2026): where it came from, one line each. A website is kept as it was
-- typed and shown as a link; anything else is plain words. Apply before deploying the app that reads it.
alter table recipes add column refs jsonb not null default '[]';   -- ["https://www.youtube.com/watch?v=…", ...]
