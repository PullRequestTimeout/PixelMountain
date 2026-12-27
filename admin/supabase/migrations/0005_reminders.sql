-- Emails and reminders. Reminders only start for forms sent by email, and each waits for Jacob's OK
alter table public.form_requests
	add column if not exists emailed_at timestamptz,
	add column if not exists reminders boolean not null default false,
	-- He said yes outside business hours, so it goes at the next hourly check inside them
	add column if not exists reminder_approved_at timestamptz,
	-- He asked to be asked again later
	add column if not exists reminder_snoozed_at timestamptz;
