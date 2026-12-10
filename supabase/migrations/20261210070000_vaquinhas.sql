-- =====================================================================
-- Vaquinhas com prestação de contas.
-- O portal NUNCA recebe dinheiro: o Pix vai direto para quem organiza.
-- Só a representação (is_staff) cria e confirma. O aluno entra, avisa que pagou
-- (com comprovante opcional) e só conta como pago depois da confirmação.
-- Tudo que mexe em dinheiro deixa rastro em fund_events (histórico público para a turma).
-- =====================================================================
create type public.fund_status        as enum ('open', 'closed', 'canceled');
create type public.fund_payment_state as enum ('joined', 'reported', 'confirmed');
create type public.fund_method        as enum ('pix', 'outro');

create table public.funds (
  id                uuid primary key default gen_random_uuid(),
  semester_id       uuid not null references public.semesters(id) on delete cascade,
  organizer_id      uuid not null references public.profiles(id) on delete restrict,
  title             text not null check (char_length(title) between 3 and 100),
  description       text check (description is null or char_length(description) <= 2000),
  amount_per_person numeric(12,2) check (amount_per_person is null or amount_per_person > 0), -- null = valor livre
  currency          text not null default 'BRL' check (currency in ('BRL', 'PYG', 'USD')),
  goal              numeric(12,2) check (goal is null or goal > 0),
  pix_key           text check (pix_key is null or char_length(pix_key) <= 77),
  pix_name          text check (pix_name is null or char_length(pix_name) <= 60),
  pix_city          text check (pix_city is null or char_length(pix_city) <= 40),
  other_payment     text check (other_payment is null or char_length(other_payment) <= 300),
  deadline          timestamptz,
  status            public.fund_status not null default 'open',
  closed_note       text check (closed_note is null or char_length(closed_note) <= 1000),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index funds_semester_idx on public.funds (semester_id, status, created_at desc);
create trigger funds_updated_at before update on public.funds
  for each row execute function public.set_updated_at();

create table public.fund_participants (
  fund_id      uuid not null references public.funds(id) on delete cascade,
  student_id   uuid not null references public.profiles(id) on delete cascade,
  amount       numeric(12,2) check (amount is null or amount > 0),
  status       public.fund_payment_state not null default 'joined',
  method       public.fund_method,
  proof_path   text,
  note         text check (note is null or char_length(note) <= 200),
  reported_at  timestamptz,
  confirmed_by uuid references public.profiles(id) on delete set null,
  confirmed_at timestamptz,
  created_at   timestamptz not null default now(),
  primary key (fund_id, student_id)
);
create index fund_participants_student_idx on public.fund_participants (student_id);

create table public.fund_expenses (
  id           uuid primary key default gen_random_uuid(),
  fund_id      uuid not null references public.funds(id) on delete cascade,
  description  text not null check (char_length(description) between 2 and 200),
  amount       numeric(12,2) not null check (amount > 0),
  receipt_path text,
  spent_on     date not null default current_date,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index fund_expenses_fund_idx on public.fund_expenses (fund_id, spent_on);

create table public.fund_events (
  id         bigint generated always as identity primary key,
  fund_id    uuid not null references public.funds(id) on delete cascade,
  actor_id   uuid references public.profiles(id) on delete set null,
  action     text not null,           -- created, closed, canceled, reopened, pix_changed, amount_changed,
                                      -- joined, reported, confirmed, unconfirmed, left, removed,
                                      -- expense_added, expense_changed, expense_removed
  subject_id uuid,                    -- aluno afetado (pagamentos)
  amount     numeric(12,2),
  detail     text,
  created_at timestamptz not null default now()
);
create index fund_events_fund_idx on public.fund_events (fund_id, created_at desc);

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table public.funds             enable row level security;
alter table public.fund_participants enable row level security;
alter table public.fund_expenses     enable row level security;
alter table public.fund_events       enable row level security;

create policy "funds: approved read" on public.funds for select to authenticated using (public.is_approved());
create policy "funds: staff insert"  on public.funds for insert to authenticated with check (public.is_staff());
create policy "funds: staff update"  on public.funds for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "funds: staff delete"  on public.funds for delete to authenticated using (public.is_staff());

create policy "fund_participants: approved read" on public.fund_participants for select to authenticated
  using (public.is_approved());
create policy "fund_participants: self join" on public.fund_participants for insert to authenticated
  with check ((student_id = auth.uid() and public.is_approved()) or public.is_staff());
create policy "fund_participants: self or staff update" on public.fund_participants for update to authenticated
  using (student_id = auth.uid() or public.is_staff())
  with check (student_id = auth.uid() or public.is_staff());
-- Pagamento confirmado não some: a representação precisa desconfirmar antes (fica no histórico).
create policy "fund_participants: leave if not confirmed" on public.fund_participants for delete to authenticated
  using ((student_id = auth.uid() or public.is_staff()) and status <> 'confirmed');

create policy "fund_expenses: approved read" on public.fund_expenses for select to authenticated using (public.is_approved());
create policy "fund_expenses: staff insert"  on public.fund_expenses for insert to authenticated with check (public.is_staff());
create policy "fund_expenses: staff update"  on public.fund_expenses for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "fund_expenses: staff delete"  on public.fund_expenses for delete to authenticated using (public.is_staff());

create policy "fund_events: approved read" on public.fund_events for select to authenticated using (public.is_approved());
-- Sem policy de escrita: só os triggers (security definer) gravam o histórico.

-- ---------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------
create or replace function public.funds_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.organizer_id := coalesce(auth.uid(), new.organizer_id);
    new.status := 'open';
    new.closed_note := null;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.organizer_id := old.organizer_id;
    new.semester_id := old.semester_id;
    -- Moeda não muda depois que alguém já pagou (as contas ficariam sem sentido).
    if new.currency is distinct from old.currency and exists (
      select 1 from public.fund_participants where fund_id = old.id and status = 'confirmed'
    ) then
      raise exception 'Não dá para trocar a moeda depois de pagamentos confirmados';
    end if;
    return new;
  end if;
  -- DELETE
  if exists (select 1 from public.fund_participants where fund_id = old.id and status = 'confirmed') then
    raise exception 'Vaquinha com pagamento confirmado não pode ser apagada; encerre ou cancele';
  end if;
  return old;
end $$;
create trigger funds_guard before insert or update or delete on public.funds
  for each row execute function public.funds_guard();
revoke execute on function public.funds_guard() from public, anon, authenticated;

create or replace function public.fund_participants_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_fund public.funds%rowtype;
begin
  select * into v_fund from public.funds where id = new.fund_id;

  if auth.uid() is null or pg_trigger_depth() > 1 then
    return new;
  end if;

  if public.is_staff() then
    if tg_op = 'UPDATE' then
      new.fund_id := old.fund_id;
      new.student_id := old.student_id;
    end if;
    if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status <> 'confirmed') then
      new.confirmed_by := auth.uid();
      new.confirmed_at := now();
      new.method := coalesce(new.method, 'outro');
      new.amount := coalesce(new.amount, v_fund.amount_per_person);
      if new.amount is null then
        raise exception 'Informe o valor pago';
      end if;
    elsif new.status <> 'confirmed' then
      new.confirmed_by := null;
      new.confirmed_at := null;
    else
      new.confirmed_by := old.confirmed_by;
      new.confirmed_at := old.confirmed_at;
    end if;
    if new.status = 'reported' and new.reported_at is null then
      new.reported_at := now();
    end if;
    return new;
  end if;

  -- Aluno
  if v_fund.id is null or v_fund.status <> 'open' then
    raise exception 'Vaquinha encerrada';
  end if;
  if tg_op = 'INSERT' then
    if v_fund.deadline is not null and v_fund.deadline < now() then
      raise exception 'Prazo da vaquinha encerrado';
    end if;
    new.student_id := auth.uid();
  else
    if old.status = 'confirmed' then
      raise exception 'Pagamento já confirmado; fale com a representação';
    end if;
    new.fund_id := old.fund_id;
    new.student_id := old.student_id;
  end if;
  if new.status = 'confirmed' then
    raise exception 'Só quem organiza confirma pagamentos';
  end if;
  new.confirmed_by := null;
  new.confirmed_at := null;
  if v_fund.amount_per_person is not null then
    new.amount := v_fund.amount_per_person;
  end if;
  if new.status = 'reported' then
    if new.amount is null then
      raise exception 'Informe quanto você pagou';
    end if;
    new.method := coalesce(new.method, 'pix');
    new.reported_at := now();
  else
    new.reported_at := null;
    new.method := null;
    new.proof_path := null;
  end if;
  return new;
end $$;
create trigger fund_participants_guard before insert or update on public.fund_participants
  for each row execute function public.fund_participants_guard();
revoke execute on function public.fund_participants_guard() from public, anon, authenticated;

create or replace function public.fund_expenses_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  else
    new.fund_id := old.fund_id;
    new.created_by := old.created_by;
  end if;
  return new;
end $$;
create trigger fund_expenses_guard before insert or update on public.fund_expenses
  for each row execute function public.fund_expenses_guard();
revoke execute on function public.fund_expenses_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Histórico (auditoria)
-- ---------------------------------------------------------------------
create or replace function public.fund_log()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
begin
  if tg_table_name = 'funds' then
    if tg_op = 'INSERT' then
      insert into public.fund_events (fund_id, actor_id, action, amount)
      values (new.id, v_actor, 'created', new.amount_per_person);
    elsif tg_op = 'UPDATE' then
      if new.status is distinct from old.status then
        insert into public.fund_events (fund_id, actor_id, action, detail)
        values (new.id, v_actor,
          case new.status when 'closed' then 'closed' when 'canceled' then 'canceled' else 'reopened' end,
          new.closed_note);
      end if;
      if new.pix_key is distinct from old.pix_key or new.pix_name is distinct from old.pix_name then
        insert into public.fund_events (fund_id, actor_id, action, detail)
        values (new.id, v_actor, 'pix_changed', coalesce(new.pix_name, 'sem Pix'));
      end if;
      if new.amount_per_person is distinct from old.amount_per_person then
        insert into public.fund_events (fund_id, actor_id, action, amount)
        values (new.id, v_actor, 'amount_changed', new.amount_per_person);
      end if;
    end if;
    return null;
  end if;

  if tg_table_name = 'fund_participants' then
    if tg_op = 'INSERT' then
      insert into public.fund_events (fund_id, actor_id, action, subject_id, amount)
      values (new.fund_id, v_actor, new.status::text, new.student_id, new.amount);
    elsif tg_op = 'UPDATE' then
      if new.status is distinct from old.status then
        insert into public.fund_events (fund_id, actor_id, action, subject_id, amount)
        values (new.fund_id, v_actor,
          case
            when old.status = 'confirmed' then 'unconfirmed'
            when new.status = 'joined' then 'joined'
            else new.status::text
          end,
          new.student_id, new.amount);
      elsif new.status = 'confirmed' and new.amount is distinct from old.amount then
        insert into public.fund_events (fund_id, actor_id, action, subject_id, amount, detail)
        values (new.fund_id, v_actor, 'confirmed', new.student_id, new.amount, 'valor corrigido');
      end if;
    else
      if exists (select 1 from public.funds where id = old.fund_id) then
        insert into public.fund_events (fund_id, actor_id, action, subject_id)
        values (old.fund_id, v_actor, case when v_actor = old.student_id then 'left' else 'removed' end, old.student_id);
      end if;
    end if;
    return null;
  end if;

  -- fund_expenses
  if tg_op = 'INSERT' then
    insert into public.fund_events (fund_id, actor_id, action, amount, detail)
    values (new.fund_id, v_actor, 'expense_added', new.amount, new.description);
  elsif tg_op = 'UPDATE' then
    if new.amount is distinct from old.amount or new.description is distinct from old.description then
      insert into public.fund_events (fund_id, actor_id, action, amount, detail)
      values (new.fund_id, v_actor, 'expense_changed', new.amount,
        old.description || ' (' || old.amount::text || ') → ' || new.description);
    end if;
  else
    if exists (select 1 from public.funds where id = old.fund_id) then
      insert into public.fund_events (fund_id, actor_id, action, amount, detail)
      values (old.fund_id, v_actor, 'expense_removed', old.amount, old.description);
    end if;
  end if;
  return null;
end $$;
create trigger funds_log after insert or update on public.funds
  for each row execute function public.fund_log();
create trigger fund_participants_log after insert or update or delete on public.fund_participants
  for each row execute function public.fund_log();
create trigger fund_expenses_log after insert or update or delete on public.fund_expenses
  for each row execute function public.fund_log();
revoke execute on function public.fund_log() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Storage: comprovantes e notas fiscais (bucket privado 'funds')
--   {fund_id}/{uid}/arquivo      → comprovante do aluno: só ele e a representação veem
--   {fund_id}/expenses/arquivo   → nota de gasto: a turma aprovada vê, a representação envia
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('funds', 'funds', false) on conflict (id) do nothing;
create policy "funds: write proof or receipt" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'funds' and (
      ((storage.foldername(name))[2] = auth.uid()::text and public.is_approved())
      or ((storage.foldername(name))[2] = 'expenses' and public.is_staff())
    )
  );
create policy "funds: read proof or receipt" on storage.objects for select to authenticated
  using (
    bucket_id = 'funds' and (
      (storage.foldername(name))[2] = auth.uid()::text
      or ((storage.foldername(name))[2] = 'expenses' and public.is_approved())
      or public.is_staff()
    )
  );
create policy "funds: delete proof or receipt" on storage.objects for delete to authenticated
  using (bucket_id = 'funds' and ((storage.foldername(name))[2] = auth.uid()::text or public.is_staff()));
