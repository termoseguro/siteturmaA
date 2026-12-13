-- Início personalizável: cada aluno escolhe, ordena e oculta os blocos e atalhos da própria home.
-- Guardado no próprio perfil (a RLS "profiles: self update" já deixa só o dono mudar).
-- Formato: {"blocks":[{"id":"avisos","visible":true},...],"shortcuts":["mural","avisos",...]}
-- O app valida e completa o que faltar (blocos novos aparecem sozinhos). Nulo = layout padrão.
alter table public.profiles
  add column if not exists home_layout jsonb
  check (home_layout is null or (jsonb_typeof(home_layout) = 'object' and pg_column_size(home_layout) < 4096));

comment on column public.profiles.home_layout is 'Preferências da home do aluno (ordem/visibilidade dos blocos e atalhos). Nulo = padrão.';

-- Neste projeto colunas/tabelas novas não ganham GRANT automático: deixa explícito.
grant select (home_layout), update (home_layout) on table public.profiles to authenticated;
grant select (home_layout), update (home_layout) on table public.profiles to service_role;
