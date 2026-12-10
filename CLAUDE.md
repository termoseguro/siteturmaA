@AGENTS.md

# Regras do projeto

- Idioma: interface, textos e comentários em português do Brasil.
- Plano e decisões: `docs/plan.md`. Implementar um módulo por vez, na ordem do plano.
- Privacidade: NUNCA enviar telefone, e-mail ou data de nascimento de alunos para APIs de IA.
  Dados sensíveis ficam em `student_private`; colegas só os veem via `get_directory()`.
- WhatsApp (Z-API): o bot fala em grupos; no privado só responde quem escreveu primeiro.
  Todo envio passa pela fila `whatsapp_outbox` (limites anti-banimento, plano seção 6).
- Supabase: `lib/supabase/server.ts` (RLS do aluno) por padrão; `service.ts` (ignora RLS)
  só em webhooks, crons e leituras não sensíveis.
- Schema muda só por nova migration em `supabase/migrations/`; depois regenerar `src/types/database.ts`.
- Cache Components está desligado de propósito (ver `next.config.ts`).
- Antes de entregar: `npm run lint`, `npm run typecheck` e `npm run build`.

- Design: antes de mexer em UI, siga as skills `.claude/skills/impeccable` e `.claude/skills/hallmark` e o `docs/design.md`.
