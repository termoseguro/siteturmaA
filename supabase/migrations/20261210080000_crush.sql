-- =====================================================================
-- Crush secreto (o "tinder da sala"), feito para não virar bullying:
--  * só entra quem quer (opt-in), só maiores de 18, e só quem entrou vê quem entrou;
--  * a cutucada é secreta: ninguém (nem a representação) vê quem cutucou quem;
--    o match só aparece quando é recíproco;
--  * bloquear apaga as cutucadas entre os dois; denúncia bloqueia na hora e,
--    com 3 denúncias de pessoas diferentes, a pessoa sai do crush até a representação revisar;
--  * sair apaga tudo (adesão e cutucadas); limite de 10 cutucadas por dia; sem "desfazer";
--  * fica fora do mural, do WhatsApp e da IA.
-- =====================================================================
create table public.crush_profiles (
  student_id   uuid primary key references public.profiles(id) on delete cascade,
  intent       text not null default 'tanto_faz' check (intent in ('namoro', 'amizade', 'tanto_faz')),
  joined_at    timestamptz not null default now(),
  suspended_at timestamptz
);

create table public.crush_pokes (
  from_id    uuid not null references public.profiles(id) on delete cascade,
  to_id      uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index crush_pokes_to_idx on public.crush_pokes (to_id);

create table public.crush_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index crush_blocks_blocked_idx on public.crush_blocks (blocked_id);

create table public.crush_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason      text not null check (char_length(reason) between 3 and 500),
  status      text not null default 'new' check (status in ('new', 'reviewed')),
  created_at  timestamptz not null default now(),
  unique (reporter_id, reported_id),
  check (reporter_id <> reported_id)
);

-- Contador diário de cutucadas: não some ao sair e voltar (evita burlar o limite).
create table public.crush_poke_counts (
  student_id uuid not null references public.profiles(id) on delete cascade,
  day        date not null,
  count      smallint not null default 0,
  primary key (student_id, day)
);
alter table public.crush_poke_counts enable row level security;  -- sem policies: só o trigger mexe

alter table public.crush_profiles enable row level security;
alter table public.crush_pokes    enable row level security;
alter table public.crush_blocks   enable row level security;
alter table public.crush_reports  enable row level security;

-- Maior de 18 e aprovado (data de nascimento fica em student_private, nunca sai do banco).
-- crush_adult(uuid) é interna (sem execute para usuários: não dá para sondar a idade dos outros);
-- crush_eligible() só responde sobre quem está logado.
create or replace function public.crush_adult(p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join public.student_private sp on sp.student_id = p.id
    where p.id = p_uid and p.status = 'approved'
      and sp.birth_date is not null and sp.birth_date <= (current_date - interval '18 years')
  );
$$;
create or replace function public.crush_eligible()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.crush_adult(auth.uid());
$$;

-- Adesão: cada um só vê e mexe na própria linha. A lista dos outros vem de crush_candidates().
create policy "crush_profiles: own read" on public.crush_profiles for select to authenticated
  using (student_id = auth.uid() or (public.is_staff() and suspended_at is not null));
create policy "crush_profiles: join" on public.crush_profiles for insert to authenticated
  with check (student_id = auth.uid() and public.crush_eligible());
create policy "crush_profiles: own update" on public.crush_profiles for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "crush_profiles: leave" on public.crush_profiles for delete to authenticated
  using (student_id = auth.uid());
-- A representação só pode tirar a suspensão (reativar) depois de revisar denúncias.
create policy "crush_profiles: staff unsuspend" on public.crush_profiles for update to authenticated
  using (public.is_staff() and suspended_at is not null) with check (public.is_staff());

-- Cutucadas: só quem cutucou vê a própria cutucada. Sem exceção para a representação.
create policy "crush_pokes: own read"   on public.crush_pokes for select to authenticated using (from_id = auth.uid());
create policy "crush_pokes: poke"       on public.crush_pokes for insert to authenticated with check (from_id = auth.uid());
-- Sem "desfazer": cutucar e desfazer serviria para descobrir quem te cutucou sem assumir nada.

create policy "crush_blocks: own read"  on public.crush_blocks for select to authenticated using (blocker_id = auth.uid());
create policy "crush_blocks: block"     on public.crush_blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "crush_blocks: unblock"   on public.crush_blocks for delete to authenticated using (blocker_id = auth.uid());

create policy "crush_reports: report"     on public.crush_reports for insert to authenticated with check (reporter_id = auth.uid());
create policy "crush_reports: staff read" on public.crush_reports for select to authenticated using (public.is_staff());
create policy "crush_reports: staff update" on public.crush_reports for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------
create or replace function public.crush_profiles_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    -- Sair apaga tudo que envolve a pessoa.
    delete from public.crush_pokes where from_id = old.student_id or to_id = old.student_id;
    return old;
  end if;
  if auth.uid() is null or pg_trigger_depth() > 1 then
    return new;   -- service role ou suspensão automática por denúncias
  end if;
  if tg_op = 'INSERT' then
    new.joined_at := now();
    new.suspended_at := null;
    return new;
  end if;
  if tg_op = 'UPDATE' then
    new.student_id := old.student_id;
    new.joined_at := old.joined_at;
    if not public.is_staff() then
      new.suspended_at := old.suspended_at;   -- ninguém tira a própria suspensão
    elsif old.student_id <> auth.uid() then
      new.intent := old.intent;               -- a representação não mexe no resto
    end if;
  end if;
  return new;
