# Plano — Portal da Turma + Bot de WhatsApp

> Status: **aguardando aprovação**. Nenhum código de implementação foi escrito.
> Arquivos deste plano: `docs/plan.md`, `supabase/schema.sql`, `.env.example`.

---

## 1. Princípios de arquitetura

| Decisão | Escolha | Motivo |
|---|---|---|
| App única | Next.js (App Router) na Vercel servindo site, painel admin, API e webhooks | Um deploy, uma linguagem, free tier |
| Banco/Auth/Storage | Supabase (Postgres + RLS + Storage `avatars` privado) | RLS protege dados pessoais mesmo se a API vazar uma query |
| Motor WhatsApp | **Z-API** (plano que você já paga, com uma instância nova e **chip dedicado** para o bot). Toda a comunicação passa por `lib/whatsapp/provider.ts`, então trocar de provedor depois afeta um arquivo só | Sem servidor 24/7 para manter: a Z-API hospeda a sessão do WhatsApp, e a Vercel só recebe webhooks e chama a REST API |
| Agendamentos | `pg_cron` + `pg_net` do Supabase chamando rotas `/api/cron/*` (a cada 5 min e diário às 8h BRT) | O cron do plano Hobby da Vercel roda no máximo 1x/dia, e enquetes precisam de checagem a cada poucos minutos |
| IA | Gemini Flash (SDK `@google/genai`) com saída JSON estruturada; Groq como fallback via interface `LLMProvider` | Grátis no volume de uma turma; o modelo fica em variável de ambiente para trocar sem deploy |
| Base de conhecimento | Fase 1: busca full‑text em português (`tsvector`). Fase 2: + embeddings (`pgvector`, 768 dims) em busca híbrida | FTS já resolve uma base pequena e não gasta cota de embeddings |
| Privacidade com IA | Camada `lib/ai/sanitize.ts` obrigatória: o prompt só recebe texto da dúvida + trechos públicos da base. Telefones/e‑mails/datas são removidos por regex antes do envio | Requisito: nunca enviar dados pessoais à IA gratuita |
| Separação de dados sensíveis | Telefone, e‑mail e nascimento ficam em `student_private`, com RLS só para o próprio aluno e a equipe. O carômetro lê por função `get_directory()`, que esconde o contato quando o aluno ativou a privacidade | Evita vazamento por um `select *` esquecido |
| Anonimato | Ouvidoria **não grava autor**; o rate limit fica em tabela separada sem ligação com o ticket. Enquetes gravam `requested_by_student_id`, visível só para a equipe | Anônimo de verdade onde precisa ser; rastreável onde há risco de trote |

### Fluxo de um aviso (publicação única)
```
Painel admin → INSERT announcements (status=published)
  → (server action) fan-out:
     1. site: já visível via RLS
     2. WhatsApp: grupo geral OU subgrupos dos grupos práticos alvo → whatsapp_outbox (fila com limites)
     3. Resend: se is_official/urgent → e-mail para alunos aprovados → announcement_deliveries
     4. KB: upsert em kb_documents (source_type='announcement') → o chatbot passa a "saber"
```

### Fluxo de uma enquete
```
Aluno (DM, texto/áudio) → /api/webhooks/zapi?secret=…   (webhook "ao receber" da Z-API)
  → áudio? transcreve (Gemini multimodal) → texto
  → IA (JSON): {category, topic_key, question, options[], is_duplicate_of?}
  → dedup: polls abertos/recentes com mesmo topic_key
  → clima_sala: cooldown ok? → POST /send-poll no grupo (status=open, guarda messageId)
  → oficial_academica: rascunho no DM do delegado (pending_approval) → "OK 123" → publica com prazo + quórum
Votos (webhook ReceivedCallback com pollVote{pollMessageId, options[].name} + participantPhone)
  → poll_votes (upsert por eleitor; opção mapeada pelo nome; voto pode mudar)
  → gatilho de alerta atingido? DM silencioso ao delegado (uma vez)
Cron 5 min → falta 1h e sem quórum? lembrete único │ prazo acabou? fecha → resumo no grupo
  → aba "Decisões" (view) → dossiê (texto/PDF) no painel se oficial
```

