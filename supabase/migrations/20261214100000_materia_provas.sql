-- =====================================================================
-- Matéria das provas (substitui "Materiais")
--
-- Para cada matéria, o que cai em cada prova (P1, P2, PF...), com a data e o local.
-- É informação oficial de prova, não banco de estudo (decisão do Rafael, 2026-12-14:
-- o portal não concorre com app de estudo).
--
-- Quem publica: a representação pelo site OU o bot do WhatsApp (service_role, com
-- prévia + OK no privado). Modelo pensado para o bot: basta subject_id + kind (+ data
-- e conteúdo); o semestre sai da matéria e a Agenda é atualizada sozinha.
--
-- Agenda: prova publicada com data vira (e mantém) um calendar_events kind='prova'.
-- Editar a data na Agenda também atualiza a prova. Despublicar, tirar a data ou apagar
-- a prova CANCELA o evento (continua no .ics como CANCELLED, RFC 5545).
--
-- A tabela antiga public.materials (vazia) sai em 20261214100100, aplicada só depois
-- do deploy deste código.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tabelas
-- ---------------------------------------------------------------------
create table public.exams (
  id                  uuid primary key default gen_random_uuid(),
  semester_id         uuid not null references public.semesters(id) on delete cascade,  -- preenchido pela matéria
  subject_id          uuid not null references public.subjects(id) on delete cascade,
  -- p1, p2, p3, pf (prova final), recuperatoria, extraordinaria ou outra (usa label)
  kind                text not null
                        check (kind in ('p1', 'p2', 'p3', 'pf', 'recuperatoria', 'extraordinaria', 'outra')),
  -- Complemento do nome: "prática", "teórica", "OSCE"... Obrigatório quando kind = 'outra'.
  label               text check (label is null or char_length(label) between 2 and 60),
  practical_group_id  uuid references public.practical_groups(id) on delete cascade,      -- null = turma toda
  starts_at           timestamptz,                -- null = data ainda não divulgada
  ends_at             timestamptz,
  all_day             boolean not null default false,
  location            text check (location is null or char_length(location) <= 120),
  -- A matéria cobrada (temas, capítulos, aulas). Markdown simples; o WhatsApp entende *negrito* e listas com "-".
  content_md          text check (content_md is null or char_length(content_md) <= 8000),
  status              text not null default 'publicado' check (status in ('rascunho', 'publicado')),
  published_at        timestamptz,
  source              text not null default 'site' check (source in ('site', 'whatsapp')),
  calendar_event_id   uuid unique references public.calendar_events(id) on delete set null,
  created_by          uuid references public.profiles(id) on delete set null,
  updated_by          uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (kind <> 'outra' or label is not null),
  check (ends_at is null or (starts_at is not null and ends_at >= starts_at))
);
-- Uma P1 por matéria (por grupo e por complemento): o bot pode fazer upsert com segurança.
create unique index exams_slot_uq on public.exams (
  subject_id, kind,
  coalesce(practical_group_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(lower(label), '')
);
create index exams_semester_idx on public.exams (semester_id, status, starts_at);

create trigger exams_updated_at before update on public.exams
  for each row execute function public.set_updated_at();

-- Anexos: lista de temas, edital, PDF da faculdade. Arquivo no bucket privado 'provas' ou link.
create table public.exam_files (
  id          uuid primary key default gen_random_uuid(),
  exam_id     uuid not null references public.exams(id) on delete cascade,
  title       text not null check (char_length(title) between 2 and 140),
  url         text check (url is null or (url ~* '^https?://' and char_length(url) <= 1000)),
  file_path   text,
  file_name   text check (file_name is null or char_length(file_name) <= 200),
  file_size   bigint check (file_size is null or file_size between 0 and 26214400),
  mime_type   text check (mime_type is null or char_length(mime_type) <= 120),
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  check (url is not null or file_path is not null)
);
create index exam_files_exam_idx on public.exam_files (exam_id, created_at);

-- ---------------------------------------------------------------------
-- 2. Nome da prova ("P1", "P2 · prática", "Prova final"...)
-- ---------------------------------------------------------------------
create or replace function public.exam_display_name(p_kind text, p_label text)
returns text language sql immutable set search_path = '' as $$
  select case p_kind
    when 'outra' then coalesce(p_label, 'Prova')
    else (case p_kind
            when 'p1' then 'P1' when 'p2' then 'P2' when 'p3' then 'P3'
            when 'pf' then 'Prova final'
            when 'recuperatoria' then 'Recuperatória'
            when 'extraordinaria' then 'Extraordinária'
            else 'Prova' end)
         || coalesce(' · ' || p_label, '')
  end
$$;

-- ---------------------------------------------------------------------
-- 3. Prova → Agenda
-- ---------------------------------------------------------------------
create or replace function public.exams_sync_calendar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_subject   public.subjects%rowtype;
  v_title     text;
  v_desc      text;
  v_event_id  uuid;
begin
  select * into v_subject from public.subjects where id = new.subject_id;
  if not found then
    raise exception 'Matéria não encontrada';
  end if;
  new.semester_id := v_subject.semester_id;

  if new.status = 'publicado' and new.published_at is null then
    new.published_at := now();
  end if;
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);

  -- Veio de uma edição na Agenda (trigger abaixo): não devolve a alteração.
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if new.status = 'publicado' and new.starts_at is not null then
    v_title := public.exam_display_name(new.kind, new.label) || ' · ' || v_subject.name;
    v_desc := case
      when new.content_md is null then 'Matéria da prova no portal, em Matéria das provas.'
      when char_length(new.content_md) > 600 then left(new.content_md, 600) || '… (matéria completa no portal)'
      else new.content_md
    end;

    if new.calendar_event_id is not null then
      update public.calendar_events set
        semester_id = new.semester_id, subject_id = new.subject_id,
        practical_group_id = new.practical_group_id, kind = 'prova',
        title = v_title, description = v_desc, location = new.location,
        starts_at = new.starts_at, ends_at = new.ends_at, all_day = new.all_day,
        canceled_at = null
      where id = new.calendar_event_id
      returning id into v_event_id;
    end if;

    if v_event_id is null then
      insert into public.calendar_events
        (semester_id, subject_id, practical_group_id, kind, title, description, location,
         starts_at, ends_at, all_day, created_by)
      values
        (new.semester_id, new.subject_id, new.practical_group_id, 'prova', v_title, v_desc, new.location,
         new.starts_at, new.ends_at, new.all_day, coalesce(auth.uid(), new.created_by))
      returning id into v_event_id;
      new.calendar_event_id := v_event_id;
    end if;
  elsif new.calendar_event_id is not null then
    update public.calendar_events set canceled_at = coalesce(canceled_at, now())
    where id = new.calendar_event_id;
  end if;

  return new;
