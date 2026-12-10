-- =====================================================================
-- Painel de demandas: alunos propõem (fica em triagem, invisível para a turma),
-- a representação publica e acompanha o status; a turma apoia ("+1").
-- =====================================================================
alter table public.demands
  add column category      text not null default 'geral',
  add column origin        text not null default 'representacao' check (origin in ('representacao', 'aluno', 'ouvidoria')),
  add column support_count integer not null default 0,
  add column response      text check (response is null or char_length(response) <= 2000);
alter table public.demands add constraint demands_title_len check (char_length(title) between 3 and 120);
alter table public.demands add constraint demands_description_len check (description is null or char_length(description) <= 2000);

create table public.demand_supports (
  demand_id  uuid not null references public.demands(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (demand_id, student_id)
);

create or replace function public.demand_support_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.demands
     set support_count = greatest(0, support_count + case when tg_op = 'INSERT' then 1 else -1 end)
   where id = coalesce(new.demand_id, old.demand_id);
  return null;
end $$;
create trigger demand_supports_count after insert or delete on public.demand_supports
  for each row execute function public.demand_support_count();

-- Proposta de aluno: até 3 por dia, sempre em triagem.
create or replace function public.demands_propose_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if auth.uid() is null or public.is_staff() then
    return new;
  end if;
  select count(*) into v_count from public.demands
  where created_by = auth.uid() and created_at > now() - interval '1 day';
  if v_count >= 3 then
    raise exception 'Limite diário de propostas atingido';
  end if;
  new.is_public := false;
  new.origin := 'aluno';
  new.status := 'enviado_coordenacao';
  new.support_count := 0;
  new.response := null;
  return new;
end $$;
create trigger demands_propose_guard before insert on public.demands
  for each row execute function public.demands_propose_guard();

revoke execute on function public.demand_support_count() from public, anon, authenticated;
revoke execute on function public.demands_propose_guard() from public, anon, authenticated;

alter table public.demand_supports enable row level security;

create policy "demands: own read" on public.demands for select to authenticated using (created_by = auth.uid());
create policy "demands: propose" on public.demands for insert to authenticated
  with check (public.is_approved() and created_by = auth.uid());

create policy "supports: read" on public.demand_supports for select to authenticated using (public.is_approved());
create policy "supports: own" on public.demand_supports for insert to authenticated
  with check (
    public.is_approved() and student_id = auth.uid()
    and exists (select 1 from public.demands d where d.id = demand_id and d.is_public)
  );
create policy "supports: own delete" on public.demand_supports for delete to authenticated using (student_id = auth.uid());
