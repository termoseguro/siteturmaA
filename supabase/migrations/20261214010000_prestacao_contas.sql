-- =====================================================================
-- Prestação de contas da turma.
--  1) cash_entries: o caixa da turma (entradas e saídas fora das vaquinhas, ex.: troco de
--     vaquinha, patrocínio, gasto de evento). Só a representação lança; a turma aprovada vê tudo.
--     Lançamento não se apaga: corrige-se anulando (com motivo, que fica visível) e lançando de novo.
--  2) Centavos únicos por aluno nas vaquinhas (funds.unique_cents): cada participante paga
--     "valor + 0,NN" e o centavo identifica quem pagou no extrato do banco.
--  3) bank_statement_lines: extrato importado (CSV/OFX genérico) para casar pagamentos.
--     Só a representação vê (tem nome de quem fez o Pix). Nunca vai para IA.
-- O portal continua sem receber dinheiro: tudo aqui é registro.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Extrato importado
-- ---------------------------------------------------------------------
create table public.bank_statement_lines (
  id                 uuid primary key default gen_random_uuid(),
  batch_id           uuid not null,
  fingerprint        text not null unique,
  posted_on          date not null,
  amount             numeric(12,2) not null check (amount <> 0),   -- positivo = entrada; negativo = saída
  description        text not null default '' check (char_length(description) <= 300),
  status             text not null default 'pending' check (status in ('pending', 'matched', 'booked', 'ignored')),
  matched_fund_id    uuid references public.funds(id) on delete set null,
  matched_student_id uuid references public.profiles(id) on delete set null,
  imported_by        uuid references public.profiles(id) on delete set null default auth.uid(),
  imported_at        timestamptz not null default now(),
  resolved_by        uuid references public.profiles(id) on delete set null,
  resolved_at        timestamptz
);
create index bank_statement_lines_status_idx on public.bank_statement_lines (status, posted_on desc);

alter table public.bank_statement_lines enable row level security;
create policy "bank_statement_lines: staff all" on public.bank_statement_lines for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------
-- Caixa da turma
-- ---------------------------------------------------------------------
create table public.cash_entries (
  id                uuid primary key default gen_random_uuid(),
  direction         text not null check (direction in ('in', 'out')),
  amount            numeric(12,2) not null check (amount > 0),
  currency          text not null default 'BRL' check (currency in ('BRL', 'PYG', 'USD')),
  description       text not null check (char_length(description) between 2 and 200),
  category          text not null default 'outro'
                    check (category in ('contribuicao', 'vaquinha', 'patrocinio', 'evento', 'presente', 'material', 'formatura', 'taxa', 'outro')),
  occurred_on       date not null default current_date,
  receipt_path      text,
  fund_id           uuid references public.funds(id) on delete set null,
  statement_line_id uuid references public.bank_statement_lines(id) on delete set null,
  created_by        uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now(),
  voided_at         timestamptz,
  voided_by         uuid references public.profiles(id) on delete set null,
  void_reason       text check (void_reason is null or char_length(void_reason) between 3 and 300),
  check ((voided_at is null) = (void_reason is null))
);
create index cash_entries_date_idx on public.cash_entries (occurred_on desc, created_at desc);

alter table public.cash_entries enable row level security;
create policy "cash_entries: approved read" on public.cash_entries for select to authenticated using (public.is_approved());
create policy "cash_entries: staff insert"  on public.cash_entries for insert to authenticated with check (public.is_staff());
create policy "cash_entries: staff update"  on public.cash_entries for update to authenticated using (public.is_staff()) with check (public.is_staff());
-- Sem policy de delete: lançamento não some, só é anulado.

