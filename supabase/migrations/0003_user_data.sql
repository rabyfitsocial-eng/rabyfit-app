-- Online-Sicherung der App-Daten. Eine Zeile pro Nutzer, nur für ihn selbst sichtbar (Row Level Security).
-- Gesundheitsangaben (Art. 9 DSGVO) werden NICHT hochgeladen, sie bleiben nur auf dem Handy.

create table public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Profil (ohne Gesundheits-Check), Trainings, Tagesform, Level-Tests, Gewicht
  data jsonb not null,
  -- Stand auf dem Handy beim Hochladen, für "neuester gewinnt"
  client_updated_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

create policy "read own data" on public.user_data for select using (auth.uid() = user_id);
create policy "insert own data" on public.user_data for insert with check (auth.uid() = user_id);
create policy "update own data" on public.user_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own data" on public.user_data for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.user_data to authenticated;

-- Konto löschen direkt aus der App: löscht den eigenen Login.
-- Alle Tabellen hängen per "on delete cascade" daran, damit ist alles weg.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
