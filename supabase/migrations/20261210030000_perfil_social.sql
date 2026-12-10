-- Perfil social da turma: campos voluntários, visíveis só para colegas aprovados
-- (mesma RLS de profiles). Nada daqui vai para IA.
alter table public.profiles
  add column bio        text check (bio is null or char_length(bio) <= 280),
  add column instagram  text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  add column hometown   text check (hometown is null or char_length(hometown) <= 60),
  add column languages  text[] not null default '{}' check (languages <@ array['pt','es','gn','en','fr','it','de']::text[]),
  add column can_help   text[] not null default '{}' check (cardinality(can_help) <= 8),
  add column needs_help text[] not null default '{}' check (cardinality(needs_help) <= 8),
  add column interests  text[] not null default '{}' check (cardinality(interests) <= 10);

create index profiles_can_help_idx on public.profiles using gin (can_help);
