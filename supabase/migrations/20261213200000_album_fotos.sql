-- =====================================================================
-- Álbum de fotos da turma.
--  * Álbuns: a representação cria (título, descrição, data, local, capa).
--  * Fotos: a representação publica direto; alunos aprovados enviam para álbuns
--    abertos a envios e a foto espera a revisão da representação.
--  * Arquivos no bucket privado 'photos' (só JPEG, comprimidos no navegador):
--    "{álbum}/{aluno}/{uuid}.jpg" (foto) e "..._t.jpg" (miniatura da grade).
-- =====================================================================

create table public.photo_albums (
  id               uuid primary key default gen_random_uuid(),
  semester_id      uuid references public.semesters(id) on delete set null,
  title            text not null check (char_length(title) between 3 and 120),
  description      text check (description is null or char_length(description) <= 2000),
  event_date       date not null,
  location         text check (location is null or char_length(location) <= 200),
  accepts_uploads  boolean not null default true,
  cover_photo_id   uuid,
  created_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index photo_albums_date_idx on public.photo_albums (event_date desc, created_at desc);
create trigger photo_albums_updated_at before update on public.photo_albums
  for each row execute function public.set_updated_at();

create table public.album_photos (
  id           uuid primary key default gen_random_uuid(),
  album_id     uuid not null references public.photo_albums(id) on delete cascade,
  file_path    text not null unique check (char_length(file_path) <= 300),
  thumb_path   text not null unique check (char_length(thumb_path) <= 300),
  width        integer check (width is null or width between 1 and 10000),
  height       integer check (height is null or height between 1 and 10000),
  file_size    bigint check (file_size is null or file_size between 0 and 10485760),
  caption      text check (caption is null or char_length(caption) <= 300),
  status       text not null default 'publicado' check (status in ('pendente', 'publicado', 'recusado')),
  review_note  text check (review_note is null or char_length(review_note) <= 500),
  uploaded_by  uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index album_photos_album_idx on public.album_photos (album_id, status, created_at);
create index album_photos_uploader_idx on public.album_photos (uploaded_by);
create index album_photos_pending_idx on public.album_photos (status) where status = 'pendente';

alter table public.photo_albums
  add constraint photo_albums_cover_fkey foreign key (cover_photo_id)
  references public.album_photos(id) on delete set null;
create index photo_albums_cover_idx on public.photo_albums (cover_photo_id);

-- Envio de aluno: até 60 fotos por dia, só em álbum aberto, sempre em revisão,
-- arquivos só na própria pasta do álbum.
create or replace function public.album_photos_upload_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
  v_prefix text;
begin
  if pg_trigger_depth() > 1 or auth.uid() is null or public.is_staff() then
    return new;
  end if;
  if not exists (select 1 from public.photo_albums a where a.id = new.album_id and a.accepts_uploads) then
    raise exception 'Álbum fechado para envios';
  end if;
  select count(*) into v_count from public.album_photos
  where uploaded_by = auth.uid() and created_at > now() - interval '1 day';
  if v_count >= 60 then
    raise exception 'Limite diário de fotos atingido';
  end if;
  v_prefix := new.album_id::text || '/' || auth.uid()::text || '/';
  if left(new.file_path, char_length(v_prefix)) <> v_prefix or left(new.thumb_path, char_length(v_prefix)) <> v_prefix then
    raise exception 'Arquivo inválido';
  end if;
  new.uploaded_by := auth.uid();
  new.status := 'pendente';
  new.review_note := null;
  return new;
end $$;
create trigger album_photos_upload_guard before insert on public.album_photos
  for each row execute function public.album_photos_upload_guard();
revoke execute on function public.album_photos_upload_guard() from public, anon, authenticated;

-- RLS
alter table public.photo_albums enable row level security;
alter table public.album_photos enable row level security;

create policy "albums: read"  on public.photo_albums for select to authenticated using (public.is_approved());
create policy "albums: staff" on public.photo_albums for all    to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "album_photos: read" on public.album_photos for select to authenticated
  using (public.is_approved() and (status = 'publicado' or uploaded_by = auth.uid()));
create policy "album_photos: staff" on public.album_photos for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "album_photos: upload" on public.album_photos for insert to authenticated
  with check (
    public.is_approved() and uploaded_by = auth.uid()
    and exists (select 1 from public.photo_albums a where a.id = album_id and a.accepts_uploads)
  );
create policy "album_photos: own delete" on public.album_photos for delete to authenticated
  using (uploaded_by = auth.uid());

-- Tabelas novas não recebem GRANT automático neste projeto (ver 20261210090000).
grant select, insert, update, delete on table public.photo_albums, public.album_photos to authenticated, service_role;

-- Storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

-- Grava: aluno aprovado na própria pasta de um álbum aberto (a equipe em qualquer álbum).
create policy "photos: write" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos' and public.is_approved()
    and (storage.foldername(name))[2] = auth.uid()::text
    and exists (
      select 1 from public.photo_albums a
      where a.id::text = (storage.foldername(name))[1] and (a.accepts_uploads or public.is_staff())
    )
  );
create policy "photos: owner or staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and ((storage.foldername(name))[2] = auth.uid()::text or public.is_staff()));
-- Lê: a equipe tudo; o aluno o que enviou; a turma só foto publicada.
create policy "photos: read" on storage.objects for select to authenticated
  using (
    bucket_id = 'photos' and (
      public.is_staff()
      or (storage.foldername(name))[2] = auth.uid()::text
      or (public.is_approved() and exists (
        select 1 from public.album_photos p
        where (p.file_path = name or p.thumb_path = name) and p.status = 'publicado'
      ))
    )
  );