---

## 2. Fase 1 — MVP para lançar antes da eleição

**Objetivo:** algo que a turma inteira use na primeira semana e que mostre valor visível (contato, datas e avisos num lugar só, e um bot que responde).
**Meta de prazo:** eleição prevista para fev/mar 2027, então o MVP precisa estar no ar até **o fim de janeiro de 2027**. São 3 a 4 semanas de trabalho, um módulo por vez, com folga para testar com um grupo pequeno antes de abrir para a turma.

| # | Módulo | Entrega |
|---|---|---|
| 0 | **Fundação** | Projeto Next.js + Tailwind + shadcn/ui, clientes Supabase (browser/server/service), migrations, layout mobile‑first, tema, middleware de auth |
| 1 | **Multi‑semestre** | Tabela `semesters`, rotas `/[semestre]` (`/1a`, `/2a`…), redirect de `/` para o semestre ativo, seletor de histórico |
| 2 | **Cadastro, login e aprovação** | Login por magic link/OTP de e‑mail (Supabase Auth), formulário de perfil com foto (Storage), código de convite **ou** fila de aprovação do delegado |
| 3 | **Carômetro** | Grade de cards com foto, filtro por grupo prático e tags, botão `wa.me`, alternância de privacidade do próprio contato |
| 4 | **Central de Avisos** | CRUD admin, segmentação (turma toda / grupos práticos), disparo WhatsApp + e‑mail urgente via Resend, entrada automática na base de conhecimento |
| 5 | **Calendário vivo** | CRUD de provas/entregas/feriados, página de agenda, `/api/calendar.ics?token=…` (token pessoal, revogável) |
| 6 | **Links rápidos / burocracia** | CRUD de links e passo a passo (secretaria, atestado, mensalidade, materiais, mapa de salas) |
| 7 | **Bot básico** | Nova instância na Z-API, webhook "ao receber" com segredo na URL, menu rápido (Provas, Materiais, Horários/salas, Falar com o delegado), encaminhamento de dúvidas ao delegado |
| 8 | **Chatbot de base fechada** | Busca FTS na `kb_chunks`; Gemini responde **só** com os trechos recuperados e devolve JSON `{answer, used_sources[], confident}`; sem fonte ou pouca confiança → "ainda não há confirmação oficial" + oferta de encaminhar |
| 9 | **Aniversariantes** | Cron diário 08:00 BRT → mensagem no grupo, com log para não repetir |
| 10 | **Teste de enquetes** (1 dia) | A Z-API documenta envio de enquete (`send-poll`, só para grupos) e o webhook de voto (`pollVote`). Falta confirmar três detalhes que a documentação não diz: se `options` traz a seleção completa ou só a mudança, como chega um voto retirado, e se `participantPhone` vem preenchido quando o WhatsApp usa o id `@lid` no lugar do número |

**Fica de fora da Fase 1 de propósito:** faltômetro, mural, clube de benefícios, ouvidoria, demandas, enquetes completas e embeddings.

**Custo de infraestrutura com a Z-API:** some a VM 24/7 (Oracle/VPS). Fica só o domínio, mais a instância extra na Z-API se o seu plano cobrar por instância. O schema já cria todas as tabelas para não precisar de migração destrutiva depois.

> Se o teste do item 10 passar com folga, dá para antecipar para a Fase 1 as **enquetes `clima_sala` automáticas** (pedido por texto → IA → publicação → resumo no fechamento). É a funcionalidade que mais chama atenção numa campanha.

## 3. Fase 2 — Expansão pós‑eleição

