-- Módulo 7 (bot básico): trava de envio da whatsapp_outbox.
--
-- O drenador (/api/cron/whatsapp-outbox e o "empurrão" do webhook) pega UMA mensagem
-- por vez com claim_whatsapp_outbox(). A função:
--   1. serializa quem está drenando (advisory lock da transação): duas execuções
--      ao mesmo tempo nunca furam os tetos nem encostam uma mensagem na outra;
--   2. confere os tetos por hora/dia contando enviadas + a que estiver em envio;
--   3. respeita o intervalo mínimo desde o último envio (anti-banimento, plano seção 6);
--   4. reserva a mensagem por alguns segundos (locked_until) e soma a tentativa.
-- Se o processo morrer no meio, a reserva vence e a mensagem volta para a fila.

alter table public.whatsapp_outbox
  add column locked_until timestamptz;   -- reserva do drenador; null = livre

comment on column public.whatsapp_outbox.locked_until is
  'Reserva do drenador da fila (claim_whatsapp_outbox). Passou do horário, a mensagem volta a ficar livre.';

create or replace function public.claim_whatsapp_outbox(
  p_max_per_hour    integer,
  p_max_per_day     integer,
  p_only_replies    boolean default false,
  p_min_gap_seconds integer default 3,
  p_lease_seconds   integer default 120
)
returns setof public.whatsapp_outbox
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_hour   integer;
  v_day    integer;
  v_id     uuid;
begin
  -- Só um drenador por vez decide (a trava some no fim da transação).
  if not pg_try_advisory_xact_lock(hashtext('whatsapp_outbox_claim')) then
    return;
  end if;

  -- Já tem mensagem em envio, ou a última saiu há menos que o intervalo mínimo? Espera.
  if exists (
    select 1 from public.whatsapp_outbox
    where (status = 'pending' and locked_until > now())
       or (status = 'sent' and sent_at > now() - make_interval(secs => greatest(p_min_gap_seconds, 0)))
  ) then
    return;
  end if;

  select count(*) filter (where sent_at > now() - interval '1 hour'),
         count(*)
    into v_hour, v_day
  from public.whatsapp_outbox
  where status = 'sent' and sent_at > now() - interval '24 hours';

  if v_hour >= p_max_per_hour or v_day >= p_max_per_day then
    return;
  end if;

  select o.id into v_id
  from public.whatsapp_outbox o
  where o.status = 'pending'
    and o.not_before <= now()
    and (o.locked_until is null or o.locked_until <= now())
    and (not p_only_replies or o.is_reply)
  order by o.priority, o.not_before, o.created_at
  limit 1
  for update skip locked;

  if v_id is null then
    return;
  end if;

  return query
    update public.whatsapp_outbox
       set locked_until = now() + make_interval(secs => greatest(p_lease_seconds, 30)),
           attempts     = attempts + 1
     where id = v_id
    returning *;
end $$;

comment on function public.claim_whatsapp_outbox(integer, integer, boolean, integer, integer) is
  'Reserva a próxima mensagem da fila do WhatsApp respeitando tetos, intervalo e janela (só service role).';

-- Só o servidor (service role) drena a fila.
revoke execute on function public.claim_whatsapp_outbox(integer, integer, boolean, integer, integer)
  from public, anon, authenticated;
grant execute on function public.claim_whatsapp_outbox(integer, integer, boolean, integer, integer)
  to service_role;