end $$;
create trigger crush_profiles_guard before insert or update or delete on public.crush_profiles
  for each row execute function public.crush_profiles_guard();
revoke execute on function public.crush_profiles_guard() from public, anon, authenticated;

create or replace function public.crush_pokes_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_today integer;
begin
  if auth.uid() is null then
    return new;
  end if;
  new.from_id := auth.uid();
  new.created_at := now();
  if not exists (select 1 from public.crush_profiles where student_id = new.from_id and suspended_at is null)
     or not exists (select 1 from public.crush_profiles where student_id = new.to_id and suspended_at is null)
     or not public.crush_adult(new.from_id) or not public.crush_adult(new.to_id) then
    raise exception 'Cutucada indisponível';
  end if;
  if exists (
    select 1 from public.crush_blocks
    where (blocker_id = new.from_id and blocked_id = new.to_id) or (blocker_id = new.to_id and blocked_id = new.from_id)
  ) then
    raise exception 'Cutucada indisponível';
  end if;
  insert into public.crush_poke_counts (student_id, day, count)
  values (new.from_id, (now() at time zone 'America/Asuncion')::date, 1)
  on conflict (student_id, day) do update set count = public.crush_poke_counts.count + 1
  returning count into v_today;
  if v_today > 10 then
    raise exception 'Limite de 10 cutucadas por dia';
  end if;
  return new;
end $$;
create trigger crush_pokes_guard before insert on public.crush_pokes
  for each row execute function public.crush_pokes_guard();
revoke execute on function public.crush_pokes_guard() from public, anon, authenticated;

-- Bloquear apaga as cutucadas entre os dois (inclusive um match).
create or replace function public.crush_block_cleanup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.crush_pokes
  where (from_id = new.blocker_id and to_id = new.blocked_id) or (from_id = new.blocked_id and to_id = new.blocker_id);
  return null;
end $$;
create trigger crush_block_cleanup after insert on public.crush_blocks
  for each row execute function public.crush_block_cleanup();
revoke execute on function public.crush_block_cleanup() from public, anon, authenticated;

-- Denúncia: bloqueia na hora; 3 denunciantes diferentes suspendem a pessoa do crush.
create or replace function public.crush_report_effects()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.crush_blocks (blocker_id, blocked_id) values (new.reporter_id, new.reported_id)
  on conflict do nothing;
  if (select count(distinct reporter_id) from public.crush_reports where reported_id = new.reported_id and status = 'new') >= 3 then
    update public.crush_profiles set suspended_at = now() where student_id = new.reported_id and suspended_at is null;
  end if;
  return null;
end $$;
create trigger crush_report_effects after insert on public.crush_reports
  for each row execute function public.crush_report_effects();
revoke execute on function public.crush_report_effects() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Leituras (security definer, sempre a partir de auth.uid())
-- ---------------------------------------------------------------------
-- Quem também entrou (sem quem me bloqueou ou quem eu bloqueei), e se eu já cutuquei.
create or replace function public.crush_candidates()
returns table (student_id uuid, name text, avatar_path text, intent text, poked boolean)
language sql stable security definer set search_path = '' as $$
  select c.student_id,
         coalesce(nullif(p.display_name, ''), p.full_name),
         p.avatar_path,
         c.intent,
         exists (select 1 from public.crush_pokes k where k.from_id = auth.uid() and k.to_id = c.student_id)
  from public.crush_profiles c
  join public.profiles p on p.id = c.student_id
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

-- Matches: cutucada nos dois sentidos.
create or replace function public.crush_matches()
returns table (student_id uuid, name text, avatar_path text, instagram text, matched_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id,
         coalesce(nullif(p.display_name, ''), p.full_name),
         p.avatar_path,
         p.instagram,
         greatest(a.created_at, b.created_at)
  from public.crush_pokes a
  join public.crush_pokes b on b.from_id = a.to_id and b.to_id = a.from_id
  join public.profiles p on p.id = a.to_id
  where a.from_id = auth.uid()
    and exists (select 1 from public.crush_profiles me where me.student_id = auth.uid() and me.suspended_at is null)
  order by 5 desc;
$$;

-- Quantas pessoas me cutucaram e eu ainda não cutuquei de volta (só o número, nunca quem).
create or replace function public.crush_secret_admirers()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.crush_pokes k
  where k.to_id = auth.uid()
    and exists (select 1 from public.crush_profiles me where me.student_id = auth.uid() and me.suspended_at is null)
    and not exists (select 1 from public.crush_pokes back where back.from_id = auth.uid() and back.to_id = k.from_id);
$$;

revoke execute on function public.crush_adult(uuid)           from public, anon, authenticated;
revoke execute on function public.crush_eligible()            from public, anon;
revoke execute on function public.crush_candidates()          from public, anon;
revoke execute on function public.crush_matches()             from public, anon;
revoke execute on function public.crush_secret_admirers()     from public, anon;
grant execute on function public.crush_eligible()             to authenticated;
grant execute on function public.crush_candidates()           to authenticated;
grant execute on function public.crush_matches()              to authenticated;
grant execute on function public.crush_secret_admirers()      to authenticated;
