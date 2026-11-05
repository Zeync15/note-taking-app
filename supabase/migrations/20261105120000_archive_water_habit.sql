-- The journal no longer tracks water. Archive the habit rather than delete it,
-- so the days it was ticked keep their history.
update habits set archived = true where icon = 'habit-water';
