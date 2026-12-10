-- =====================================================================
-- Agendamento da fila de saída do WhatsApp (módulo 7). NÃO é migration:
-- rode à mão no SQL Editor do Supabase quando o bot for ligado.
--
-- Pré-requisitos:
--   1. Migration 20261209... (init) e 20261210000000_whatsapp_outbox_claim.sql aplicadas.
--   2. Extensões pg_cron e pg_net habilitadas (Dashboard → Database → Extensions).
--   3. CRON_SECRET configurado na Vercel (o mesmo valor vai para o Vault abaixo).
--
-- A rota manda no máximo 5 mensagens por chamada, com intervalo aleatório
-- (WA_MIN/MAX_DELAY_SECONDS), e respeita bot_enabled, janela de silêncio e tetos.
-- Chamar a cada minuto é seguro: sem nada na fila, a rota só confere e sai.
-- =====================================================================

-- 1) Segredos no Vault (uma vez só; se já existirem do init, pule).
-- select vault.create_secret('https://SEU-DOMINIO', 'app_url');      -- sem barra no fim
-- select vault.create_secret('<CRON_SECRET>',       'cron_secret');

-- 2) Agenda: a cada minuto.
select cron.schedule(
  'whatsapp-outbox',
  '* * * * *',
  $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/cron/whatsapp-outbox',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
  $$
);

-- Conferir execuções:
--   select * from cron.job where jobname = 'whatsapp-outbox';
--   select * from cron.job_run_details order by start_time desc limit 20;
--   select id, status_code, left(content::text, 300) from net._http_response order by created desc limit 20;
--
-- Pausar sem apagar (prefira o botão "Pausar bot" do painel, que também segura as respostas):
--   select cron.alter_job((select jobid from cron.job where jobname = 'whatsapp-outbox'), active := false);
--
-- Remover:
--   select cron.unschedule('whatsapp-outbox');
--
-- O init.sql cita uma rota '/api/cron/deliveries': ela não existe. A fila é drenada por
-- '/api/cron/whatsapp-outbox' (esta). Não agende as duas.
