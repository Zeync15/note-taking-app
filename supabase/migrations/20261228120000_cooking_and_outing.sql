-- Cooking takes the place of Enough sleep. Archive the habit rather than delete it,
-- so the days it was ticked keep their history; the app adds Cooking itself on its next load.
update habits set archived = true where icon = 'habit-sleep';

-- Travel is now Outing, a meal out or a trip. It is the same habit, so its ticks carry over.
update habits set name = 'Outing' where icon = 'habit-travel';
