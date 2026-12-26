-- For launched sites that Jacob looks after every month
alter type public.project_stage add value if not exists 'managed' after 'live';
