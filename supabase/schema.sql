-- Player Profiles Table
create table if not exists player_profiles (
  user_id uuid primary key,
  nickname text not null default 'Mtaani Player',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Game Saves Table
create table if not exists game_saves (
  user_id uuid primary key references player_profiles(user_id) on delete cascade,
  nickname text not null default 'Mtaani Player',
  game_state jsonb not null,
  updated_at timestamptz not null default now()
);

-- Leaderboard Scores Table (added request_fingerprint)
create table if not exists leaderboard_scores (
  id bigserial primary key,
  user_id uuid references player_profiles(user_id) on delete cascade,
  nickname text not null,
  score integer not null,
  month_reached integer not null default 1,
  net_worth integer not null default 0,
  chosen_character text,
  request_fingerprint text, -- Added this column
  created_at timestamptz not null default now()
);

-- Analytics Events Table (added request_fingerprint and payload_hash)
create table if not exists analytics_events (
  id bigserial primary key,
  user_id uuid,
  event_name text not null,
  payload jsonb not null default '{}'::jsonb,
  request_fingerprint text, -- Added this column
  payload_hash text, -- Added this column
  created_at timestamptz not null default now()
);

-- Sponsor Daily Metrics Table
create table if not exists sponsor_daily_metrics (
  metric_date date not null,
  character_key text,
  event_name text not null,
  count_value integer not null default 0,
  primary key (metric_date, character_key, event_name)
);

-- Sponsor Monthly Rollups Table
create table if not exists sponsor_monthly_rollups (
  month_key text not null,
  metric_name text not null,
  metric_value numeric not null default 0,
  primary key (month_key, metric_name)
);

-- Rollup Function
create or replace function public.rollup_sponsor_metrics()
returns void
language sql
as $$
  insert into sponsor_daily_metrics (metric_date, character_key, event_name, count_value)
  select date(created_at), coalesce(payload->>'character', payload->'snapshot'->>'character'), event_name, count(*)::int
  from analytics_events
  group by 1,2,3
  on conflict (metric_date, character_key, event_name)
  do update set count_value = excluded.count_value;

  insert into sponsor_monthly_rollups (month_key, metric_name, metric_value)
  select to_char(created_at, 'YYYY-MM'), event_name, count(*)::numeric
  from analytics_events
  group by 1,2
  on conflict (month_key, metric_name)
  do update set metric_value = excluded.metric_value;
$$;

-- Admin Dashboard View
create or replace view sponsor_admin_dashboard as
select
  to_char(created_at, 'YYYY-MM') as month_key,
  event_name,
  count(*) as total_events,
  count(distinct user_id) as unique_players,
  avg(((payload->'snapshot'->>'net_worth'))::numeric) filter (where payload ? 'snapshot') as avg_net_worth,
  avg(((payload->'snapshot'->>'stress'))::numeric) filter (where payload ? 'snapshot') as avg_stress
from analytics_events
group by 1,2;

-- Indexes
create index if not exists analytics_events_created_at_idx on analytics_events(created_at desc);
create index if not exists analytics_events_event_name_idx on analytics_events(event_name);
create index if not exists analytics_events_user_id_idx on analytics_events(user_id);
create index if not exists idx_analytics_events_request_fingerprint on public.analytics_events(request_fingerprint);
create index if not exists idx_analytics_events_payload_hash on public.analytics_events(payload_hash);
create index if not exists idx_leaderboard_scores_request_fingerprint on public.leaderboard_scores(request_fingerprint);


