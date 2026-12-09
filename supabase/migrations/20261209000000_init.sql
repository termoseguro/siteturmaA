-- =====================================================================
-- Portal da Turma + Bot WhatsApp (Z-API) — Schema Supabase (PostgreSQL 15+)
-- Status: PROPOSTA para aprovação. Vira supabase/migrations/0001_init.sql.
--
-- Convenções
--   * Todas as datas em timestamptz (exibição em America/Sao_Paulo).
--   * O backend (webhooks, crons, bot) usa a SERVICE ROLE, que ignora RLS.
--     O RLS abaixo protege o acesso feito pelo navegador (anon/authenticated).
--   * Dados pessoais sensíveis (telefone, e-mail, nascimento) ficam
--     isolados em public.student_private.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Extensões
-- ---------------------------------------------------------------------
create extension if not exists pgcrypto  with schema extensions;
create extension if not exists pg_trgm   with schema extensions;   -- busca por nome no carômetro
create extension if not exists vector    with schema extensions;   -- embeddings (Fase 2)
create extension if not exists unaccent  with schema extensions;   -- FTS sem acentos
-- pg_cron e pg_net: habilitar em Dashboard > Database > Extensions (ver seção 9)

-- ---------------------------------------------------------------------
-- 1. Tipos enumerados
-- ---------------------------------------------------------------------
create type public.user_role          as enum ('student', 'delegate', 'admin');
create type public.profile_status     as enum ('pending', 'approved', 'rejected', 'blocked');
create type public.announcement_audience as enum ('all', 'groups');
create type public.publish_status     as enum ('draft', 'published', 'archived');
create type public.delivery_channel   as enum ('whatsapp', 'email');
create type public.delivery_status    as enum ('pending', 'sent', 'failed', 'skipped');
create type public.event_kind         as enum ('prova', 'entrega', 'feriado', 'aula_extra', 'outro');
create type public.link_category      as enum ('secretaria', 'atestado', 'financeiro', 'materiais', 'mapa_salas', 'outro');
create type public.board_kind         as enum ('compra_coletiva', 'carona');
create type public.board_status       as enum ('open', 'closed', 'canceled');
create type public.feedback_status    as enum ('new', 'triaged', 'converted', 'dismissed');
create type public.demand_status      as enum ('enviado_coordenacao', 'em_analise', 'resolvido', 'recusado');
create type public.kb_source_type     as enum ('announcement', 'link', 'event', 'schedule', 'faq', 'document', 'decision');
create type public.wa_group_kind      as enum ('general', 'practical');
create type public.message_direction  as enum ('in', 'out');
create type public.question_status    as enum ('open', 'answered', 'closed');
create type public.poll_category      as enum ('clima_sala', 'oficial_academica');
create type public.poll_status        as enum ('draft', 'pending_approval', 'open', 'closed', 'rejected', 'canceled');
create type public.request_source     as enum ('text', 'audio', 'admin');

-- ---------------------------------------------------------------------
-- 2. Funções utilitárias (sem dependência de tabelas)
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 3. Semestres, perfis e grupos
-- ---------------------------------------------------------------------
create table public.semesters (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[0-9]{1,2}[a-z]$'),  -- '1a', '2a' → rota /1a
  label       text not null,                                            -- '1º semestre — 2027.1'
  starts_on   date not null,
  ends_on     date not null,
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  check (ends_on > starts_on)
);
-- Apenas um semestre ativo por vez
create unique index semesters_one_active on public.semesters (is_active) where is_active;

create table public.practical_groups (
  id           uuid primary key default gen_random_uuid(),
  semester_id  uuid not null references public.semesters(id) on delete cascade,
  name         text not null,                     -- 'Grupo 1'
  sort_order   smallint not null default 0,
  created_at   timestamptz not null default now(),
  unique (semester_id, name)
);

