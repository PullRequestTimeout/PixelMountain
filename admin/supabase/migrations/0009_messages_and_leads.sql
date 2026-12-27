-- Check-ins, leads and outreach. Every message waits here until Jacob sends or skips it

alter table public.contacts drop constraint contacts_unsubscribed_check;
alter table public.contacts add constraint contacts_unsubscribed_check
	check (unsubscribed <@ array['reminders', 'questions', 'updates', 'follow_ups', 'all']);

-- When Jacob last emailed them himself, seen in his Sent folder
alter table public.clients add column last_contacted_at timestamptz;

-- When it went live, or a shoot was wrapped up. Cleared if it's opened again
alter table public.projects add column finished_at timestamptz;
update public.projects p set finished_at = (
	select max(a.created_at) from public.activity a
	where a.project_id = p.id and a.kind = 'stage'
		and a.detail ->> 'to' in ('live', 'managed', 'closed')
		and a.detail ->> 'from' in ('intake', 'building', 'review', 'launching')
) where p.stage in ('live', 'managed', 'closed');

create table public.leads (
	id uuid primary key default gen_random_uuid(),
	business text not null default '' check (length(business) <= 200),
	name text not null check (length(name) between 1 and 200),
	email text check (length(email) <= 320),
	phone text check (length(phone) <= 40),
	stage text not null default 'new' check (stage in ('new', 'contacted', 'talking', 'won', 'lost')),
	-- Why Canada's anti-spam law allows an email, since when, and where the address came from
	basis text not null check (basis in ('asked', 'published', 'gave', 'referral', 'client')),
	basis_on date not null,
	found text not null default '' check (length(found) <= 500),
	referrer text not null default '' check (length(referrer) <= 200),
	-- What they wrote in the contact form
	message text not null default '' check (length(message) <= 10000),
	notes text not null default '' check (length(notes) <= 20000),
	follow_up_on date,
	last_reply_at timestamptz,
	-- Who they became
	client_id uuid references public.clients on delete set null,
	created_at timestamptz not null default now()
);
create index on public.leads (stage);
create index on public.leads (client_id);

create table public.messages (
	id uuid primary key default gen_random_uuid(),
	kind text not null
		check (kind in ('check_in', 'launched', 'testimonial', 'rebook', 'outreach')),
	-- Stops the same thing being suggested twice
	key text not null unique,
	client_id uuid references public.clients on delete cascade,
	project_id uuid references public.projects on delete cascade,
	contact_id uuid references public.contacts on delete cascade,
	lead_id uuid references public.leads on delete cascade,
	-- "approved" goes out at the next hourly check inside business hours
	status text not null default 'draft' check (status in ('draft', 'approved', 'sent', 'skipped')),
	subject text not null check (length(subject) between 1 and 200),
	body text not null check (length(body) between 1 and 5000),
	-- When it was sent or skipped
	done_at timestamptz,
	-- The email's own id, so a follow-up lands in the same conversation
	mail_id text,
	created_at timestamptz not null default now(),
	check ((client_id is null) <> (lead_id is null))
);
create index on public.messages (status);
create index on public.messages (client_id);
create index on public.messages (project_id);
create index on public.messages (contact_id);
create index on public.messages (lead_id);

-- Jacob's own wording, in place of what's in src/lib/templates.ts
create table public.email_templates (
	key text primary key,
	subject text not null check (length(subject) between 1 and 200),
	body text not null check (length(body) between 1 and 5000)
);

-- Addresses that must never get outreach again. Kept after the lead is deleted
create table public.suppressions (
	email text primary key check (email = lower(email) and length(email) <= 320),
	-- False if Jacob only deleted a lead he'd emailed, whose unsubscribe link has to go on working
	asked boolean not null default true,
	created_at timestamptz not null default now()
);

-- Someone who unsubscribed as a lead starts out unsubscribed if they're added as a contact
create function private.keep_unsubscribed() returns trigger
language plpgsql set search_path = ''
as $$
begin
	if exists (select 1 from public.suppressions where asked and email = lower(new.email)) then
		new.unsubscribed := array['all'];
	end if;
	return new;
end $$;
revoke all on function private.keep_unsubscribed() from public;
create trigger keep_unsubscribed before insert on public.contacts
	for each row execute function private.keep_unsubscribed();
-- Only a new address: saving the same one keeps what they've chosen since
create trigger keep_unsubscribed_on_change before update of email on public.contacts
	for each row when (lower(new.email) is distinct from lower(old.email))
	execute function private.keep_unsubscribed();

do $$
declare t text;
begin
	foreach t in array array['leads', 'messages', 'email_templates', 'suppressions'] loop
		execute format('alter table public.%I enable row level security', t);
		execute format('alter table public.%I force row level security', t);
		execute format('revoke all on public.%I from anon, authenticated', t);
		execute format('grant select, insert, update, delete on public.%I to authenticated', t);
		execute format('grant all on public.%I to service_role', t);
		execute format(
			'create policy owner_only on public.%I for all to authenticated
			 using ((select private.is_owner())) with check ((select private.is_owner()))', t);
	end loop;
end $$;
