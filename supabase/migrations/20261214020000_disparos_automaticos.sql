-- =====================================================================
-- Disparos automáticos do bot nos grupos (resumo da semana, véspera de prova,
-- agenda atualizada, reunião marcada, vaquinha aberta, materiais novos,
-- aniversariantes). Cada disparo tem uma chave única: o cron roda a cada
-- minuto e nunca manda a mesma coisa duas vezes.
-- =====================================================================

create table public.bot_auto_posts (
  key         text primary key,               -- 'weekly:2026-12-14:<grupo>', 'event:<id>:<seq>'...
  kind        text not null,                  -- weekly | eve | calendar | meeting | fund | materials | birthday
  created_at  timestamptz not null default now()
);
create index bot_auto_posts_created_idx on public.bot_auto_posts (created_at desc);

alter table public.bot_auto_posts enable row level security;
create policy "auto_posts: staff read" on public.bot_auto_posts for select to authenticated using (public.is_staff());

-- Neste projeto tabela nova não recebe GRANT automático.
grant select on public.bot_auto_posts to authenticated;
grant select, insert, update, delete on public.bot_auto_posts to service_role;

-- Quais disparos estão ligados (o painel IA da turma muda). Ausente = ligado.
insert into public.app_settings (key, value) values (
  'bot_automations',
  '{"weekly": true, "eve": true, "calendar": true, "meeting": true, "fund": true, "materials": true, "birthday": true}'::jsonb
) on conflict (key) do nothing;
