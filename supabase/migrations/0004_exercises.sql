-- Übungsbibliothek in der Datenbank (vorbereitet für Tausende Übungen).
-- Alle dürfen lesen, aber nur freigegebene Übungen. Schreiben geht nur über das Supabase-Dashboard
-- bzw. den service_role-Zugang (nie in der App). Die App speichert die Liste auf dem Handy und
-- nutzt ohne Verbindung die eingebauten 59 Übungen.

create table public.exercises (
  id text primary key,
  status text not null default 'entwurf'
    check (status in ('entwurf', 'in_pruefung', 'freigegeben', 'deaktiviert', 'veraltet')),
  parent_id text references public.exercises (id),
  pattern text not null,
  equipment text[] not null default '{}',
  primary_muscles text[] not null default '{}',
  secondary_muscles text[] not null default '{}',
  level text not null check (level in ('beginner', 'intermediate', 'advanced')),
  goals text[] not null default '{}',
  locations text[] not null default '{}',
  timed boolean not null default false,
  per_side boolean not null default false,
  -- Texte je Sprache: {"de": {"name": "...", "synonyms": [], "cues": [], "mistakes": []}, "en": {...}}
  texts jsonb not null default '{}',
  -- Medien je Ansicht (Pfade im Speicher): {"front": "...", "side": "...", "back": "..."}
  media jsonb not null default '{}',
  alternatives text[] not null default '{}',
  -- Kamera-Regel (Vision), nur wenn fachlich freigegeben
  vision_spec jsonb,
  -- Wer hat geprüft und wann (fachliche Freigabe)
  reviewed_by text,
  reviewed_at timestamptz,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

-- Für „nur Änderungen seit dem letzten Abgleich“ und schnelle Filter
create index exercises_updated_at on public.exercises (updated_at);
create index exercises_primary_muscles on public.exercises using gin (primary_muscles);
create index exercises_pattern on public.exercises (pattern);

create function public.exercises_touch() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.version := coalesce(old.version, 0) + 1;
  return new;
end;
$$;
create trigger exercises_touch before update on public.exercises for each row execute function public.exercises_touch();

alter table public.exercises enable row level security;

-- Lesen: nur freigegebene (und deaktivierte/veraltete, damit die App sie vom Handy entfernen kann)
create policy "read published exercises" on public.exercises for select
  using (status in ('freigegeben', 'deaktiviert', 'veraltet'));

grant select on public.exercises to anon, authenticated;
