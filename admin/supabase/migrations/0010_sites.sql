-- The websites Jacob looks after: whether they're up, how fast they are, routine security checks and
-- monthly reports. Nothing is checked until he adds a site

create table public.sites (
	id uuid primary key default gen_random_uuid(),
	-- Empty for his own
	client_id uuid references public.clients on delete cascade,
	-- Only the address of the home page, like https://example.com
	url text not null unique check (url ~ '^https://[a-z0-9.-]+$' and length(url) <= 300),
	-- "owner/name" on GitHub, to read its package-lock.json
	repo text not null default '' check (repo = '' or (repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$' and length(repo) <= 200)),
	active boolean not null default true,
	send_reports boolean not null default false,
	checked_at timestamptz,
	-- Failed checks in a row, since when, and why the last one failed
	fails integer not null default 0,
	down_since timestamptz,
	problem text not null default '' check (length(problem) <= 300),
	certificate_expires_at timestamptz,
	packages_checked_at timestamptz,
	-- Serious vulnerabilities he's been told about, so each is only announced once
	known_vulnerabilities text[] not null default '{}',
	created_at timestamptz not null default now()
);
create index on public.sites (client_id);

-- One row a day instead of one for each check
create table public.site_days (
	site_id uuid not null references public.sites on delete cascade,
	day date not null,
	checks integer not null default 0,
	failures integer not null default 0,
	primary key (site_id, day)
);

create table public.outages (
	id uuid primary key default gen_random_uuid(),
	site_id uuid not null references public.sites on delete cascade,
	started_at timestamptz not null,
	ended_at timestamptz,
	problem text not null default '' check (length(problem) <= 300)
);
create index on public.outages (site_id, started_at);
-- One at a time
create unique index outages_open on public.outages (site_id) where ended_at is null;

-- Google's PageSpeed score on phones, out of 100
create table public.site_speeds (
	site_id uuid not null references public.sites on delete cascade,
	month date not null check (extract(day from month) = 1),
	score integer not null check (score between 0 and 100),
	primary key (site_id, month)
);

create table public.security_checks (
	id uuid primary key default gen_random_uuid(),
	site_id uuid not null references public.sites on delete cascade,
	results jsonb not null check (jsonb_typeof(results) = 'array'),
	-- The parts only Jacob can check, once he's ticked them
	by_hand text[] not null default '{}',
	created_at timestamptz not null default now()
);
create index on public.security_checks (site_id, created_at);

create table public.reports (
	id uuid primary key default gen_random_uuid(),
	site_id uuid not null references public.sites on delete cascade,
	month date not null check (extract(day from month) = 1),
	-- What the client sees, as it was then
	content jsonb not null check (jsonb_typeof(content) = 'object'),
	created_at timestamptz not null default now(),
	unique (site_id, month)
);

alter table public.messages drop constraint messages_kind_check;
alter table public.messages add constraint messages_kind_check
	check (kind in ('check_in', 'launched', 'testimonial', 'rebook', 'outreach', 'report'));
alter table public.messages add column report_id uuid references public.reports on delete cascade;
create index on public.messages (report_id);

-- Counts one check, so two at once can't lose each other's
create function public.count_site_check(site uuid, on_day date, worked boolean) returns void
language sql set search_path = ''
as $$
	insert into public.site_days as d (site_id, day, checks, failures)
	values (site, on_day, 1, case when worked then 0 else 1 end)
	on conflict (site_id, day) do update
		set checks = d.checks + 1, failures = d.failures + excluded.failures;
$$;
revoke all on function public.count_site_check(uuid, date, boolean) from public, anon, authenticated;
grant execute on function public.count_site_check(uuid, date, boolean) to service_role;

do $$
declare t text;
begin
	foreach t in array array['sites', 'site_days', 'outages', 'site_speeds', 'security_checks', 'reports'] loop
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
