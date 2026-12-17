-- Tageslimit für den KI-Coach, damit niemand unbegrenzt KI-Kosten verursachen kann.
-- Nur die Coach-Funktion (Service-Rolle) schreibt hier. Nutzer dürfen nur ihre eigene Zählung lesen.

create table public.coach_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (user_id, day)
);

alter table public.coach_usage enable row level security;
create policy "read own usage" on public.coach_usage for select using (auth.uid() = user_id);

-- Zählt eine Nachricht und gibt false zurück, wenn das Limit erreicht ist.
create function public.coach_take_message(p_user uuid, p_limit int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count int;
begin
  insert into public.coach_usage (user_id, day, count)
  values (p_user, current_date, 1)
  on conflict (user_id, day) do update set count = public.coach_usage.count + 1
  where public.coach_usage.count < p_limit
  returning count into new_count;
  return new_count is not null;
end;
$$;

-- Nur die Service-Rolle darf zählen, nicht die App.
revoke all on function public.coach_take_message(uuid, int) from public, anon, authenticated;
grant execute on function public.coach_take_message(uuid, int) to service_role;
