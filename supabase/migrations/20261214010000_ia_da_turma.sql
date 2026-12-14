-- =====================================================================
-- IA da turma (secretária no WhatsApp)
-- - search_kb_any: busca nas perguntas frequentes com QUALQUER palavra da dúvida
--   (a search_kb exige todas, e dúvida escrita do jeito do aluno quase nunca bate).
-- - Interruptor da IA no painel (app_settings.bot_ai_enabled).
-- - Índice para contar as respostas da IA (tetos diários).
-- =====================================================================

create or replace function public.search_kb_any(p_query text, p_limit integer default 4)
returns table (chunk_id uuid, document_id uuid, title text, url text, content text, rank real)
language plpgsql stable security definer set search_path = '' as $$
declare
  q tsquery;
begin
  -- "quando abre a matrícula" → 'abr' | 'matricul' (sem palavras vazias, com radical)
  q := nullif(replace(plainto_tsquery('portuguese', coalesce(p_query, ''))::text, ' & ', ' | '), '')::tsquery;
  if q is null then
    return;
  end if;
  return query
    select c.id, d.id, d.title, d.url, c.content, ts_rank(c.fts, q) as rank
    from public.kb_chunks c
    join public.kb_documents d on d.id = c.document_id
    where d.is_active and c.fts @@ q
    order by rank desc
    limit least(greatest(coalesce(p_limit, 4), 1), 10);
end $$;
revoke execute on function public.search_kb_any(text, integer) from public, anon, authenticated;
grant execute on function public.search_kb_any(text, integer) to service_role;

insert into public.app_settings (key, value) values ('bot_ai_enabled', 'true'::jsonb)
on conflict (key) do nothing;

create index if not exists bot_messages_ai_idx on public.bot_messages (created_at desc)
  where direction = 'out' and kind = 'ai';