| # | Módulo | Entrega |
|---|---|---|
| 11 | **Enquetes inteligentes completas** | Áudio → transcrição, triagem IA, dedup, cooldown por tema, aprovação do delegado com "OK <id>", quórum real, lembrete único, alerta silencioso por gatilho, fechamento automático |
| 12 | **Decisões da Turma + dossiê** | Aba somente‑leitura (view `poll_results`), dossiê formal em texto e PDF (`@react-pdf/renderer`) no painel |
| 13 | **Faltômetro** | Matérias com carga horária e limite (padrão 25%), lançamento de faltas pelo aluno, barra de margem, aviso quando faltar pouco |
| 14 | **Horários e salas** | Grade semanal por grupo prático (alimenta o menu do bot e a base de conhecimento) |
| 15 | **Ouvidoria anônima + painel de demandas** | Envio sem autor, triagem pelo delegado, conversão em demanda pública com histórico de status |
| 16 | **Mural** | Compras coletivas (lotes, prazo, interessados) e caronas (bairro, horário, vagas) |
| 17 | **Clube de benefícios** | Parceiros, cupons, validade, visível só para aprovados |
| 18 | **IA melhorada** | Embeddings `gemini-embedding-001` (768 dims) + busca híbrida, fallback automático para Groq, upload de PDFs/documentos para a base |
| 19 | **Observabilidade** | Painel de entregas (falhas de WhatsApp/e‑mail), log de auditoria, export CSV |

---

## 4. Estrutura de pastas (Next.js App Router)

