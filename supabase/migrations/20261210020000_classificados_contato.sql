-- =====================================================================
-- Classificados da turma + Contato com a representação
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Classificados
-- ---------------------------------------------------------------------
create type public.classified_category as enum ('venda', 'procura', 'servico', 'moradia', 'carona', 'achados', 'outro');
create type public.classified_status   as enum ('active', 'closed', 'hidden');

create table public.classifieds (
  id            uuid primary key default gen_random_uuid(),
  author_id     uuid not null references public.profiles(id) on delete cascade,
  category      public.classified_category not null,
  title         text not null check (char_length(title) between 3 and 80),
  body          text not null default '' check (char_length(body) <= 1000),
  price         numeric(12, 2) check (price is null or price >= 0),
  currency      text check (currency is null or currency in ('BRL', 'PYG', 'USD')),
  photo_path    text,                              -- caminho no bucket 'classifieds'
  status        public.classified_status not null default 'active',
  hidden_reason text,
  hidden_by     uuid references public.profiles(id) on delete set null,
  report_count  smallint not null default 0,
  expires_at    timestamptz not null default now() + interval '30 days',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index classifieds_feed_idx   on public.classifieds (status, expires_at desc, created_at desc);
create index classifieds_author_idx on public.classifieds (author_id, created_at desc);
create trigger classifieds_updated_at before update on public.classifieds
  for each row execute function public.set_updated_at();

-- Regras que o aluno não pode burlar pelo client:
-- no máximo 3 anúncios ativos; só a representação oculta/desoculta; denúncias só por trigger.
create or replace function public.classifieds_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_active integer;
begin
  if auth.uid() is null or public.is_staff() then
    return new;  -- service role ou representação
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

  -- UPDATE pelo autor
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
  -- Renovar: só até 30 dias a partir de agora.
  if new.expires_at > now() + interval '30 days' then
    new.expires_at := now() + interval '30 days';
  end if;
  return new;
end $$;
create trigger classifieds_guard before insert or update on public.classifieds
  for each row execute function public.classifieds_guard();

-- Denúncias: uma por pessoa por anúncio; com 3 denúncias o anúncio sai do ar até a representação revisar.
create table public.classified_reports (
  classified_id uuid not null references public.classifieds(id) on delete cascade,
  reporter_id   uuid not null references public.profiles(id) on delete cascade,
  reason        text not null check (char_length(reason) between 3 and 300),
  created_at    timestamptz not null default now(),
  primary key (classified_id, reporter_id)
);

create or replace function public.classified_report_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.classifieds
     set report_count = report_count + 1,
         status = case when report_count + 1 >= 3 and status = 'active' then 'hidden'::public.classified_status else status end,
         hidden_reason = case when report_count + 1 >= 3 and status = 'active' then 'Ocultado automaticamente após 3 denúncias' else hidden_reason end
   where id = new.classified_id;
  return new;
end $$;
create trigger classified_reports_count after insert on public.classified_reports
  for each row execute function public.classified_report_count();

alter table public.classifieds        enable row level security;
alter table public.classified_reports enable row level security;

create policy "classifieds: read" on public.classifieds for select to authenticated
  using (
    author_id = auth.uid()
    or public.is_staff()
    or (public.is_approved() and status = 'active' and expires_at > now())
  );
create policy "classifieds: insert" on public.classifieds for insert to authenticated
  with check (public.is_approved() and author_id = auth.uid());
create policy "classifieds: author update" on public.classifieds for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "classifieds: author delete" on public.classifieds for delete to authenticated
  using (author_id = auth.uid());
create policy "classifieds: staff" on public.classifieds for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create policy "reports: insert" on public.classified_reports for insert to authenticated
  with check (public.is_approved() and reporter_id = auth.uid());
create policy "reports: self read" on public.classified_reports for select to authenticated
  using (reporter_id = auth.uid());
create policy "reports: staff" on public.classified_reports for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Fotos dos anúncios: o aluno grava em classifieds/{uid}/..., aprovados leem.
insert into storage.buckets (id, name, public) values ('classifieds', 'classifieds', false)
on conflict (id) do nothing;
create policy "classifieds: owner write" on storage.objects for insert to authenticated
  with check (bucket_id = 'classifieds' and public.is_approved() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "classifieds: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'classifieds' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));
create policy "classifieds: approved read" on storage.objects for select to authenticated
  using (bucket_id = 'classifieds' and public.is_approved());

-- ---------------------------------------------------------------------
-- 2. Contato: perguntas à representação também pelo portal
-- ---------------------------------------------------------------------
alter table public.delegate_questions alter column phone drop not null;
alter table public.delegate_questions add column source text not null default 'whatsapp'
  check (source in ('whatsapp', 'portal'));
alter table public.delegate_questions add column topic text not null default 'geral';

create policy "questions: self insert" on public.delegate_questions for insert to authenticated
  with check (
    public.is_approved()
    and student_id = auth.uid()
    and source = 'portal'
    and status = 'open'
    and answer is null
    and char_length(question) between 10 and 2000
  );

-- Limite simples: 10 perguntas por dia pelo portal.
create or replace function public.delegate_questions_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if auth.uid() is null or public.is_staff() then
    return new;
  end if;
  select count(*) into v_count from public.delegate_questions
  where student_id = auth.uid() and created_at > now() - interval '1 day';
  if v_count >= 10 then
    raise exception 'Limite diário de mensagens atingido';
  end if;
  return new;
end $$;
create trigger delegate_questions_rate_limit before insert on public.delegate_questions
  for each row execute function public.delegate_questions_rate_limit();

-- Funções de trigger não são chamáveis pela API.
revoke execute on function public.classifieds_guard() from public, anon, authenticated;
revoke execute on function public.classified_report_count() from public, anon, authenticated;
revoke execute on function public.delegate_questions_rate_limit() from public, anon, authenticated;
