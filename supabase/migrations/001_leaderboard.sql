create table if not exists public.lap_times (
  id bigint generated always as identity primary key,
  player text not null check (char_length(player) between 1 and 24),
  track text not null,
  car text not null default 'zr1',
  lap_ms integer not null check (lap_ms between 10000 and 3600000),
  drift_score integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists lap_times_track_ms on public.lap_times (track, lap_ms);
alter table public.lap_times enable row level security;
create policy "read all" on public.lap_times for select using (true);
create policy "insert anon" on public.lap_times for insert with check (true);