```
turma/
├─ .env.example
├─ next.config.ts
├─ tailwind.config.ts
├─ components.json                     # shadcn/ui
├─ middleware.ts                       # refresh de sessão Supabase + proteção de rotas
├─ supabase/
│  ├─ config.toml
│  ├─ schema.sql                       # referência consolidada (este plano)
│  ├─ migrations/                      # 0001_init.sql, 0002_... (geradas a partir do schema)
│  └─ seed.sql                         # semestre 1A, grupos práticos, tópicos de enquete
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx
│  │  ├─ page.tsx                      # redirect → /{semestre ativo}
│  │  ├─ (auth)/
│  │  │  ├─ login/page.tsx
│  │  │  ├─ auth/callback/route.ts
│  │  │  ├─ cadastro/page.tsx          # completar perfil + código de convite
│  │  │  └─ aguardando/page.tsx        # cadastro pendente de aprovação
│  │  ├─ [semestre]/                   # /1a, /2a ... (validado contra semesters.code)
│  │  │  ├─ layout.tsx                 # nav inferior mobile + seletor de semestre
│  │  │  ├─ page.tsx                   # home: próximos eventos + últimos avisos
│  │  │  ├─ avisos/page.tsx
│  │  │  ├─ avisos/[id]/page.tsx
│  │  │  ├─ carometro/page.tsx
│  │  │  ├─ calendario/page.tsx
│  │  │  ├─ faltas/page.tsx            # Fase 2
│  │  │  ├─ horarios/page.tsx          # Fase 2
│  │  │  ├─ utilidades/page.tsx        # links + burocracia
│  │  │  ├─ mural/page.tsx             # Fase 2
│  │  │  ├─ beneficios/page.tsx        # Fase 2
│  │  │  ├─ ouvidoria/page.tsx         # Fase 2
│  │  │  ├─ demandas/page.tsx          # Fase 2 (público)
│  │  │  └─ decisoes/page.tsx          # Fase 2
│  │  ├─ perfil/page.tsx               # editar dados, privacidade, link do .ics
│  │  ├─ admin/
│  │  │  ├─ layout.tsx                 # guarda: role in (delegate, admin)
│  │  │  ├─ page.tsx                   # dashboard
│  │  │  ├─ alunos/page.tsx            # aprovação, grupos, papéis
│  │  │  ├─ convites/page.tsx
│  │  │  ├─ semestres/page.tsx         # criar semestre, definir ativo, grupos práticos
│  │  │  ├─ avisos/page.tsx  avisos/novo/page.tsx
│  │  │  ├─ calendario/page.tsx
│  │  │  ├─ materias/page.tsx          # Fase 2
│  │  │  ├─ links/page.tsx
│  │  │  ├─ base-conhecimento/page.tsx
│  │  │  ├─ perguntas/page.tsx         # dúvidas encaminhadas pelo bot
│  │  │  ├─ enquetes/page.tsx  enquetes/[id]/dossie/page.tsx   # Fase 2
│  │  │  ├─ ouvidoria/page.tsx  demandas/page.tsx              # Fase 2
│  │  │  ├─ parceiros/page.tsx                                 # Fase 2
│  │  │  └─ whatsapp/page.tsx          # status da instância, QR code, grupos vinculados
│  │  └─ api/
│  │     ├─ calendar.ics/route.ts      # GET ?token=
│  │     ├─ webhooks/
│  │     │  ├─ zapi/route.ts           # ao receber (mensagens, áudio, votos), status, desconexão
│  │     │  └─ resend/route.ts         # bounces (opcional)
│  │     ├─ cron/
│  │     │  ├─ birthdays/route.ts      # diário 08:00 BRT
│  │     │  ├─ polls/route.ts          # a cada 5 min: lembretes, fechamento
│  │     │  └─ deliveries/route.ts     # a cada minuto: drena whatsapp_outbox respeitando limites + retry
│  │     └─ admin/polls/[id]/dossier.pdf/route.ts               # Fase 2
│  ├─ components/
│  │  ├─ ui/                           # shadcn (gerado)
│  │  ├─ layout/                       # BottomNav, SemesterSwitcher, Header
│  │  ├─ students/                     # StudentCard, DirectoryFilters, AvatarUpload
│  │  ├─ announcements/  calendar/  absences/  polls/  board/  admin/
│  ├─ lib/
│  │  ├─ supabase/{client,server,service,middleware}.ts
│  │  ├─ auth/guards.ts                # requireStudent(), requireStaff()
│  │  ├─ semesters.ts
│  │  ├─ env.ts                        # validação das variáveis com zod
│  │  ├─ whatsapp/
│  │  │  ├─ provider.ts                # interface WhatsAppProvider (sendText, sendPoll, sendOptionList...)
│  │  │  ├─ zapi-client.ts             # implementação Z-API (header Client-Token)
│  │  │  ├─ outbox.ts                  # fila única de saída: intervalo, tetos, janela de silêncio
│  │  │  ├─ webhook-schema.ts          # zod dos payloads
│  │  │  ├─ router.ts                  # despacha evento → handler
│  │  │  └─ handlers/{menu,qa,poll-request,poll-vote,delegate-commands}.ts
│  │  ├─ ai/
│  │  │  ├─ provider.ts                # interface LLMProvider
│  │  │  ├─ gemini.ts  groq.ts         # implementações + fallback
│  │  │  ├─ sanitize.ts                # remove PII antes de qualquer prompt
│  │  │  ├─ prompts/{qa,poll-triage,poll-summary}.ts
│  │  │  └─ schemas.ts                 # zod/JSON schema das saídas estruturadas
│  │  ├─ kb/{ingest,search}.ts         # chunking + FTS (+ vetores na Fase 2)
│  │  ├─ polls/{triage,publish,quorum,close,dossier}.ts
│  │  ├─ announcements/fanout.ts
│  │  ├─ email/{resend,templates/}.tsx
│  │  ├─ calendar/ics.ts               # gerador iCalendar (lib ical-generator)
│  │  └─ utils/{phone,dates,rate-limit}.ts
│  ├─ server/actions/                  # server actions por domínio
│  └─ types/database.ts                # gerado: supabase gen types typescript
└─ tests/                              # vitest (lib/) + playwright (fluxos críticos)
```

---

## 5. Riscos e decisões em aberto

