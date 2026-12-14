# Matéria das provas

Substituiu "Materiais" em dez/2026. Para cada matéria, o que cai em cada prova
(P1, P2, PF...), com data, local e anexos oficiais. **Não é banco de estudo**: nada de
resumos ou provas antigas (decisão do Rafael: o portal não concorre com app de estudo).

- Aluno: `/[semestre]/provas` (só publicadas; prova de grupo prático aparece só para o grupo).
- Representação: `/admin/provas` (criar, editar, anexos, excluir).
- Links antigos `/materiais` redirecionam (next.config.ts).
- Migrations: `20261214100000_materia_provas.sql` (tabelas, Agenda, RLS, bucket) e
  `20261214100100_remover_materiais.sql` (remove a tabela antiga; aplicar após o deploy).

## Modelo de dados

### `public.exams`

| Coluna | Tipo | Observação |
|---|---|---|
| `subject_id` | uuid | **obrigatório**. O `semester_id` é preenchido pelo banco a partir da matéria. |
| `kind` | text | `p1`, `p2`, `p3`, `pf` (prova final), `recuperatoria`, `extraordinaria`, `outra` |
| `label` | text, 2-60 | complemento ("prática", "teórica"). Obrigatório quando `kind = 'outra'` (vira o nome: "OSCE"). |
| `practical_group_id` | uuid | null = turma toda |
| `starts_at` / `ends_at` | timestamptz | null = data ainda não divulgada. `ends_at` só com `starts_at`. |
| `all_day` | bool | true quando só se sabe o dia (sem hora) |
| `location` | text ≤120 | |
| `content_md` | text ≤8000 | o que cai. Um tema por linha com `- `; `**negrito**`; `1.` para lista numerada |
| `status` | text | `publicado` (padrão) ou `rascunho` (só a representação vê) |
| `source` | text | `site` (padrão) ou `whatsapp` (publicado pelo bot) |
| `created_by` / `updated_by` | uuid | quem publicou. O bot (service_role) deve mandar o `profiles.id` de quem deu o OK. |
| `calendar_event_id` | uuid | **não mexer**: o banco cuida |

Uma prova por combinação `(subject_id, kind, practical_group_id, lower(label))`
(índice único `exams_slot_uq`, erro `23505` se repetir). Para "atualizar a P1 de
Anatomia", procure por essa combinação e faça `update`; se não existir, `insert`.

Nome para exibir: `public.exam_display_name(kind, label)` no SQL ou `examName()` em
`src/lib/exams.ts` ("P1", "P2 · prática", "Prova final", "OSCE").

### `public.exam_files`

Anexos (lista de temas, edital, PDF da faculdade): `exam_id`, `title` (2-140) e **ou**
`url` (http/https) **ou** `file_path` no bucket privado `provas` (+ `file_name`,
`file_size` ≤ 25 MB, `mime_type`). Caminho do arquivo: `<exam_id>/<aleatório>-<nome>`.
Download pelo portal: `/api/arquivos/prova/<file_id>`.

## Agenda (automático)

- Publicada **com data** → cria/atualiza um `calendar_events` `kind='prova'`, título
  "P1 · Anatomia", descrição com o começo da matéria.
- Mudou data/local **na Agenda** → a prova acompanha.
- Rascunho, sem data ou excluída → o evento fica **cancelado** (o .ics avisa os celulares).

## WhatsApp

`queueExamWhatsApp(supabase, exam, semesterCode)` em `src/lib/exams/fanout.ts` põe a
mensagem na `whatsapp_outbox` (turma toda → grupo geral; grupo prático → subgrupo).
Idempotente: `source = exam:<id>:<versão>`; só reenvia ("Prova atualizada") se mudar
data, local, matéria ou grupo. O site chama ao publicar com "Avisar no grupo" marcado;
o bot deve chamar a mesma função depois do OK no privado.

## Permissões

- Leitura: aluno aprovado, só `status = 'publicado'` (anexos idem).
- Escrita: só `is_staff()` (delegado e admin). O bot usa o cliente de serviço.
- Professores não veem nem publicam (por enquanto).
