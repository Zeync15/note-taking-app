-- Add a fifth mood: 4 = sick (sneezing face).
alter table journal_days drop constraint journal_days_mood_check;
alter table journal_days add constraint journal_days_mood_check check (mood between 0 and 4);