-- Perfil público (visível aos colegas aprovados). 1:1 com auth.users.
create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  full_name       text not null default '',
  display_name    text,
  avatar_path     text,                          -- caminho no bucket 'avatars'
  role            public.user_role not null default 'student',
  status          public.profile_status not null default 'pending',
  neighborhood    text,                          -- tag de carona
  is_tutor        boolean not null default false,-- tag de monitoria
  tags            text[] not null default '{}',
  hide_contact    boolean not null default false,-- oculta telefone/e-mail dos colegas
  calendar_token  uuid not null unique default gen_random_uuid(), -- feed .ics pessoal (revogável)
  consent_at      timestamptz,                   -- aceite do termo LGPD
  approved_at     timestamptz,
  approved_by     uuid references public.profiles(id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index profiles_status_idx    on public.profiles (status);
create index profiles_name_trgm_idx on public.profiles using gin (full_name extensions.gin_trgm_ops);
create index profiles_tags_idx      on public.profiles using gin (tags);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Dados pessoais sensíveis. NUNCA enviados à IA.
create table public.student_private (
  student_id    uuid primary key references public.profiles(id) on delete cascade,
  phone_e164    text unique check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'), -- +5511999999999
  whatsapp_lid  text unique,                    -- id '@lid' quando o WhatsApp oculta o número (preenchido pelo bot)
  email         text,
  birth_date    date,
  updated_at    timestamptz not null default now()
);
-- Para o cron de aniversariantes (dia/mês)
create index student_private_birthday_idx
  on public.student_private ((extract(month from birth_date)), (extract(day from birth_date)));
create trigger student_private_updated_at before update on public.student_private
  for each row execute function public.set_updated_at();

-- Matrícula do aluno em cada semestre (+ grupo prático daquele semestre)
create table public.semester_members (
  semester_id         uuid not null references public.semesters(id) on delete cascade,
  student_id          uuid not null references public.profiles(id) on delete cascade,
  practical_group_id  uuid references public.practical_groups(id) on delete set null,
  joined_at           timestamptz not null default now(),
  primary key (semester_id, student_id)
);
create index semester_members_student_idx on public.semester_members (student_id);
create index semester_members_group_idx   on public.semester_members (practical_group_id);

create table public.invite_codes (
  id                  uuid primary key default gen_random_uuid(),
  code                text not null unique check (char_length(code) between 6 and 32),
  semester_id         uuid not null references public.semesters(id) on delete cascade,
  practical_group_id  uuid references public.practical_groups(id) on delete set null,
  auto_approve        boolean not null default true,
  max_uses            integer check (max_uses > 0),
  uses                integer not null default 0,
  expires_at          timestamptz,
  revoked_at          timestamptz,
  created_by          uuid references public.profiles(id),
  created_at          timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Helpers de autorização (SECURITY DEFINER evita recursão de RLS)
-- ---------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved' and p.role in ('delegate', 'admin')
  );
$$;

create or replace function public.is_approved()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.status = 'approved'
  );
$$;

create or replace function public.active_semester_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.semesters where is_active limit 1;
$$;

-- Cria perfil + registro privado ao criar usuário no Auth
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  insert into public.student_private (student_id, email)
  values (new.id, new.email);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Impede que o aluno altere o próprio papel/status pelo client
create or replace function public.protect_profile_privileged_columns()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.approved_at is distinct from old.approved_at
       or new.approved_by is distinct from old.approved_by then
      raise exception 'Somente o delegado pode alterar papel ou status';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_protect_privileged
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();

-- ---------------------------------------------------------------------
-- 5. WhatsApp: grupos vinculados
-- ---------------------------------------------------------------------
create table public.whatsapp_groups (
  id                  uuid primary key default gen_random_uuid(),
  zapi_group_id       text not null unique,           -- '120363xxxxxxxxxx-group' (Z-API get/chats)
  name                text not null,
  semester_id         uuid not null references public.semesters(id) on delete cascade,
  kind                public.wa_group_kind not null default 'general',
  practical_group_id  uuid references public.practical_groups(id) on delete set null,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  check (kind = 'general' or practical_group_id is not null)
);
create index whatsapp_groups_semester_idx on public.whatsapp_groups (semester_id, kind) where is_active;

