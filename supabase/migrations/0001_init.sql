-- Grundschema für RABYFIT (Supabase, Region EU wählen!).
-- Jede Tabelle ist per Row Level Security nur für den eigenen Nutzer lesbar/schreibbar.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  goal text not null,
  level text not null,
  days_per_week int not null check (days_per_week between 1 and 7),
  location text not null,
  equipment text[] not null default '{}',
  age int,
  weight_kg numeric(5,1),
  height_cm numeric(5,1),
  sex text,
  sport text not null default 'none',
  position text,
  language text not null default 'de',
  health_consent_at timestamptz, -- Einwilligung Art. 9 DSGVO
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  data jsonb not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_id text not null,
  performed_at timestamptz not null default now(),
  duration_min int,
  exercises jsonb not null
);

create table public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5,1),
  unique (user_id, measured_on)
);

alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.workout_logs enable row level security;
alter table public.body_metrics enable row level security;

create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own plans" on public.plans for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own logs" on public.workout_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own metrics" on public.body_metrics for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
