-- =====================================================================
-- Reuniões e assembleias (pauta + ata) e banco de materiais da turma.
--  * Pauta: a representação monta; alunos sugerem itens e apoiam (+1) enquanto a
--    reunião aceita sugestões. A representação aceita (entra na pauta) ou recusa (com motivo).
--  * Ata: fica em tabela própria para o rascunho não vazar antes de publicar.
--  * Materiais: arquivos (bucket privado 'materials') ou links, por matéria. O envio de
--    aluno passa pela revisão da representação; o da representação já sai publicado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Reuniões
-- ---------------------------------------------------------------------
create table public.meetings (
  id                 uuid primary key default gen_random_uuid(),
  semester_id        uuid not null references public.semesters(id) on delete cascade,
  kind               text not null default 'assembleia'
                       check (kind in ('assembleia', 'representacao', 'coordenacao', 'outra')),
  title              text not null check (char_length(title) between 3 and 120),
  description        text check (description is null or char_length(description) <= 2000),
  location           text check (location is null or char_length(location) <= 200),
  starts_at          timestamptz not null,
  status             text not null default 'agendada' check (status in ('agendada', 'realizada', 'cancelada')),
  suggestions_open   boolean not null default true,
  calendar_event_id  uuid references public.calendar_events(id) on delete set null,
  created_by         uuid references public.profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index meetings_semester_idx on public.meetings (semester_id, starts_at desc);
create trigger meetings_updated_at before update on public.meetings
  for each row execute function public.set_updated_at();

-- Ata: só aparece para a turma depois de publicada.
create table public.meeting_minutes (
  meeting_id       uuid primary key references public.meetings(id) on delete cascade,
  body             text not null default '' check (char_length(body) <= 20000),
  attendees_count  integer check (attendees_count is null or attendees_count between 0 and 1000),
  file_path        text,                          -- PDF/foto da ata assinada (bucket 'atas')
  file_name        text check (file_name is null or char_length(file_name) <= 200),
  published_at     timestamptz,
  updated_by       uuid references public.profiles(id) on delete set null,
  updated_at       timestamptz not null default now()
);
create trigger meeting_minutes_updated_at before update on public.meeting_minutes
  for each row execute function public.set_updated_at();

create table public.meeting_agenda_items (
  id             uuid primary key default gen_random_uuid(),
  meeting_id     uuid not null references public.meetings(id) on delete cascade,
  title          text not null check (char_length(title) between 3 and 160),
  description    text check (description is null or char_length(description) <= 1000),
  status         text not null default 'pauta' check (status in ('sugerido', 'pauta', 'recusado')),
  origin         text not null default 'representacao' check (origin in ('representacao', 'aluno')),
  proposed_by    uuid references public.profiles(id) on delete set null,
  support_count  integer not null default 0,
  sort_order     integer not null default 0,
  outcome        text check (outcome is null or char_length(outcome) <= 2000),   -- o que foi decidido (vai na ata)
  staff_note     text check (staff_note is null or char_length(staff_note) <= 500), -- motivo da recusa
  created_at     timestamptz not null default now()
);
create index meeting_items_meeting_idx on public.meeting_agenda_items (meeting_id, status, sort_order);

create table public.meeting_item_supports (
  item_id     uuid not null references public.meeting_agenda_items(id) on delete cascade,
  student_id  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (item_id, student_id)
);
create index meeting_item_supports_student_idx on public.meeting_item_supports (student_id);

create or replace function public.meeting_item_support_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.meeting_agenda_items
     set support_count = greatest(0, support_count + case when tg_op = 'INSERT' then 1 else -1 end)
   where id = coalesce(new.item_id, old.item_id);
  return null;
end $$;
create trigger meeting_item_supports_count after insert or delete on public.meeting_item_supports
  for each row execute function public.meeting_item_support_count();

-- Sugestão de aluno: até 3 por dia, sempre como "sugerido", sem campos da representação.
create or replace function public.meeting_items_suggest_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if pg_trigger_depth() > 1 or auth.uid() is null or public.is_staff() then
    return new;
  end if;
  select count(*) into v_count from public.meeting_agenda_items
  where proposed_by = auth.uid() and created_at > now() - interval '1 day';
  if v_count >= 3 then
    raise exception 'Limite diário de sugestões atingido';
  end if;
  new.status := 'sugerido';
  new.origin := 'aluno';
  new.proposed_by := auth.uid();
  new.support_count := 0;
  new.sort_order := 0;
  new.outcome := null;
  new.staff_note := null;
  return new;
end $$;
create trigger meeting_items_suggest_guard before insert on public.meeting_agenda_items
  for each row execute function public.meeting_items_suggest_guard();

-- O contador de apoios só muda pelo trigger acima.
create or replace function public.meeting_items_update_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  new.support_count := old.support_count;
  return new;
end $$;
create trigger meeting_items_update_guard before update on public.meeting_agenda_items
  for each row execute function public.meeting_items_update_guard();

revoke execute on function public.meeting_item_support_count()   from public, anon, authenticated;
revoke execute on function public.meeting_items_suggest_guard()  from public, anon, authenticated;
revoke execute on function public.meeting_items_update_guard()   from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Materiais
-- ---------------------------------------------------------------------
create table public.materials (
  id            uuid primary key default gen_random_uuid(),
  semester_id   uuid not null references public.semesters(id) on delete cascade,
  subject_id    uuid references public.subjects(id) on delete set null,   -- null = geral
  kind          text not null default 'resumo'
                  check (kind in ('resumo', 'slides', 'lista', 'prova_antiga', 'livro', 'video', 'outro')),
  title         text not null check (char_length(title) between 3 and 140),
  description   text check (description is null or char_length(description) <= 1000),
  url           text check (url is null or (url ~* '^https?://' and char_length(url) <= 1000)),
  file_path     text,
  file_name     text check (file_name is null or char_length(file_name) <= 200),
  file_size     bigint check (file_size is null or file_size between 0 and 26214400),
  mime_type     text check (mime_type is null or char_length(mime_type) <= 120),
  status        text not null default 'publicado' check (status in ('pendente', 'publicado', 'recusado')),
  review_note   text check (review_note is null or char_length(review_note) <= 500),
  uploaded_by   uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (url is not null or file_path is not null)
);
create index materials_semester_idx on public.materials (semester_id, status, subject_id, created_at desc);
create index materials_uploader_idx on public.materials (uploaded_by);
create trigger materials_updated_at before update on public.materials
  for each row execute function public.set_updated_at();

-- Envio de aluno: até 10 por dia, sempre em revisão, arquivo só da própria pasta.
create or replace function public.materials_upload_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if pg_trigger_depth() > 1 or auth.uid() is null or public.is_staff() then
    return new;
  end if;
  select count(*) into v_count from public.materials
  where uploaded_by = auth.uid() and created_at > now() - interval '1 day';
  if v_count >= 10 then
    raise exception 'Limite diário de materiais atingido';
  end if;
  if new.file_path is not null and split_part(new.file_path, '/', 1) <> auth.uid()::text then
    raise exception 'Arquivo inválido';
  end if;
  new.uploaded_by := auth.uid();
  new.status := 'pendente';
  new.review_note := null;
  return new;
end $$;
create trigger materials_upload_guard before insert on public.materials
  for each row execute function public.materials_upload_guard();
revoke execute on function public.materials_upload_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. RLS
-- ---------------------------------------------------------------------
alter table public.meetings              enable row level security;
alter table public.meeting_minutes       enable row level security;
alter table public.meeting_agenda_items  enable row level security;
alter table public.meeting_item_supports enable row level security;
alter table public.materials             enable row level security;

create policy "meetings: read"  on public.meetings for select to authenticated using (public.is_approved());
create policy "meetings: staff" on public.meetings for all    to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "minutes: read"  on public.meeting_minutes for select to authenticated using (public.is_approved() and published_at is not null);
create policy "minutes: staff" on public.meeting_minutes for all    to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "agenda: read"    on public.meeting_agenda_items for select to authenticated using (public.is_approved());
create policy "agenda: staff"   on public.meeting_agenda_items for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "agenda: suggest" on public.meeting_agenda_items for insert to authenticated
  with check (
    public.is_approved() and proposed_by = auth.uid()
    and exists (
      select 1 from public.meetings m
      where m.id = meeting_id and m.status = 'agendada' and m.suggestions_open and m.starts_at > now()
    )
  );
create policy "agenda: own delete" on public.meeting_agenda_items for delete to authenticated
  using (proposed_by = auth.uid() and status = 'sugerido');

create policy "item_supports: read" on public.meeting_item_supports for select to authenticated using (public.is_approved());
create policy "item_supports: own"  on public.meeting_item_supports for insert to authenticated
  with check (
    public.is_approved() and student_id = auth.uid()
    and exists (
      select 1 from public.meeting_agenda_items i join public.meetings m on m.id = i.meeting_id
      where i.id = item_id and i.status in ('sugerido', 'pauta') and m.status = 'agendada'
    )
  );
create policy "item_supports: own delete" on public.meeting_item_supports for delete to authenticated using (student_id = auth.uid());

create policy "materials: read" on public.materials for select to authenticated
  using (public.is_approved() and (status = 'publicado' or uploaded_by = auth.uid()));
create policy "materials: staff" on public.materials for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "materials: upload" on public.materials for insert to authenticated
  with check (public.is_approved() and uploaded_by = auth.uid());
create policy "materials: own delete" on public.materials for delete to authenticated using (uploaded_by = auth.uid());

-- Tabelas novas não recebem GRANT automático neste projeto (ver 20261210090000).
grant select, insert, update, delete on table
  public.meetings, public.meeting_minutes, public.meeting_agenda_items,
  public.meeting_item_supports, public.materials
to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 4. Storage
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('materials', 'materials', false, 26214400, array[
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]),
  ('atas', 'atas', false, 15728640, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Materiais: o aluno grava na própria pasta; lê o que está publicado (ou o próprio); a equipe vê tudo.
create policy "materials: owner write" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.is_approved() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "materials: owner or staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
create policy "materials: read" on storage.objects for select to authenticated
  using (
    bucket_id = 'materials' and (
      public.is_staff()
      or (storage.foldername(name))[1] = auth.uid()::text
      or (public.is_approved() and exists (
        select 1 from public.materials mt where mt.file_path = name and mt.status = 'publicado'
      ))
    )
  );

-- Atas: só a equipe grava; a turma lê o arquivo de ata publicada.
create policy "atas: staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'atas' and public.is_staff());
create policy "atas: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'atas' and public.is_staff());
create policy "atas: read" on storage.objects for select to authenticated
  using (
    bucket_id = 'atas' and (
      public.is_staff()
      or (public.is_approved() and exists (
        select 1 from public.meeting_minutes mm where mm.file_path = name and mm.published_at is not null
      ))
    )
  );