end $$;
create trigger exams_sync_calendar before insert or update on public.exams
  for each row execute function public.exams_sync_calendar();

create or replace function public.exams_cancel_calendar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.calendar_event_id is not null then
    update public.calendar_events set canceled_at = coalesce(canceled_at, now())
    where id = old.calendar_event_id;
  end if;
  return old;
end $$;
create trigger exams_cancel_calendar after delete on public.exams
  for each row execute function public.exams_cancel_calendar();

-- Agenda → Prova: mudar data/local do evento na Agenda atualiza a prova ligada.
create or replace function public.calendar_events_sync_exam()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  if new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at
     or new.all_day is distinct from old.all_day or new.location is distinct from old.location then
    update public.exams set
      starts_at = new.starts_at, ends_at = new.ends_at, all_day = new.all_day, location = new.location
    where calendar_event_id = new.id;
  end if;
  return new;
end $$;
create trigger calendar_events_sync_exam after update on public.calendar_events
  for each row execute function public.calendar_events_sync_exam();

revoke execute on function public.exams_sync_calendar()       from public, anon, authenticated;
revoke execute on function public.exams_cancel_calendar()     from public, anon, authenticated;
revoke execute on function public.calendar_events_sync_exam() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. RLS + GRANT (tabela nova não recebe GRANT automático neste projeto)
-- ---------------------------------------------------------------------
alter table public.exams      enable row level security;
alter table public.exam_files enable row level security;

create policy "exams: read" on public.exams for select to authenticated
  using (public.is_approved() and status = 'publicado');
create policy "exams: staff" on public.exams for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "exam_files: read" on public.exam_files for select to authenticated
  using (public.is_approved() and exists (
    select 1 from public.exams e where e.id = exam_id and e.status = 'publicado'
  ));
create policy "exam_files: staff" on public.exam_files for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

grant select, insert, update, delete on table public.exams, public.exam_files to authenticated, service_role;
grant execute on function public.exam_display_name(text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 5. Storage: bucket privado 'provas' (só a representação grava)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('provas', 'provas', false, 26214400, array[
  'application/pdf',
  'image/jpeg', 'image/png', 'image/webp',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
])
on conflict (id) do nothing;

create policy "provas: staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'provas' and public.is_staff());
create policy "provas: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'provas' and public.is_staff());
create policy "provas: read" on storage.objects for select to authenticated
  using (
    bucket_id = 'provas' and (
      public.is_staff()
      or (public.is_approved() and exists (
        select 1 from public.exam_files f join public.exams e on e.id = f.exam_id
        where f.file_path = name and e.status = 'publicado'
      ))
    )
  );