1. **Detalhes do voto na Z-API.** O suporte existe (envio e webhook de voto), mas três comportamentos precisam do teste de 1 dia (item 10). Se o webhook mandar só a mudança, o código guarda o histórico e recalcula a seleção do eleitor. Se `participantPhone` vier vazio por causa do `@lid`, o voto entra no total mas sem ligar ao aluno (`student_id` nulo), o que não atrapalha o quórum.
2. **Enquete só em grupo.** A Z-API não envia enquete no privado, então o rascunho de pauta oficial vai ao delegado como texto, e só a versão aprovada vira enquete no grupo.
3. **Risco de banimento do número (vale para qualquer provedor não oficial).** Use chip dedicado, aquecimento gradual, nada de disparo em massa por DM. Avisos segmentados vão preferencialmente para **subgrupos de WhatsApp por grupo prático**, não para DMs individuais.
4. **Free tier da IA.** As cotas mudam com frequência. O modelo fica em `GEMINI_MODEL`, o fallback Groq vem já na Fase 1 como opção, e as respostas do menu rápido são servidas do banco sem IA.
5. **Fuso horário.** Tudo é gravado em `timestamptz` e exibido em `America/Sao_Paulo`. Os crons em UTC são convertidos (08:00 BRT = 11:00 UTC).
6. **LGPD.** Termo de consentimento no cadastro (`consent_at`), exclusão de conta a pedido e aniversário mostrado só como dia/mês.

## 6. Proteção do número contra banimento

O bot usa um número não oficial (Z-API). O WhatsApp bane números que parecem spam: muitas mensagens iguais, para muita gente, em pouco tempo, ou para quem não tem o número salvo. As regras abaixo viram código (`lib/whatsapp/outbox.ts`), não boa vontade.

**Regra de ouro: o bot fala em grupos, não no privado de dezenas de pessoas.**

| Situação | Como o bot faz |
|---|---|
| Aviso para a turma toda | **1 mensagem** no grupo geral |
| Aviso para um grupo prático | **1 mensagem** no subgrupo de WhatsApp daquele grupo prático (por isso os subgrupos) |
| Aviso urgente/oficial | Grupo + **e‑mail** (Resend). Nunca DM em massa |
| Parabéns de aniversário | 1 mensagem no grupo, juntando todos os aniversariantes do dia |
| Enquetes, lembrete de quórum, resultado | Sempre no grupo, com no máximo 1 lembrete por enquete |
| Privado | **Só responde** quem escreveu primeiro (chatbot, pedido de enquete). Alertas e rascunhos vão só para o delegado |

**Limites no código (fila de envio única para tudo que sai):**
- Intervalo aleatório de 3 a 8 s entre mensagens (o `delayMessage` da Z‑API) e simulação de "digitando".
- Teto configurável por hora e por dia (`WA_MAX_MSGS_PER_HOUR`, `WA_MAX_MSGS_PER_DAY`). Passou do teto, a fila espera em vez de disparar.
- Nada de mensagem idêntica repetida: cada envio leva o nome/contexto de quem recebe.
- Janela de silêncio das 22h às 7h (exceto resposta a quem escreveu).
- Botão de pausa geral do bot no painel (`app_settings.bot_enabled`).

**Antes de ligar o bot:**
1. Chip novo e dedicado, com WhatsApp **Business** e foto, nome e descrição do bot.
2. **Aquecimento de 1 a 2 semanas**: usar o número normalmente (conversas reais, entrar nos grupos) antes de qualquer automação. Dá tempo, porque o MVP só abre no fim de janeiro.
3. O bot entra nos grupos como **membro adicionado por um admin**, nunca por link em massa.
4. Pedir para a turma **salvar o contato** do bot (número salvo reduz denúncias).
5. Mensagem de boas-vindas explicando o que o bot faz e como silenciar.

**Plano B:** se o número for restrito, os avisos continuam no site e por e‑mail, e o bot volta com outro chip. Nada da turma depende só do WhatsApp.

## 7. Decisões tomadas (2026-12-09)

- **Eleição:** fev/mar 2027 → MVP no ar até o fim de janeiro de 2027.
- **Login:** por e‑mail com **código de 6 dígitos** (OTP do Supabase). Funciona melhor no celular que o link mágico, que às vezes abre no navegador errado. Login pelo WhatsApp fica para depois.
- **Segmentação:** subgrupos de WhatsApp por grupo prático. Nada de DM em massa (ver seção 6).
- **Quórum:** padrão de **50% + 1 dos alunos aprovados no portal**, ajustável por enquete. Só vale para pautas oficiais. Enquetes de clima da sala não exigem quórum.
- **Enquetes de clima da sala na Fase 1:** antecipar se o teste da Z‑API passar.
