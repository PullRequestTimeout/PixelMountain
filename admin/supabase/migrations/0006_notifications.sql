-- The list behind the bell. Each is kept here whether or not it reached a device
create table public.notifications (
	id uuid primary key default gen_random_uuid(),
	-- Stops the same thing being listed twice
	key text not null unique,
	-- They name clients, so they go when the client does
	client_id uuid references public.clients on delete cascade,
	title text not null,
	body text not null default '',
	-- The page it opens
	url text not null check (url like '/%'),
	created_at timestamptz not null default now(),
	seen_at timestamptz
);
create index on public.notifications (created_at desc);
create index on public.notifications (client_id);

alter table public.notifications enable row level security;
alter table public.notifications force row level security;
revoke all on public.notifications from anon, authenticated;
grant select, insert, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;
create policy owner_only on public.notifications for all to authenticated
	using ((select private.is_owner())) with check ((select private.is_owner()));