create or replace function public.cash_entries_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.created_at := now();
    new.voided_at := null;
    new.voided_by := null;
    new.void_reason := null;
    return new;
  end if;
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  -- UPDATE: só dá para anexar comprovante ou anular. O resto fica como foi lançado.
  new.direction := old.direction;
  new.amount := old.amount;
  new.currency := old.currency;
  new.description := old.description;
  new.category := old.category;
  new.occurred_on := old.occurred_on;
  new.fund_id := old.fund_id;
  new.statement_line_id := old.statement_line_id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  if old.voided_at is not null then
    new.voided_at := old.voided_at;
    new.voided_by := old.voided_by;
    new.void_reason := old.void_reason;
  elsif new.void_reason is not null then
    new.voided_at := now();
    new.voided_by := auth.uid();
  else
    new.voided_at := null;
    new.voided_by := null;
  end if;
  return new;
end $$;
create trigger cash_entries_guard before insert or update on public.cash_entries
  for each row execute function public.cash_entries_guard();
revoke execute on function public.cash_entries_guard() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Centavos únicos nas vaquinhas
-- ---------------------------------------------------------------------
alter table public.funds add column unique_cents boolean not null default false;
alter table public.fund_participants add column ref_cents smallint check (ref_cents between 1 and 99);
create unique index fund_participants_ref_cents_uniq on public.fund_participants (fund_id, ref_cents) where ref_cents is not null;

-- Menor centavo livre da vaquinha (1..99); null se lotou. Chame com o lock da vaquinha.
create or replace function public.fund_free_cents(p_fund uuid)
returns smallint language sql stable security definer set search_path = '' as $$
  select min(c)::smallint from generate_series(1, 99) c
  where not exists (select 1 from public.fund_participants p where p.fund_id = p_fund and p.ref_cents = c);
$$;
revoke execute on function public.fund_free_cents(uuid) from public, anon, authenticated;

-- Guard dos participantes, agora com o centavo de cada um no valor esperado.
create or replace function public.fund_participants_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_fund public.funds%rowtype;
  v_expected numeric(12,2);
begin
  select * into v_fund from public.funds where id = new.fund_id;

  if tg_op = 'INSERT' then
    if new.ref_cents is null and v_fund.unique_cents and v_fund.currency <> 'PYG' and v_fund.amount_per_person is not null then
      perform pg_advisory_xact_lock(hashtextextended('fund_cents:' || new.fund_id::text, 0));
      new.ref_cents := public.fund_free_cents(new.fund_id);
    end if;
  elsif pg_trigger_depth() <= 1 then
    new.ref_cents := old.ref_cents;
  end if;

  v_expected := v_fund.amount_per_person
    + case when v_fund.unique_cents and v_fund.currency <> 'PYG' and new.ref_cents is not null
           then new.ref_cents / 100.0 else 0 end;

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
      new.amount := coalesce(new.amount, v_expected);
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
  if v_expected is not null then
    new.amount := v_expected;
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
revoke execute on function public.fund_participants_guard() from public, anon, authenticated;

-- Ligou os centavos numa vaquinha que já tem gente: distribui para quem ainda não pagou.
create or replace function public.funds_assign_cents()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
begin
  if new.unique_cents and new.currency <> 'PYG' and new.amount_per_person is not null
     and (not old.unique_cents or old.amount_per_person is null or old.currency = 'PYG') then
    perform pg_advisory_xact_lock(hashtextextended('fund_cents:' || new.id::text, 0));
    for r in
      select student_id from public.fund_participants
      where fund_id = new.id and ref_cents is null and status <> 'confirmed'
      order by created_at
    loop
      update public.fund_participants
         set ref_cents = public.fund_free_cents(new.id)
       where fund_id = new.id and student_id = r.student_id;
    end loop;
  end if;
  return null;
end $$;
create trigger funds_assign_cents after update of unique_cents, currency, amount_per_person on public.funds
  for each row execute function public.funds_assign_cents();
revoke execute on function public.funds_assign_cents() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Grants (neste projeto tabela nova não recebe grant automático)
-- ---------------------------------------------------------------------
grant select, insert, update, delete on public.cash_entries         to authenticated, service_role;
grant select, insert, update, delete on public.bank_statement_lines to authenticated, service_role;

-- Comprovantes do caixa: bucket 'funds', pasta "caixa/expenses/…" (a policy existente já deixa
-- a representação enviar e a turma aprovada ver tudo que está em */expenses/*).