-- ---------------------------------------------------------------------
-- 6. Avisos e entregas
-- ---------------------------------------------------------------------
create table public.announcements (
  id             uuid primary key default gen_random_uuid(),
  semester_id    uuid not null references public.semesters(id) on delete cascade,
  title          text not null,
  body_md        text not null,
  audience       public.announcement_audience not null default 'all',
  is_official    boolean not null default false,
  is_urgent      boolean not null default false,
  send_whatsapp  boolean not null default true,
  send_email     boolean not null default false,  -- marcado automaticamente se oficial/urgente
  pinned         boolean not null default false,
  status         public.publish_status not null default 'draft',
  published_at   timestamptz,
  created_by     uuid references public.profiles(id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (status <> 'published' or published_at is not null)
);
create index announcements_feed_idx on public.announcements (semester_id, status, pinned desc, published_at desc);
create trigger announcements_updated_at before update on public.announcements
  for each row execute function public.set_updated_at();

create table public.announcement_groups (
  announcement_id     uuid not null references public.announcements(id) on delete cascade,
  practical_group_id  uuid not null references public.practical_groups(id) on delete cascade,
  primary key (announcement_id, practical_group_id)
);

create table public.announcement_deliveries (
  id                   uuid primary key default gen_random_uuid(),
  announcement_id      uuid not null references public.announcements(id) on delete cascade,
  channel              public.delivery_channel not null,
  target               text not null,              -- id do grupo na Z-API ou e-mail
  student_id           uuid references public.profiles(id) on delete set null,
  status               public.delivery_status not null default 'pending',
  attempts             smallint not null default 0,
  last_error           text,
  provider_message_id  text,
  sent_at              timestamptz,
  created_at           timestamptz not null default now(),
  unique (announcement_id, channel, target)        -- idempotência do fan-out
);
create index announcement_deliveries_retry_idx
  on public.announcement_deliveries (status, attempts) where status in ('pending', 'failed');

-- ---------------------------------------------------------------------
-- 7. Acadêmico: matérias, horários, calendário, faltas
-- ---------------------------------------------------------------------
create table public.subjects (
  id                uuid primary key default gen_random_uuid(),
  semester_id       uuid not null references public.semesters(id) on delete cascade,
  name              text not null,
  code              text,
  professor         text,
  total_classes     integer not null check (total_classes > 0),   -- nº de aulas (ou horas-aula)
  max_absence_pct   numeric(5,2) not null default 25.00 check (max_absence_pct between 0 and 100),
  max_absences      integer generated always as (floor(total_classes * max_absence_pct / 100)::integer) stored,
  created_at        timestamptz not null default now(),
  unique (semester_id, name)
);

create table public.class_schedule (
  id                  uuid primary key default gen_random_uuid(),
  subject_id          uuid not null references public.subjects(id) on delete cascade,
  practical_group_id  uuid references public.practical_groups(id) on delete cascade, -- null = turma toda
  weekday             smallint not null check (weekday between 0 and 6),            -- 0 = domingo
  starts_at           time not null,
  ends_at             time not null,
  room                text,
  notes               text,
  check (ends_at > starts_at)
);
create index class_schedule_subject_idx on public.class_schedule (subject_id);
create index class_schedule_weekday_idx on public.class_schedule (weekday, starts_at);

create table public.calendar_events (
  id                  uuid primary key default gen_random_uuid(),
  semester_id         uuid not null references public.semesters(id) on delete cascade,
  subject_id          uuid references public.subjects(id) on delete set null,
  practical_group_id  uuid references public.practical_groups(id) on delete cascade, -- null = turma toda
  kind                public.event_kind not null,
  title               text not null,
  description         text,
  location            text,
  starts_at           timestamptz not null,
  ends_at             timestamptz,
  all_day             boolean not null default false,
  ics_sequence        integer not null default 0,     -- incrementa a cada edição (RFC 5545)
  canceled_at         timestamptz,                     -- cancelado continua no feed com STATUS:CANCELLED
  created_by          uuid references public.profiles(id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index calendar_events_range_idx on public.calendar_events (semester_id, starts_at);
create index calendar_events_kind_idx  on public.calendar_events (kind, starts_at);

create or replace function public.bump_ics_sequence()
returns trigger language plpgsql as $$
begin
  new.ics_sequence := old.ics_sequence + 1;
  new.updated_at := now();
  return new;
end $$;
create trigger calendar_events_bump before update on public.calendar_events
  for each row execute function public.bump_ics_sequence();

create table public.absences (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.profiles(id) on delete cascade,
  subject_id   uuid not null references public.subjects(id) on delete cascade,
  occurred_on  date not null,
  quantity     smallint not null default 1 check (quantity between 1 and 12),
  note         text,
  created_at   timestamptz not null default now(),
  unique (student_id, subject_id, occurred_on)
);
create index absences_student_subject_idx on public.absences (student_id, subject_id);

-- Resumo do faltômetro (respeita o RLS de quem consulta)
create view public.absence_summary with (security_invoker = true) as
select a.student_id,
       s.id              as subject_id,
       s.semester_id,
       s.name            as subject_name,
       s.max_absences,
       sum(a.quantity)::integer                       as used,
       (s.max_absences - sum(a.quantity))::integer    as remaining
from public.absences a
join public.subjects s on s.id = a.subject_id
group by a.student_id, s.id;

-- ---------------------------------------------------------------------
-- 8. Utilidades, mural, benefícios, ouvidoria, demandas
-- ---------------------------------------------------------------------
create table public.quick_links (
  id            uuid primary key default gen_random_uuid(),
  semester_id   uuid references public.semesters(id) on delete cascade,  -- null = vale para todos
  category      public.link_category not null,
  title         text not null,
  url           text,
  body_md       text,                         -- passo a passo
  sort_order    smallint not null default 0,
  is_published  boolean not null default true,
  include_in_kb boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (url is not null or body_md is not null)
);
create index quick_links_category_idx on public.quick_links (category, sort_order) where is_published;
create trigger quick_links_updated_at before update on public.quick_links
  for each row execute function public.set_updated_at();

create table public.board_posts (
  id              uuid primary key default gen_random_uuid(),
  semester_id     uuid not null references public.semesters(id) on delete cascade,
  kind            public.board_kind not null,
  author_id       uuid not null references public.profiles(id) on delete cascade,
  title           text not null,
  description     text,
  neighborhood    text,                -- carona
  departure_info  text,                -- carona: 'seg/qua 7h saindo do centro'
  seats           smallint check (seats > 0),
  unit_price      numeric(10,2) check (unit_price >= 0),  -- compra coletiva
  min_quantity    integer check (min_quantity > 0),
  deadline        timestamptz,
  status          public.board_status not null default 'open',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index board_posts_feed_idx on public.board_posts (semester_id, kind, status, created_at desc);
create trigger board_posts_updated_at before update on public.board_posts
  for each row execute function public.set_updated_at();

create table public.board_interests (
  post_id     uuid not null references public.board_posts(id) on delete cascade,
  student_id  uuid not null references public.profiles(id) on delete cascade,
  quantity    integer not null default 1 check (quantity > 0),
  note        text,
  created_at  timestamptz not null default now(),
  primary key (post_id, student_id)
);

create table public.partners (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  category     text not null,               -- 'copiadora', 'cafeteria'...
  description  text,
  discount     text not null,               -- '10% com carteirinha'
  coupon_code  text,
  address      text,
  url          text,
  instagram    text,
  logo_path    text,
  valid_until  date,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

create table public.demands (
  id           uuid primary key default gen_random_uuid(),
  semester_id  uuid not null references public.semesters(id) on delete cascade,
  title        text not null,
  description  text,
  status       public.demand_status not null default 'enviado_coordenacao',
  is_public    boolean not null default true,
  created_by   uuid references public.profiles(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index demands_board_idx on public.demands (semester_id, status) where is_public;
create trigger demands_updated_at before update on public.demands
  for each row execute function public.set_updated_at();

create table public.demand_status_history (
  id          uuid primary key default gen_random_uuid(),
  demand_id   uuid not null references public.demands(id) on delete cascade,
  status      public.demand_status not null,
  note        text,
  changed_by  uuid references public.profiles(id),
  changed_at  timestamptz not null default now()
);
create index demand_status_history_idx on public.demand_status_history (demand_id, changed_at);

-- Ouvidoria: SEM coluna de autor, por design.
create table public.feedback_tickets (
  id           uuid primary key default gen_random_uuid(),
  semester_id  uuid not null references public.semesters(id) on delete cascade,
  category     text not null default 'geral',
  body         text not null check (char_length(body) between 10 and 4000),
  status       public.feedback_status not null default 'new',
  staff_notes  text,
  demand_id    uuid references public.demands(id) on delete set null,
  created_at   timestamptz not null default date_trunc('hour', now())  -- hora truncada dificulta correlação
);
create index feedback_tickets_status_idx on public.feedback_tickets (status, created_at desc);

-- Rate limit da ouvidoria, sem ligação com o ticket (sem id de ticket e sem horário)
create table public.feedback_rate_limits (
  student_id  uuid not null references public.profiles(id) on delete cascade,
  day         date not null,
  count       smallint not null default 0,
  primary key (student_id, day)
);

create or replace function public.feedback_rate_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_count smallint;
begin
  if auth.uid() is null then
    return new;  -- service role
  end if;
  insert into public.feedback_rate_limits as r (student_id, day, count)
  values (auth.uid(), (now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (student_id, day) do update set count = r.count + 1
  returning count into v_count;
  if v_count > 5 then
    raise exception 'Limite diário de envios da ouvidoria atingido';
  end if;
  return new;
end $$;
create trigger feedback_tickets_rate_limit before insert on public.feedback_tickets
  for each row execute function public.feedback_rate_limit();

-- ---------------------------------------------------------------------
-- 9. Base de conhecimento do chatbot
-- ---------------------------------------------------------------------
create table public.kb_documents (
  id           uuid primary key default gen_random_uuid(),
  semester_id  uuid references public.semesters(id) on delete cascade,   -- null = permanente
  source_type  public.kb_source_type not null,
  source_id    uuid,                          -- id do aviso/link/evento de origem
  title        text not null,
  content      text not null,                 -- texto PÚBLICO apenas
  url          text,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (source_type, source_id)
);
create trigger kb_documents_updated_at before update on public.kb_documents
  for each row execute function public.set_updated_at();

create table public.kb_chunks (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references public.kb_documents(id) on delete cascade,
  chunk_index  integer not null,
  content      text not null,
  fts          tsvector generated always as (to_tsvector('portuguese', content)) stored,
  embedding    extensions.vector(768),        -- Fase 2 (gemini-embedding-001 com 768 dims)
  created_at   timestamptz not null default now(),
  unique (document_id, chunk_index)
);
create index kb_chunks_fts_idx       on public.kb_chunks using gin (fts);
create index kb_chunks_embedding_idx on public.kb_chunks
  using hnsw (embedding extensions.vector_cosine_ops);

-- Busca da Fase 1 (FTS). Retorna só trechos de documentos ativos.
create or replace function public.search_kb(p_query text, p_limit integer default 6)
returns table (chunk_id uuid, document_id uuid, title text, url text, content text, rank real)
language sql stable security definer set search_path = '' as $$
  select c.id, d.id, d.title, d.url, c.content,
         ts_rank(c.fts, websearch_to_tsquery('portuguese', p_query)) as rank
  from public.kb_chunks c
  join public.kb_documents d on d.id = c.document_id
  where d.is_active
    and c.fts @@ websearch_to_tsquery('portuguese', p_query)
  order by rank desc
  limit p_limit;
$$;

-- Busca da Fase 2 (vetorial). Chamada só com a service role.
create or replace function public.match_kb_chunks(p_embedding extensions.vector(768), p_limit integer default 6)
returns table (chunk_id uuid, document_id uuid, title text, url text, content text, similarity double precision)
language sql stable security definer set search_path = '' as $$
  select c.id, d.id, d.title, d.url, c.content,
         1 - (c.embedding operator(extensions.<=>) p_embedding) as similarity
  from public.kb_chunks c
  join public.kb_documents d on d.id = c.document_id
  where d.is_active and c.embedding is not null
  order by c.embedding operator(extensions.<=>) p_embedding
  limit p_limit;
$$;
revoke execute on function public.search_kb(text, integer)               from public, anon, authenticated;
revoke execute on function public.match_kb_chunks(extensions.vector, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 10. Bot: sessões, mensagens, perguntas ao delegado
-- ---------------------------------------------------------------------
create table public.bot_sessions (
  phone            text primary key,          -- remetente no privado do bot (só dígitos, ex.: 5511999999999)
  student_id       uuid references public.profiles(id) on delete set null,
  state            text not null default 'idle',  -- idle | menu | awaiting_poll_confirm | ...
  context          jsonb not null default '{}',
  last_message_at  timestamptz not null default now()
);
create index bot_sessions_student_idx on public.bot_sessions (student_id);

create table public.bot_messages (
  id             uuid primary key default gen_random_uuid(),
  phone          text not null,
  student_id     uuid references public.profiles(id) on delete set null,
  direction      public.message_direction not null,
  kind           text not null default 'text',   -- text | audio | poll | menu
  body           text,
  zapi_message_id text unique,                   -- messageId da Z-API (idempotência do webhook)
  created_at     timestamptz not null default now()
);
create index bot_messages_phone_idx on public.bot_messages (phone, created_at desc);
-- Retenção sugerida: apagar com mais de 90 dias via pg_cron

create table public.delegate_questions (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid references public.profiles(id) on delete set null,
  phone        text not null,
  question     text not null,
  status       public.question_status not null default 'open',
  answer       text,
  answered_by  uuid references public.profiles(id),
  answered_at  timestamptz,
  add_to_kb    boolean not null default false,   -- vira FAQ na base de conhecimento
  created_at   timestamptz not null default now()
);
create index delegate_questions_open_idx on public.delegate_questions (status, created_at) where status = 'open';

-- Fila única de saída do WhatsApp (anti-banimento: intervalo, teto por hora/dia, janela de silêncio)
create table public.whatsapp_outbox (
  id               uuid primary key default gen_random_uuid(),
  to_id            text not null,               -- telefone (dígitos) ou id do grupo '...-group'
  kind             text not null default 'text',-- text | poll | option_list
  payload          jsonb not null,              -- corpo enviado à Z-API
  priority         smallint not null default 5, -- 1 = resposta a quem escreveu; 9 = rotina
  is_reply         boolean not null default false, -- respostas ignoram a janela de silêncio
  source           text,                        -- 'announcement:<id>', 'poll:<id>', 'birthday', 'qa'
  status           public.delivery_status not null default 'pending',
  attempts         smallint not null default 0,
  not_before       timestamptz not null default now(),
  sent_at          timestamptz,
  zapi_message_id  text,
  last_error       text,
  created_at       timestamptz not null default now()
);
create index whatsapp_outbox_queue_idx on public.whatsapp_outbox (status, priority, not_before) where status = 'pending';
create index whatsapp_outbox_sent_idx  on public.whatsapp_outbox (sent_at) where status = 'sent';  -- conta envios por hora/dia

create table public.birthday_greetings (
  student_id  uuid not null references public.profiles(id) on delete cascade,
  year        smallint not null,
  sent_at     timestamptz not null default now(),
  primary key (student_id, year)                  -- nunca parabeniza duas vezes no ano
);

-- ---------------------------------------------------------------------
-- 11. Enquetes
-- ---------------------------------------------------------------------
create table public.poll_topics (
  key                  text primary key,          -- 'ar_condicionado', 'microfone', 'data_prova'
  label                text not null,
  category             public.poll_category not null,
  cooldown_minutes     integer not null default 120 check (cooldown_minutes >= 0),
  default_duration_min integer not null default 30,
  default_alert_votes  integer,                   -- ex.: 20 votos numa opção → alerta
  last_published_at    timestamptz,
  is_active            boolean not null default true
);

create table public.polls (
  id                       uuid primary key default gen_random_uuid(),
  short_code               integer generated always as identity unique, -- 'OK 42' no WhatsApp
  semester_id              uuid not null references public.semesters(id) on delete cascade,
  category                 public.poll_category not null,
  topic_key                text references public.poll_topics(key) on delete set null,
  question                 text not null,
  status                   public.poll_status not null default 'draft',
  -- Anonimato público com rastreio interno (visível só à equipe)
  requested_by_student_id  uuid references public.profiles(id) on delete set null,
  request_source           public.request_source not null default 'text',
  request_text             text,                  -- texto original ou transcrição
  ai_metadata              jsonb not null default '{}',  -- saída da triagem (sem PII)
  duplicate_of             uuid references public.polls(id) on delete set null,
  -- Publicação
  zapi_group_id            text,                  -- grupo onde foi publicada (Z-API só envia enquete para grupos)
  zapi_message_id          text unique,           -- messageId do send-poll = pollVote.pollMessageId do webhook
  zapi_zaap_id             text,
  selectable_count         smallint not null default 1 check (selectable_count >= 1),
  opens_at                 timestamptz,
  closes_at                timestamptz,
  -- Quórum
  quorum_pct               numeric(5,2) not null default 50.00 check (quorum_pct between 0 and 100),
  quorum_base              integer,               -- foto do nº de aprovados no momento da abertura
  quorum_target            integer generated always as (floor(coalesce(quorum_base, 0) * quorum_pct / 100)::integer + 1) stored,
  reminder_sent_at         timestamptz,           -- lembrete único
  -- Aprovação (oficial_academica)
  approved_by              uuid references public.profiles(id),
  approved_at              timestamptz,
  rejected_reason          text,
  -- Fechamento
  closed_at                timestamptz,
  total_votes              integer,
  quorum_reached           boolean,
  summary_text             text,
  created_at               timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);
create index polls_status_close_idx on public.polls (status, closes_at) where status = 'open';
create index polls_dedup_idx        on public.polls (topic_key, created_at desc);
create index polls_requester_idx    on public.polls (requested_by_student_id, created_at desc);
create index polls_decisions_idx    on public.polls (semester_id, closed_at desc) where status = 'closed';

create table public.poll_options (
  id        uuid primary key default gen_random_uuid(),
  poll_id   uuid not null references public.polls(id) on delete cascade,
  position  smallint not null,
  label     text not null check (char_length(label) <= 100),
  unique (poll_id, position),
  unique (poll_id, label)                         -- o voto do WhatsApp referencia a opção pelo texto
);

-- Um registro por eleitor; o WhatsApp permite trocar o voto, então é upsert.
-- A Z-API manda as opções pelo NOME (pollVote.options[].name) → mapeamos para poll_options.label.
create table public.poll_votes (
  poll_id              uuid not null references public.polls(id) on delete cascade,
  voter_phone          text not null,          -- participantPhone do webhook (ou id @lid)
  student_id           uuid references public.profiles(id) on delete set null,
  selected_option_ids  uuid[] not null default '{}',   -- vazio = voto retirado
  voted_at             timestamptz not null default now(),
  primary key (poll_id, voter_phone)
);
create index poll_votes_options_idx on public.poll_votes using gin (selected_option_ids);

create table public.poll_alert_rules (
  id            uuid primary key default gen_random_uuid(),
  poll_id       uuid not null references public.polls(id) on delete cascade,
  option_id     uuid not null references public.poll_options(id) on delete cascade,
  threshold     integer not null check (threshold > 0),
  triggered_at  timestamptz,                     -- dispara uma única vez
  unique (poll_id, option_id, threshold)
);

create table public.poll_dossiers (
  poll_id       uuid primary key references public.polls(id) on delete cascade,
  content_md    text not null,
  pdf_path      text,                            -- bucket 'dossiers'
  generated_by  uuid references public.profiles(id),
  generated_at  timestamptz not null default now()
);

-- Resultado agregado (sem eleitores). Usado pelo cron e pela aba "Decisões".
create view public.poll_option_tally with (security_invoker = true) as
select o.poll_id, o.id as option_id, o.position, o.label,
       count(v.voter_phone)::integer as votes
from public.poll_options o
left join public.poll_votes v
  on v.poll_id = o.poll_id and o.id = any (v.selected_option_ids)
group by o.poll_id, o.id;

-- Aba "Decisões da Turma": somente enquetes encerradas, sem quem pediu nem quem votou.
-- SECURITY DEFINER para não expor public.polls (que contém requested_by_student_id).
create or replace function public.get_decisions(p_semester_id uuid)
returns table (
  poll_id uuid, question text, category public.poll_category, closed_at timestamptz,
  total_votes integer, quorum_target integer, quorum_reached boolean,
  options jsonb
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.question, p.category, p.closed_at, p.total_votes, p.quorum_target, p.quorum_reached,
         coalesce((
           select jsonb_agg(jsonb_build_object('label', t.label, 'votes', t.votes) order by t.position)
           from (
             select o.position, o.label, count(v.voter_phone)::integer as votes
             from public.poll_options o
             left join public.poll_votes v on v.poll_id = o.poll_id and o.id = any (v.selected_option_ids)
             where o.poll_id = p.id
             group by o.id
           ) t
         ), '[]'::jsonb)
  from public.polls p
  where p.semester_id = p_semester_id
    and p.status = 'closed'
    and public.is_approved()
  order by p.closed_at desc;
$$;

-- ---------------------------------------------------------------------
-- 12. Configurações e auditoria
-- ---------------------------------------------------------------------
create table public.app_settings (
  key         text primary key,     -- 'default_quorum_pct', 'birthday_template', 'bot_enabled'...
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

create table public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles(id) on delete set null,
  action      text not null,         -- 'student.approve', 'announcement.publish', 'poll.approve'
  entity      text not null,
  entity_id   text,
  data        jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index audit_log_entity_idx on public.audit_log (entity, entity_id, created_at desc);

-- ---------------------------------------------------------------------
-- 13. Carômetro: função que respeita a privacidade
-- ---------------------------------------------------------------------
create or replace function public.get_directory(p_semester_id uuid)
returns table (
  student_id uuid, full_name text, display_name text, avatar_path text,
  practical_group_id uuid, practical_group text,
  neighborhood text, is_tutor boolean, tags text[],
  phone_e164 text, email text, birthday_day_month text
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, p.display_name, p.avatar_path,
         g.id, g.name,
         p.neighborhood, p.is_tutor, p.tags,
         case when not p.hide_contact or public.is_staff() or p.id = auth.uid() then sp.phone_e164 end,
         case when not p.hide_contact or public.is_staff() or p.id = auth.uid() then sp.email end,
         to_char(sp.birth_date, 'DD/MM')               -- nunca expõe o ano
  from public.semester_members m
  join public.profiles p        on p.id = m.student_id and p.status = 'approved'
  left join public.student_private sp on sp.student_id = p.id
  left join public.practical_groups g on g.id = m.practical_group_id
  where m.semester_id = p_semester_id
    and public.is_approved()
  order by p.full_name;
$$;

-- Total de aprovados no semestre (base do quórum)
create or replace function public.approved_member_count(p_semester_id uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer
  from public.semester_members m
  join public.profiles p on p.id = m.student_id
  where m.semester_id = p_semester_id and p.status = 'approved';
$$;

-- =====================================================================
-- 14. ROW LEVEL SECURITY
-- =====================================================================
alter table public.semesters               enable row level security;
alter table public.practical_groups        enable row level security;
alter table public.profiles                enable row level security;
alter table public.student_private         enable row level security;
alter table public.semester_members        enable row level security;
alter table public.invite_codes            enable row level security;
alter table public.whatsapp_groups         enable row level security;
alter table public.announcements           enable row level security;
alter table public.announcement_groups     enable row level security;
alter table public.announcement_deliveries enable row level security;
alter table public.subjects                enable row level security;
alter table public.class_schedule          enable row level security;
alter table public.calendar_events         enable row level security;
alter table public.absences                enable row level security;
alter table public.quick_links             enable row level security;
alter table public.board_posts             enable row level security;
alter table public.board_interests         enable row level security;
alter table public.partners                enable row level security;
alter table public.demands                 enable row level security;
alter table public.demand_status_history   enable row level security;
alter table public.feedback_tickets        enable row level security;
alter table public.feedback_rate_limits    enable row level security;
alter table public.kb_documents            enable row level security;
alter table public.kb_chunks               enable row level security;
alter table public.bot_sessions            enable row level security;
alter table public.bot_messages            enable row level security;
alter table public.delegate_questions      enable row level security;
alter table public.birthday_greetings      enable row level security;
alter table public.whatsapp_outbox         enable row level security;
alter table public.poll_topics             enable row level security;
alter table public.polls                   enable row level security;
alter table public.poll_options            enable row level security;
alter table public.poll_votes              enable row level security;
alter table public.poll_alert_rules        enable row level security;
alter table public.poll_dossiers           enable row level security;
alter table public.app_settings            enable row level security;
alter table public.audit_log               enable row level security;

-- ---- Semestres e grupos: leitura para qualquer logado (necessário no cadastro)
create policy "semesters: read"  on public.semesters        for select to authenticated using (true);
create policy "semesters: staff" on public.semesters        for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "groups: read"     on public.practical_groups for select to authenticated using (true);
create policy "groups: staff"    on public.practical_groups for all    to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---- Perfis
create policy "profiles: self read"     on public.profiles for select to authenticated using (id = auth.uid());
create policy "profiles: approved read" on public.profiles for select to authenticated using (public.is_approved() and status = 'approved');
create policy "profiles: staff read"    on public.profiles for select to authenticated using (public.is_staff());
create policy "profiles: self update"   on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: staff update"  on public.profiles for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---- Dados privados: só o dono e a equipe. Colegas usam get_directory().
create policy "private: self"        on public.student_private for all    to authenticated using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "private: staff read"  on public.student_private for select to authenticated using (public.is_staff());

-- ---- Matrículas
create policy "members: read"  on public.semester_members for select to authenticated using (student_id = auth.uid() or public.is_approved());
create policy "members: staff" on public.semester_members for all    to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---- Somente equipe (o bot e os crons usam service role)
create policy "invites: staff"     on public.invite_codes            for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "wa_groups: staff"   on public.whatsapp_groups         for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "deliveries: staff"  on public.announcement_deliveries for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "kb_docs: staff"     on public.kb_documents            for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "kb_chunks: staff"   on public.kb_chunks               for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "bot_sessions: staff" on public.bot_sessions           for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "bot_messages: staff" on public.bot_messages           for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "outbox: staff"     on public.whatsapp_outbox         for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "birthdays: staff"   on public.birthday_greetings      for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "topics: staff"      on public.poll_topics             for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "polls: staff"       on public.polls                   for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "options: staff"     on public.poll_options            for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "votes: staff"       on public.poll_votes              for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "alerts: staff"      on public.poll_alert_rules        for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "dossiers: staff"    on public.poll_dossiers           for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "settings: staff"    on public.app_settings            for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "audit: staff read"  on public.audit_log               for select to authenticated using (public.is_staff());
-- feedback_rate_limits: sem policies → ninguém lê pelo client (só o trigger SECURITY DEFINER escreve)

-- ---- Avisos: aprovados leem publicados; segmentação é para reduzir ruído, não para sigilo
create policy "announcements: read"  on public.announcements for select to authenticated using (public.is_approved() and status = 'published');
create policy "announcements: staff" on public.announcements for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "ann_groups: read"     on public.announcement_groups for select to authenticated using (public.is_approved());
create policy "ann_groups: staff"    on public.announcement_groups for all    to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---- Conteúdo acadêmico: aprovados leem, equipe escreve
create policy "subjects: read"   on public.subjects        for select to authenticated using (public.is_approved());
create policy "subjects: staff"  on public.subjects        for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "schedule: read"   on public.class_schedule  for select to authenticated using (public.is_approved());
create policy "schedule: staff"  on public.class_schedule  for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "events: read"     on public.calendar_events for select to authenticated using (public.is_approved());
create policy "events: staff"    on public.calendar_events for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "links: read"      on public.quick_links     for select to authenticated using (public.is_approved() and is_published);
create policy "links: staff"     on public.quick_links     for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "partners: read"   on public.partners        for select to authenticated using (public.is_approved() and is_active);
create policy "partners: staff"  on public.partners        for all    to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---- Faltômetro: cada aluno só vê e edita as próprias faltas
create policy "absences: self"       on public.absences for all    to authenticated using (student_id = auth.uid()) with check (student_id = auth.uid() and public.is_approved());
create policy "absences: staff read" on public.absences for select to authenticated using (public.is_staff());

-- ---- Mural
create policy "board: read"         on public.board_posts for select to authenticated using (public.is_approved());
create policy "board: author write" on public.board_posts for insert to authenticated with check (author_id = auth.uid() and public.is_approved());
create policy "board: author edit"  on public.board_posts for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "board: author del"   on public.board_posts for delete to authenticated using (author_id = auth.uid() or public.is_staff());
create policy "board: staff edit"   on public.board_posts for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "interests: read"     on public.board_interests for select to authenticated using (public.is_approved());
create policy "interests: self"     on public.board_interests for all    to authenticated using (student_id = auth.uid()) with check (student_id = auth.uid() and public.is_approved());

-- ---- Demandas: painel público para aprovados
create policy "demands: read"        on public.demands for select to authenticated using (public.is_approved() and is_public);
create policy "demands: staff"       on public.demands for all    to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "demand_hist: read"    on public.demand_status_history for select to authenticated
  using (public.is_approved() and exists (select 1 from public.demands d where d.id = demand_id and d.is_public));
create policy "demand_hist: staff"   on public.demand_status_history for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---- Ouvidoria: aluno só insere (não consegue ler nem o próprio envio); equipe lê
create policy "feedback: insert"     on public.feedback_tickets for insert to authenticated with check (public.is_approved() and status = 'new');
create policy "feedback: staff"      on public.feedback_tickets for all    to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---- Perguntas ao delegado: aluno vê as próprias
create policy "questions: self read" on public.delegate_questions for select to authenticated using (student_id = auth.uid());
create policy "questions: staff"     on public.delegate_questions for all    to authenticated using (public.is_staff()) with check (public.is_staff());

-- Funções expostas ao client
grant execute on function public.get_directory(uuid)         to authenticated;
grant execute on function public.get_decisions(uuid)         to authenticated;
grant execute on function public.active_semester_id()        to authenticated;
revoke execute on function public.approved_member_count(uuid) from public, anon, authenticated;

-- =====================================================================
-- 15. STORAGE
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', false), ('dossiers', 'dossiers', false), ('partners', 'partners', true)
on conflict (id) do nothing;

-- Avatares: o aluno grava em avatars/{uid}/..., aprovados leem
create policy "avatars: owner write" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: approved read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (public.is_approved() or (storage.foldername(name))[1] = auth.uid()::text));
create policy "dossiers: staff" on storage.objects for all to authenticated
  using (bucket_id = 'dossiers' and public.is_staff()) with check (bucket_id = 'dossiers' and public.is_staff());
create policy "partners: staff write" on storage.objects for insert to authenticated
  with check (bucket_id = 'partners' and public.is_staff());

-- =====================================================================
-- 16. AGENDAMENTOS (executar depois de habilitar pg_cron e pg_net)
--     Os segredos ficam no Vault, não no SQL.
-- =====================================================================
-- select vault.create_secret('https://SEU-DOMINIO', 'app_url');
-- select vault.create_secret('<CRON_SECRET>',       'cron_secret');
--
-- Aniversariantes: 08:00 BRT = 11:00 UTC
-- select cron.schedule('birthdays', '0 11 * * *', $$
--   select net.http_post(
--     url     := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/cron/birthdays',
--     headers := jsonb_build_object('Authorization', 'Bearer ' ||
--                (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'))
--   );
-- $$);
--
-- Enquetes (lembrete 1h antes / fechamento): a cada 5 minutos
-- select cron.schedule('polls', '*/5 * * * *', $$ ... '/api/cron/polls' ... $$);
--
-- Fila de saída do WhatsApp + retry de entregas: a cada minuto (envia poucas por vez, respeitando os limites)
-- select cron.schedule('deliveries', '* * * * *', $$ ... '/api/cron/deliveries' ... $$);
--
-- Retenção do log do bot (90 dias)
-- select cron.schedule('bot-retention', '0 6 * * *',
--   $$ delete from public.bot_messages where created_at < now() - interval '90 days' $$);

-- =====================================================================
-- 17. GRANTS explícitos (não depende do "auto expose" do projeto)
--     O RLS acima decide QUAIS linhas; os grants decidem quem pode tentar.
-- =====================================================================
revoke all on all tables    in schema public from anon;
grant select, insert, update, delete on all tables    in schema public to authenticated;
grant usage, select                  on all sequences in schema public to authenticated;
grant all                            on all tables    in schema public to service_role;
grant all                            on all sequences in schema public to service_role;
grant execute on function public.search_kb(text, integer)                     to service_role;
grant execute on function public.match_kb_chunks(extensions.vector, integer)  to service_role;
grant execute on function public.approved_member_count(uuid)                  to service_role;
