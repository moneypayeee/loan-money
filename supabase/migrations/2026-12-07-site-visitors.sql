-- Site visitors analytics table for /admin/visitors and Overview dashboard card
create table if not exists public.site_visitors (
  id           uuid primary key default gen_random_uuid(),
  visitor_id   text not null check (length(trim(visitor_id)) between 4 and 120),
  session_id   text not null check (length(trim(session_id)) between 4 and 120),
  path         text not null check (length(path) between 1 and 500),
  referrer     text not null default '' check (length(referrer) <= 500),
  ref_code     text check (ref_code is null or length(ref_code) <= 40),
  utm_source   text check (utm_source is null or length(utm_source) <= 120),
  utm_medium   text check (utm_medium is null or length(utm_medium) <= 120),
  utm_campaign text check (utm_campaign is null or length(utm_campaign) <= 120),
  device_type  text not null default 'desktop' check (device_type in ('mobile','tablet','desktop')),
  browser      text not null default '' check (length(browser) <= 80),
  os           text not null default '' check (length(os) <= 80),
  screen_size  text not null default '' check (length(screen_size) <= 40),
  country      text not null default '' check (length(country) <= 80),
  region       text not null default '' check (length(region) <= 120),
  city         text not null default '' check (length(city) <= 120),
  ip_hash      text not null default '' check (length(ip_hash) <= 64),
  user_agent   text not null default '' check (length(user_agent) <= 500),
  is_returning boolean not null default false,
  created_at   timestamptz not null default now()
);

create index if not exists site_visitors_created_idx on public.site_visitors(created_at desc);
create index if not exists site_visitors_visitor_idx on public.site_visitors(visitor_id);
create index if not exists site_visitors_path_idx    on public.site_visitors(path);

alter table public.site_visitors enable row level security;
revoke all on public.site_visitors from anon, authenticated;
grant select on public.site_visitors to authenticated;

drop policy if exists "Admins read site visitors" on public.site_visitors;
create policy "Admins read site visitors" on public.site_visitors
  for select to authenticated using (public.is_admin());
