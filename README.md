# Portal da Turma

Portal web da turma (Next.js + Supabase) integrado a um bot de WhatsApp (Z-API) e IA (Gemini).
O plano completo, com fases e decisões, está em [`docs/plan.md`](docs/plan.md).

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + componentes shadcn/ui
- Supabase: Postgres com RLS, Auth (código por e-mail) e Storage (fotos)
- Z-API (WhatsApp), Resend (e-mail), Gemini Flash com fallback Groq (IA)
- Deploy na Vercel; agendamentos via `pg_cron` do Supabase

## Rodando localmente

Pré-requisito: Node.js 20 ou mais novo.

```bash
npm install
cp .env.example .env.local   # preencha as variáveis (veja abaixo)
npm run dev                  # http://localhost:3000
```

### Variáveis mínimas para o módulo 0

| Variável | Onde pegar |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | Mesma tela (`sb_secret_...`). **Secreta: nunca comite nem cole em chat** |

As demais variáveis do `.env.example` entram conforme cada módulo for implementado.

## Banco de dados

O schema fica em `supabase/migrations/`. Para aplicar no projeto do Supabase:

```bash
npx supabase login                         # abre o navegador
npx supabase link --project-ref <ref>      # o <ref> é o código na URL do projeto
npx supabase db push                       # aplica as migrations
```

Depois, rode o conteúdo de `supabase/seed.sql` no SQL Editor do Supabase
(ajuste antes as datas do semestre) e gere os tipos quando o schema mudar:

```bash
SUPABASE_PROJECT_ID=<ref> npm run db:types
```

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Gera os tipos de rota e roda o TypeScript |
| `npm run db:types` | Regera `src/types/database.ts` a partir do Supabase |

## Estrutura

```
src/
  app/                 rotas (App Router). /[semestre] = /1a, /2a...
  components/ui/       componentes base (shadcn/ui)
  components/layout/   navegação, seletor de semestre
  lib/supabase/        clientes: browser, server (RLS) e service (chave secreta)
  lib/auth/guards.ts   requireStudent() / requireStaff()
  proxy.ts             renova a sessão e protege as páginas fechadas
supabase/
  migrations/          schema versionado
  seed.sql             semestre inicial, grupos práticos, temas de enquete
```

Componentes shadcn novos: `npx shadcn@latest add <componente>`.
