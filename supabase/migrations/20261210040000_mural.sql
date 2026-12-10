-- Correção: o contador de denúncias dos classificados (trigger) era barrado pelo classifieds_guard.
create or replace function public.classifieds_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_active integer;
begin
  if auth.uid() is null or public.is_staff() or pg_trigger_depth() > 1 then
    return new;
  end if;

  if tg_op = 'INSERT' then
    select count(*) into v_active from public.classifieds
    where author_id = new.author_id and status = 'active' and expires_at > now();
    if v_active >= 3 then
      raise exception 'Limite de 3 anúncios ativos por pessoa';
    end if;
    new.status := 'active';
    new.hidden_reason := null;
    new.hidden_by := null;
    new.report_count := 0;
    new.expires_at := now() + interval '30 days';
    return new;
  end if;

  if old.status = 'hidden' and new.status is distinct from old.status then
    raise exception 'Anúncio oculto pela representação';
  end if;
  if new.status = 'hidden' and old.status <> 'hidden' then
    raise exception 'Somente a representação oculta anúncios';
  end if;
  if new.status = 'active' and old.status <> 'active' then
    select count(*) into v_active from public.classifieds
    where author_id = new.author_id and status = 'active' and expires_at > now() and id <> new.id;
    if v_active >= 3 then
      raise exception 'Limite de 3 anúncios ativos por pessoa';
    end if;
  end if;
  new.author_id := old.author_id;
  new.hidden_reason := old.hidden_reason;
  new.hidden_by := old.hidden_by;
  new.report_count := old.report_count;
  if new.expires_at > now() + interval '30 days' then
    new.expires_at := now() + interval '30 days';
  end if;
  return new;
end $$;
revoke execute on function public.classifieds_guard() from public, anon, authenticated;

-- =====================================================================
-- Mural da turma: posts (com foto), elogios, curtidas, comentários e denúncias.
-- Só alunos aprovados leem e escrevem. Nada daqui vai para IA nem para o WhatsApp.
-- =====================================================================
create type public.post_kind   as enum ('post', 'kudos');
create type public.post_status as enum ('visible', 'hidden');

create table public.posts (
  id             uuid primary key default gen_random_uuid(),
  author_id      uuid not null references public.profiles(id) on delete cascade,
  kind           public.post_kind not null default 'post',
  kudos_to       uuid references public.profiles(id) on delete cascade,  -- elogio: para quem
  body           text not null check (char_length(body) between 1 and 1000),
  photo_path     text,                                                   -- bucket 'posts'
  status         public.post_status not null default 'visible',
  hidden_reason  text,
  report_count   smallint not null default 0,
  like_count     integer not null default 0,
  comment_count  integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check ((kind = 'kudos') = (kudos_to is not null)),
  check (kudos_to is null or kudos_to <> author_id)
);
create index posts_feed_idx on public.posts (status, created_at desc);
create index posts_author_idx on public.posts (author_id, created_at desc);
create index posts_kudos_idx on public.posts (kudos_to, created_at desc) where kudos_to is not null;
create trigger posts_updated_at before update on public.posts
  for each row execute function public.set_updated_at();

create table public.post_likes (
  post_id    uuid not null references public.posts(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, student_id)
);

create table public.post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  author_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);

