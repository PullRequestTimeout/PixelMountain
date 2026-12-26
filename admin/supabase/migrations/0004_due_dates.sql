-- When something on a project's list is due, for Today. Only Jacob sees it
alter table public.project_items add column if not exists due_on date;
