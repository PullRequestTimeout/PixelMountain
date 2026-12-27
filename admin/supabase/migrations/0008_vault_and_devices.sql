-- Client logins: which question each one answers, so sending it again replaces it
alter table public.credentials add column if not exists question_id text;
create unique index if not exists credentials_one_each
	on public.credentials (request_id, question_id);

-- An email to this address bounced, or was marked as spam. Cleared when the contact is saved
alter table public.contacts
	add column if not exists email_failed text check (email_failed in ('bounced', 'spam'));

-- Browsers Jacob has signed in on, so a new one can be pointed out. Holds a hash of its cookie
create table public.devices (
	hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
	created_at timestamptz not null default now(),
	last_used_at timestamptz not null default now()
);
alter table public.devices enable row level security;
alter table public.devices force row level security;
revoke all on public.devices from anon, authenticated;
grant select, insert, update, delete on public.devices to authenticated;
grant all on public.devices to service_role;
create policy owner_only on public.devices for all to authenticated
	using ((select private.is_owner())) with check ((select private.is_owner()));
