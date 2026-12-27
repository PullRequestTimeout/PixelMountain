-- The kinds of email each person has turned off, or "all", which also covers kinds added later
alter table public.contacts
	add column if not exists unsubscribed text[] not null default '{}'
		check (unsubscribed <@ array['reminders', 'questions', 'all']);
