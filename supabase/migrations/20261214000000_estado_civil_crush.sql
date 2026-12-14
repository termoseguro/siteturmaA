-- =====================================================================
-- Estado civil (status de relacionamento) + dados extras para o Crush.
--  * Campo opcional, numa tabela à parte (e não em profiles), porque profiles é
--    legível por toda a turma: aqui a própria pessoa escolhe quem vê.
--      visibility = 'turma' → aparece no perfil/carômetro para colegas aprovados;
--      visibility = 'crush' → só aparece dentro do Crush (para quem também entrou).
--  * Fica fora do WhatsApp e da IA, como o resto do Crush.
-- =====================================================================
create table public.relationship_status (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  status     text not null check (status in ('solteiro', 'ficando', 'enrolado', 'complicado', 'namorando', 'noivo', 'casado')),
  visibility text not null default 'crush' check (visibility in ('turma', 'crush')),
  updated_at timestamptz not null default now()
);
alter table public.relationship_status enable row level security;

create policy "relationship_status: own read" on public.relationship_status for select to authenticated
  using (student_id = auth.uid());
create policy "relationship_status: turma read" on public.relationship_status for select to authenticated
  using (visibility = 'turma' and public.is_approved());
create policy "relationship_status: own insert" on public.relationship_status for insert to authenticated
  with check (student_id = auth.uid());
create policy "relationship_status: own update" on public.relationship_status for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "relationship_status: own delete" on public.relationship_status for delete to authenticated
  using (student_id = auth.uid());

-- Neste projeto tabela nova não ganha GRANT automático.
grant select, insert, update, delete on public.relationship_status to authenticated, service_role;

create or replace function public.relationship_status_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger relationship_status_touch before insert or update on public.relationship_status
  for each row execute function public.relationship_status_touch();
revoke execute on function public.relationship_status_touch() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Crush: a lista agora traz bio, hobbies, estado civil e quando entrou.
-- (Mudou o tipo de retorno, então precisa recriar.)
-- ---------------------------------------------------------------------
drop function if exists public.crush_candidates();
create function public.crush_candidates()
returns table (
  student_id uuid, name text, avatar_path text, intent text, poked boolean,
  bio text, interests text[], relationship text, joined_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select c.student_id,
         coalesce(nullif(p.display_name, ''), p.full_name),
         p.avatar_path,
         c.intent,
         exists (select 1 from public.crush_pokes k where k.from_id = auth.uid() and k.to_id = c.student_id),
         p.bio,
         p.interests,
         r.status,
         c.joined_at
  from public.crush_profiles c
  join public.profiles p on p.id = c.student_id
  left join public.relationship_status r on r.student_id = c.student_id
  where c.student_id <> auth.uid()
    and c.suspended_at is null
    and p.status = 'approved'
    and public.crush_adult(c.student_id)
    and exists (select 1 from public.crush_profiles me where me.student_id = auth.uid() and me.suspended_at is null)
    and public.crush_adult(auth.uid())
    and not exists (
      select 1 from public.crush_blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = c.student_id) or (b.blocker_id = c.student_id and b.blocked_id = auth.uid())
    )
  order by c.joined_at desc;
$$;
revoke execute on function public.crush_candidates() from public, anon;
grant execute on function public.crush_candidates() to authenticated;

-- Quantas cutucadas ainda restam hoje (mesmo fuso do limite no trigger).
create or replace function public.crush_pokes_left()
returns integer language sql stable security definer set search_path = '' as $$
  select greatest(0, 10 - coalesce((
    select pc.count from public.crush_poke_counts pc
    where pc.student_id = auth.uid() and pc.day = (now() at time zone 'America/Asuncion')::date
  ), 0))::integer;
$$;
revoke execute on function public.crush_pokes_left() from public, anon;
grant execute on function public.crush_pokes_left() to authenticated;
