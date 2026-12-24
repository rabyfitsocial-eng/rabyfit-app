-- Tageslimits für die Foto-Erkennung beim Essen: pro Nutzer und für alle zusammen, damit die KI-Kosten gedeckelt sind.
-- Gespeichert wird nur eine Zahl pro Tag, keine Fotos und keine Ergebnisse.

create table public.meal_photo_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (user_id, day)
);
create index meal_photo_usage_day on public.meal_photo_usage (day);

alter table public.meal_photo_usage enable row level security;
create policy "read own usage" on public.meal_photo_usage for select using (auth.uid() = user_id);

-- Zählt ein Foto und gibt false zurück, wenn eines der beiden Limits erreicht ist.
create function public.meal_photo_take(p_user uuid, p_limit int, p_total int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  mine int;
  everyone int;
begin
  -- Nacheinander zählen, sonst könnten gleichzeitige Anfragen das Gesamtlimit überschreiten
  perform pg_advisory_xact_lock(hashtext('meal_photo_take'));
  select coalesce(sum(count), 0), coalesce(sum(count) filter (where user_id = p_user), 0)
    into everyone, mine
    from public.meal_photo_usage where day = current_date;
  if mine >= p_limit or everyone >= p_total then
    return false;
  end if;
  insert into public.meal_photo_usage (user_id, day, count)
  values (p_user, current_date, 1)
  on conflict (user_id, day) do update set count = public.meal_photo_usage.count + 1;
  return true;
end;
$$;

-- Nur die Service-Rolle darf zählen, nicht die App.
revoke all on function public.meal_photo_take(uuid, int, int) from public, anon, authenticated;
grant execute on function public.meal_photo_take(uuid, int, int) to service_role;
