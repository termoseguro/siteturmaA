-- =====================================================================
-- Área dos professores
-- Professor entra com Google ou código por e-mail, preenche um cadastro curto
-- e espera a representação aprovar. Aprovado, publica recados e datas
-- (prova, entrega...) só das matérias que ele dá. Não vê nada dos alunos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. "Aprovado" passa a significar ALUNO aprovado.
--    Professor aprovado não entra no carômetro, mural, crush, vaquinhas etc.
-- ---------------------------------------------------------------------
create or replace function public.is_approved()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved' and p.role <> 'teacher'
  );
$$;

create or replace function public.is_teacher()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved' and p.role = 'teacher'
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Dados do professor e matérias que ele dá
-- ---------------------------------------------------------------------
create table public.teachers (
  id           uuid primary key references public.profiles(id) on delete cascade,
  title        text not null default 'Prof.' check (title in ('Prof.', 'Profa.', 'Prof. Dr.', 'Profa. Dra.')),
  note         text check (char_length(note) <= 500),     -- recado do professor para a representação no cadastro
  consent_at   timestamptz not null default now(),        -- aceite dos termos (professor não usa profiles.consent_at)
  created_at   timestamptz not null default now()
);

create table public.teacher_subjects (
  teacher_id  uuid not null references public.teachers(id) on delete cascade,
  subject_id  uuid not null references public.subjects(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (teacher_id, subject_id)
);
create index teacher_subjects_subject_idx on public.teacher_subjects (subject_id);

create or replace function public.teaches_subject(p_subject_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_teacher() and exists (
    select 1 from public.teacher_subjects ts where ts.teacher_id = auth.uid() and ts.subject_id = p_subject_id
  );
$$;

alter table public.teachers         enable row level security;
alter table public.teacher_subjects enable row level security;

-- Alunos aprovados veem quem é professor (para assinar os recados); a equipe gerencia.
create policy "teachers: self read"     on public.teachers for select to authenticated using (id = auth.uid());
create policy "teachers: approved read" on public.teachers for select to authenticated using (public.is_approved());
create policy "teachers: staff"         on public.teachers for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "teachers: self update"   on public.teachers for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "teacher_subjects: read"  on public.teacher_subjects for select to authenticated
  using (teacher_id = auth.uid() or public.is_approved());
create policy "teacher_subjects: staff" on public.teacher_subjects for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
-- O próprio professor aprovado ajusta a lista dele (ex.: matéria do semestre novo).
create policy "teacher_subjects: self add" on public.teacher_subjects for insert to authenticated
  with check (teacher_id = auth.uid() and public.is_teacher());
create policy "teacher_subjects: self del" on public.teacher_subjects for delete to authenticated
  using (teacher_id = auth.uid() and public.is_teacher());

-- Professor lê as matérias (para escolher as suas).
create policy "subjects: teacher read" on public.subjects for select to authenticated using (public.is_teacher());

-- Neste projeto tabela nova não ganha GRANT automático.
grant select, insert, update, delete on table public.teachers, public.teacher_subjects to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. Cadastro do professor
--    O aluno não pode mudar o próprio papel (trigger de proteção). Esta função
--    abre essa porta só para uma conta nova, ainda sem cadastro de aluno,
--    e o professor continua "pendente" até a representação aprovar.
-- ---------------------------------------------------------------------
create or replace function public.protect_profile_privileged_columns()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_staff()
     and coalesce(current_setting('app.teacher_signup', true), '') <> 'on' then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.approved_at is distinct from old.approved_at
       or new.approved_by is distinct from old.approved_by then
      raise exception 'Somente o delegado pode alterar papel ou status';
    end if;
  end if;
  return new;
end $$;

create or replace function public.register_teacher(
  p_full_name    text,
  p_display_name text,
  p_title        text,
  p_note         text,
  p_subject_ids  uuid[]
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
begin
  if v_uid is null then raise exception 'Entre primeiro.'; end if;
  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then raise exception 'Perfil não encontrado.'; end if;
  -- Só conta nova: aluno com cadastro feito não vira professor por aqui.
  if v_profile.consent_at is not null or v_profile.status <> 'pending'
     or v_profile.role not in ('student', 'teacher') then
    raise exception 'Esta conta já tem cadastro no portal.';
  end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 3 then raise exception 'Informe o nome completo.'; end if;

  perform set_config('app.teacher_signup', 'on', true);
  update public.profiles
     set role = 'teacher',
         full_name = trim(p_full_name),
         display_name = nullif(trim(coalesce(p_display_name, '')), '')
   where id = v_uid;
  perform set_config('app.teacher_signup', '', true);

  insert into public.teachers (id, title, note)
  values (v_uid, p_title, nullif(trim(coalesce(p_note, '')), ''))
  on conflict (id) do update set title = excluded.title, note = excluded.note;

  delete from public.teacher_subjects where teacher_id = v_uid;
  insert into public.teacher_subjects (teacher_id, subject_id)
  select v_uid, s.id from public.subjects s where s.id = any(coalesce(p_subject_ids, '{}'));
end $$;

revoke execute on function public.register_teacher(text, text, text, text, uuid[]) from public, anon;
grant  execute on function public.register_teacher(text, text, text, text, uuid[]) to authenticated;
revoke execute on function public.is_teacher()            from public, anon;
grant  execute on function public.is_teacher()            to authenticated, service_role;
revoke execute on function public.teaches_subject(uuid)   from public, anon;
grant  execute on function public.teaches_subject(uuid)   to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 4. Recados do professor (na mesma tabela dos avisos)
--    Saem para a turma toda, nunca fixados nem "oficiais" (isso é da representação).
-- ---------------------------------------------------------------------
alter table public.announcements
  add column if not exists subject_id uuid references public.subjects(id) on delete set null;
create index if not exists announcements_subject_idx on public.announcements (subject_id) where subject_id is not null;

create policy "announcements: teacher" on public.announcements for all to authenticated
  using (created_by = auth.uid() and public.teaches_subject(subject_id))
  with check (
    created_by = auth.uid() and public.teaches_subject(subject_id)
    and audience = 'all' and not pinned and not is_official
  );

-- Professor vê os próprios recados mesmo se depois perder a matéria.
create policy "announcements: teacher own read" on public.announcements for select to authenticated
  using (created_by = auth.uid() and public.is_teacher());

-- ---------------------------------------------------------------------
-- 5. Datas do professor (prova, entrega, aula extra) no calendário
-- ---------------------------------------------------------------------
create policy "events: teacher" on public.calendar_events for all to authenticated
  using (created_by = auth.uid() and public.teaches_subject(subject_id))
  with check (
    created_by = auth.uid() and public.teaches_subject(subject_id)
    and practical_group_id is null and kind <> 'feriado'
  );

-- Professor lê os semestres (já liberado) e os próprios eventos (policy acima).
