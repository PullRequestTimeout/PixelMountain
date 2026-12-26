-- Phase 1: clients, projects, client forms, the credentials vault and push.
--
-- Access: every table has row-level security and only the owner, signed in with two-factor (aal2),
-- can read or write. Nothing is granted to `anon`. Client form links, webhooks and jobs go through
-- server code that uses the service role.

create schema if not exists private;
revoke all on schema private from public;

-- The one account allowed in. Add it once with: insert into private.owner (user_id) values ('…');
create table private.owner (
	id boolean primary key default true check (id),
	user_id uuid not null unique
);
-- No policies, so only is_owner() below and the postgres role can read it
alter table private.owner enable row level security;

create function private.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$
	select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
		and exists (select 1 from private.owner where user_id = (select auth.uid()));
$$;
revoke all on function private.is_owner() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_owner() to authenticated;

create type public.project_stage as enum
	('intake', 'building', 'review', 'launching', 'live', 'paused', 'closed');
create type public.item_priority as enum ('start', 'launch', 'nice');
create type public.item_status as enum ('needed', 'asked', 'received', 'stand_in', 'done', 'not_needed');
create type public.waiting_on as enum ('client', 'me');
create type public.request_status as enum ('draft', 'queued', 'sent', 'started', 'done', 'cancelled');

create table public.clients (
	id uuid primary key default gen_random_uuid(),
	name text not null check (length(name) between 1 and 200),
	notes text not null default '',
	reminders_paused_until timestamptz,
	last_heard_at timestamptz,
	last_auto_message_at timestamptz,
	created_at timestamptz not null default now()
);

create table public.contacts (
	id uuid primary key default gen_random_uuid(),
	client_id uuid not null references public.clients on delete cascade,
	name text not null check (length(name) between 1 and 200),
	email text check (length(email) <= 320),
	phone text check (length(phone) <= 40),
	is_main boolean not null default false,
	created_at timestamptz not null default now()
);
create unique index contacts_one_main on public.contacts (client_id) where is_main;

create table public.projects (
	id uuid primary key default gen_random_uuid(),
	client_id uuid not null references public.clients on delete cascade,
	name text not null check (length(name) between 1 and 200),
	package text,
	stage public.project_stage not null default 'intake',
	launch_on date,
	-- What's already known, used to prefill questions so clients confirm instead of write
	known jsonb not null default '{}',
	notes text not null default '',
	created_at timestamptz not null default now()
);

create table public.form_requests (
	id uuid primary key default gen_random_uuid(),
	project_id uuid not null references public.projects on delete cascade,
	contact_id uuid references public.contacts on delete set null,
	title text not null,
	-- A copy of the questions as sent, so editing a template never changes a live form
	questions jsonb not null check (jsonb_typeof(questions) = 'array'),
	position integer not null default 0,
	status public.request_status not null default 'draft',
	-- SHA-256 of the link's token. The token itself is never stored
	token_hash text unique check (token_hash ~ '^[0-9a-f]{64}$'),
	expires_at timestamptz,
	sent_at timestamptz,
	due_on date,
	reminders_sent integer not null default 0,
	last_reminder_at timestamptz,
	completed_at timestamptz,
	created_at timestamptz not null default now()
);

create table public.project_items (
	id uuid primary key default gen_random_uuid(),
	project_id uuid not null references public.projects on delete cascade,
	request_id uuid references public.form_requests on delete set null,
	key text not null,
	label text not null,
	priority public.item_priority not null default 'launch',
	status public.item_status not null default 'needed',
	waiting_on public.waiting_on not null default 'client',
	unique (project_id, key)
);

create table public.form_answers (
	request_id uuid not null references public.form_requests on delete cascade,
	question_id text not null,
	value jsonb,
	skipped boolean not null default false,
	updated_at timestamptz not null default now(),
	primary key (request_id, question_id)
);

create table public.files (
	id uuid primary key default gen_random_uuid(),
	project_id uuid not null references public.projects on delete cascade,
	request_id uuid references public.form_requests on delete set null,
	question_id text,
	path text not null unique,
	name text not null,
	type text not null,
	size bigint not null check (size > 0),
	created_at timestamptz not null default now()
);

create table public.activity (
	id bigint generated always as identity primary key,
	client_id uuid references public.clients on delete cascade,
	project_id uuid references public.projects on delete cascade,
	kind text not null,
	detail jsonb not null default '{}',
	created_at timestamptz not null default now()
);

-- Vault. The key's passphrase is never sent here, so nothing in these tables can be read alone
create table public.vault_key (
	id boolean primary key default true check (id),
	recipient text not null check (recipient like 'age1%'),
	wrapped_identity text not null check (wrapped_identity like '-----BEGIN AGE ENCRYPTED FILE-----%'),
	created_at timestamptz not null default now()
);

create table public.credentials (
	id uuid primary key default gen_random_uuid(),
	project_id uuid not null references public.projects on delete cascade,
	request_id uuid references public.form_requests on delete set null,
	label text not null,
	-- Refuses anything that isn't age ciphertext, so readable text can't be saved by mistake
	ciphertext text not null check (
		ciphertext like '-----BEGIN AGE ENCRYPTED FILE-----%' and length(ciphertext) < 20000
	),
	created_at timestamptz not null default now(),
	expires_at timestamptz not null default now() + interval '30 days',
	check (expires_at <= created_at + interval '30 days')
);

create table public.push_subscriptions (
	id uuid primary key default gen_random_uuid(),
	endpoint text not null unique check (endpoint like 'https://%'),
	keys jsonb not null,
	device text not null default '',
	created_at timestamptz not null default now()
);

-- One row per thing a job has done. The unique key stops a second run from sending it again
create table public.jobs (
	key text primary key,
	created_at timestamptz not null default now()
);

create index on public.projects (client_id);
create index on public.form_requests (project_id, position);
create index on public.form_requests (status) where status in ('sent', 'started');
create index on public.activity (client_id, created_at desc);
create index on public.credentials (expires_at);

do $$
declare t text;
begin
	foreach t in array array[
		'clients', 'contacts', 'projects', 'form_requests', 'project_items', 'form_answers', 'files',
		'activity', 'vault_key', 'credentials', 'push_subscriptions', 'jobs'
	] loop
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

-- The log can be added to and read, but not rewritten
revoke update, delete on public.activity from authenticated;
