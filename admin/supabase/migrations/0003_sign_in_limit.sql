-- Limits tries at the password and the code. Only server code using the service role can count them.

create table private.attempts (
	key text primary key,
	tries integer not null,
	since timestamptz not null
);
-- No policies, as for private.owner
alter table private.attempts enable row level security;

-- Counts a try, and says whether it's allowed: at most `most` in the `minutes` after the first one
create function public.count_attempt(for_key text, most integer, minutes integer) returns boolean
language sql volatile security definer set search_path = ''
as $$
	-- Keys can hold an IP address, so they aren't kept
	delete from private.attempts where since < now() - interval '1 day';
	insert into private.attempts as a (key, tries, since) values (for_key, 1, now())
	on conflict (key) do update set
		tries = case when a.since <= now() - make_interval(mins => minutes) then 1 else a.tries + 1 end,
		since = case when a.since <= now() - make_interval(mins => minutes) then now() else a.since end
	returning tries <= most;
$$;

-- After a success, so earlier typos don't count against the next sign-in
create function public.clear_attempts(for_key text) returns void
language sql volatile security definer set search_path = ''
as $$ delete from private.attempts where key = for_key; $$;

-- Supabase lets every role run new functions in `public` unless told otherwise
revoke all on function public.count_attempt(text, integer, integer) from public, anon, authenticated;
revoke all on function public.clear_attempts(text) from public, anon, authenticated;
grant execute on function public.count_attempt(text, integer, integer) to service_role;
grant execute on function public.clear_attempts(text) to service_role;