create table public.post_reports (
  post_id     uuid not null references public.posts(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason      text not null check (char_length(reason) between 3 and 300),
  created_at  timestamptz not null default now(),
  primary key (post_id, reporter_id)
);

-- Regras que o client não burla: limite diário, campos de moderação e contadores.
create or replace function public.posts_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  -- pg_trigger_depth() > 1: atualização feita pelos contadores (outro trigger), não pelo aluno.
  if auth.uid() is null or public.is_staff() or pg_trigger_depth() > 1 then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select count(*) into v_count from public.posts
    where author_id = new.author_id and created_at > now() - interval '1 day';
    if v_count >= 15 then
      raise exception 'Limite diário de posts atingido';
    end if;
    new.status := 'visible';
    new.hidden_reason := null;
    new.report_count := 0;
    new.like_count := 0;
    new.comment_count := 0;
    return new;
  end if;
  -- UPDATE pelo autor: só texto e foto.
  new.author_id := old.author_id;
  new.kind := old.kind;
  new.kudos_to := old.kudos_to;
  new.status := old.status;
  new.hidden_reason := old.hidden_reason;
  new.report_count := old.report_count;
  new.like_count := old.like_count;
  new.comment_count := old.comment_count;
  new.created_at := old.created_at;
  return new;
end $$;
create trigger posts_guard before insert or update on public.posts
  for each row execute function public.posts_guard();

create or replace function public.post_counters()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'post_likes' then
    update public.posts set like_count = greatest(0, like_count + case when tg_op = 'INSERT' then 1 else -1 end)
    where id = coalesce(new.post_id, old.post_id);
  elsif tg_table_name = 'post_comments' then
    update public.posts set comment_count = greatest(0, comment_count + case when tg_op = 'INSERT' then 1 else -1 end)
    where id = coalesce(new.post_id, old.post_id);
  elsif tg_table_name = 'post_reports' then
    update public.posts
       set report_count = report_count + 1,
           status = case when report_count + 1 >= 3 then 'hidden'::public.post_status else status end,
           hidden_reason = case when report_count + 1 >= 3 and status = 'visible'
                                then 'Ocultado automaticamente após 3 denúncias' else hidden_reason end
     where id = new.post_id;
  end if;
  return null;
end $$;
create trigger post_likes_count after insert or delete on public.post_likes
  for each row execute function public.post_counters();
create trigger post_comments_count after insert or delete on public.post_comments
  for each row execute function public.post_counters();
create trigger post_reports_count after insert on public.post_reports
  for each row execute function public.post_counters();

-- Comentários: até 60 por dia por pessoa.
create or replace function public.post_comments_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if auth.uid() is null or public.is_staff() then
    return new;
  end if;
  select count(*) into v_count from public.post_comments
  where author_id = new.author_id and created_at > now() - interval '1 day';
  if v_count >= 60 then
    raise exception 'Limite diário de comentários atingido';
  end if;
  if not exists (select 1 from public.posts where id = new.post_id and status = 'visible') then
    raise exception 'Post indisponível';
  end if;
  return new;
end $$;
create trigger post_comments_guard before insert on public.post_comments
  for each row execute function public.post_comments_guard();

revoke execute on function public.posts_guard() from public, anon, authenticated;
revoke execute on function public.post_counters() from public, anon, authenticated;
revoke execute on function public.post_comments_guard() from public, anon, authenticated;

alter table public.posts         enable row level security;
alter table public.post_likes    enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_reports  enable row level security;

create policy "posts: read" on public.posts for select to authenticated
  using (author_id = auth.uid() or public.is_staff() or (public.is_approved() and status = 'visible'));
create policy "posts: insert" on public.posts for insert to authenticated
  with check (public.is_approved() and author_id = auth.uid());
create policy "posts: author update" on public.posts for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "posts: author delete" on public.posts for delete to authenticated
  using (author_id = auth.uid());
create policy "posts: staff" on public.posts for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "likes: read" on public.post_likes for select to authenticated using (public.is_approved());
create policy "likes: own" on public.post_likes for insert to authenticated
  with check (public.is_approved() and student_id = auth.uid());
create policy "likes: own delete" on public.post_likes for delete to authenticated using (student_id = auth.uid());

create policy "comments: read" on public.post_comments for select to authenticated using (public.is_approved());
create policy "comments: insert" on public.post_comments for insert to authenticated
  with check (public.is_approved() and author_id = auth.uid());
create policy "comments: own delete" on public.post_comments for delete to authenticated
  using (author_id = auth.uid() or public.is_staff()
         or exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid()));

create policy "post_reports: insert" on public.post_reports for insert to authenticated
  with check (public.is_approved() and reporter_id = auth.uid());
create policy "post_reports: self read" on public.post_reports for select to authenticated using (reporter_id = auth.uid());
create policy "post_reports: staff" on public.post_reports for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

insert into storage.buckets (id, name, public) values ('posts', 'posts', false) on conflict (id) do nothing;
create policy "posts: owner write" on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and public.is_approved() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "posts: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
create policy "posts: approved read" on storage.objects for select to authenticated
  using (bucket_id = 'posts' and public.is_approved());
