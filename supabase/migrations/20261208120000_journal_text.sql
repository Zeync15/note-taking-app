-- The iPhone journal is typed with the keyboard (8 December 2026): a day's typed words, kept as plain text.
-- They show on the page's ruled lines under any Pencil ink, on the iPhone and the iPad.
alter table journal_days add column text text not null default '';
