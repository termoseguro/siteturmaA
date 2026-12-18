/**
 * Turma fictícia para a auditoria da IA (nada disso existe no portal de verdade).
 * Datas relativas a "agora", para que "amanhã", "semana que vem" etc. façam sentido.
 * Fuso fixo -03:00 (Brasília, sem horário de verão).
 */

import type { Tables } from "./fixture-db";

export const AUDIT_SEMESTER = { id: "sem-audit", code: "2a", label: "2027.1 (2º semestre)", starts_on: "", ends_on: "" };
export const AUDIT_GROUPS = { g1: "pg-1", g2: "pg-2", g3: "pg-3" } as const;
export const AUDIT_STUDENT = "stu-audit";

const OFFSET_MS = 3 * 3600_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** Data local (Brasília) de hoje + n dias, "AAAA-MM-DD". */
function localYmd(now: Date, plusDays: number): string {
  const d = new Date(now.getTime() - OFFSET_MS + plusDays * 86_400_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
/** Hoje + n dias às HH:MM (Brasília) → ISO UTC. */
function at(now: Date, plusDays: number, hm: string): string {
  return new Date(`${localYmd(now, plusDays)}T${hm}:00-03:00`).toISOString();
}
/** Próximo dia da semana (0=domingo) a partir de amanhã. */
function nextWeekday(now: Date, wd: number): number {
  const today = new Date(now.getTime() - OFFSET_MS).getUTCDay();
  return ((wd - today + 7) % 7) || 7;
}

export function auditFixtures(now: Date): { tables: Tables; semester: typeof AUDIT_SEMESTER } {
  const semester = { ...AUDIT_SEMESTER, starts_on: localYmd(now, -60), ends_on: localYmd(now, 120) };
  const S = { anato: "sub-anato", bioq: "sub-bioq", histo: "sub-histo", fisio: "sub-fisio", embrio: "sub-embrio" };
  const subjects = [
    { id: S.anato, semester_id: semester.id, name: "Anatomia II", max_absences: 12 },
    { id: S.bioq, semester_id: semester.id, name: "Bioquímica", max_absences: 9 },
    { id: S.histo, semester_id: semester.id, name: "Histologia", max_absences: 9 },
    { id: S.fisio, semester_id: semester.id, name: "Fisiologia I", max_absences: 12 },
    { id: S.embrio, semester_id: semester.id, name: "Embriologia", max_absences: 6 },
  ];
  const practical_groups = [
    { id: AUDIT_GROUPS.g1, semester_id: semester.id, name: "Grupo 1" },
    { id: AUDIT_GROUPS.g2, semester_id: semester.id, name: "Grupo 2" },
    { id: AUDIT_GROUPS.g3, semester_id: semester.id, name: "Grupo 3" },
  ];

  // Grade: segunda a sexta (weekday 1..5), aula prática de Anatomia por grupo.
  const cls = (weekday: number, sub: string, s: string, e: string, room: string, group: string | null = null) => ({
    weekday,
    subject_id: sub,
    starts_at: s,
    ends_at: e,
    room,
    notes: null,
    practical_group_id: group,
  });
  const class_schedule = [
    cls(1, S.anato, "07:30", "09:10", "Aula 204"),
    cls(1, S.bioq, "09:30", "11:10", "Aula 204"),
    cls(2, S.histo, "07:30", "09:10", "Lab. Histologia"),
    cls(2, S.fisio, "09:30", "11:10", "Aula 301"),
    cls(3, S.anato, "07:30", "09:10", "Anfiteatro", AUDIT_GROUPS.g1),
    cls(3, S.anato, "09:30", "11:10", "Anfiteatro", AUDIT_GROUPS.g2),
    cls(3, S.anato, "13:30", "15:10", "Anfiteatro", AUDIT_GROUPS.g3),
    cls(4, S.embrio, "07:30", "09:10", "Aula 102"),
    cls(4, S.bioq, "09:30", "11:10", "Lab. Bioquímica"),
    cls(5, S.fisio, "07:30", "09:10", "Aula 301"),
    cls(5, S.histo, "09:30", "11:10", "Aula 204"),
  ];

  // Provas em dias de semana: segunda da semana que vem, quarta da outra etc.
  const p1Anato = nextWeekday(now, 1) + 7;
  const p2Bioq = nextWeekday(now, 3) + 14;
  const ev = (id: string, kind: string, title: string, plus: number, hm: string | null, sub: string | null, extra: Record<string, unknown> = {}) => ({
    id,
    semester_id: semester.id,
    kind,
    title,
    description: null,
    starts_at: at(now, plus, hm ?? "00:00"),
    all_day: hm === null,
    location: null,
    practical_group_id: null,
    subject_id: sub,
    canceled_at: null,
    ...extra,
  });
  const calendar_events = [
    ev("ev-p1-anato", "prova", "P1 · Anatomia II", p1Anato, "08:00", S.anato, { location: "Anfiteatro" }),
    ev("ev-p2-bioq", "prova", "P2 · Bioquímica", p2Bioq, "10:00", S.bioq, { location: "Aula 204" }),
    ev("ev-p1-histo", "prova", "P1 · Histologia", nextWeekday(now, 5) + 14, "08:00", S.histo),
    ev("ev-ent-histo", "entrega", "Trabalho de Histologia (lâminas)", nextWeekday(now, 4), "23:59", S.histo),
    ev("ev-feriado", "feriado", "Feriado nacional (sem aula)", nextWeekday(now, 5) + 7, null, null),
    ev("ev-extra", "aula_extra", "Aula extra de Fisiologia", nextWeekday(now, 2), "14:00", S.fisio, { location: "Aula 301" }),
    ev("ev-prat-g2", "prova", "Prova prática de Anatomia (Grupo 2)", nextWeekday(now, 3) + 7, "09:30", S.anato, { practical_group_id: AUDIT_GROUPS.g2, location: "Anfiteatro" }),
    ev("ev-cancel", "prova", "Prova cancelada de Embriologia", 3, "08:00", S.embrio, { canceled_at: at(now, -1, "10:00") }),
  ];

  const exams = [
    {
      id: "ex-p1-anato",
      semester_id: semester.id,
      subject_id: S.anato,
      kind: "p1",
      label: null,
      practical_group_id: null,
      starts_at: at(now, p1Anato, "08:00"),
      ends_at: at(now, p1Anato, "10:00"),
      all_day: false,
      location: "Anfiteatro",
      content_md: "- Membro superior: ossos, músculos e inervação\n- Plexo braquial\n- Articulação do ombro",
      status: "publicado",
      calendar_event_id: "ev-p1-anato",
    },
    {
      id: "ex-p2-bioq",
      semester_id: semester.id,
      subject_id: S.bioq,
      kind: "p2",
      label: null,
      practical_group_id: null,
      starts_at: at(now, p2Bioq, "10:00"),
      ends_at: null,
      all_day: false,
      location: "Aula 204",
      content_md: null,
      status: "publicado",
      calendar_event_id: "ev-p2-bioq",
    },
    {
      id: "ex-pf-fisio",
      semester_id: semester.id,
      subject_id: S.fisio,
      kind: "pf",
      label: null,
      practical_group_id: null,
      starts_at: null,
      ends_at: null,
      all_day: false,
      location: null,
      content_md: "- Todo o conteúdo do semestre",
      status: "publicado",
      calendar_event_id: null,
    },
    {
      id: "ex-rasc",
      semester_id: semester.id,
      subject_id: S.embrio,
      kind: "p1",
      label: null,
      practical_group_id: null,
      starts_at: at(now, 30, "08:00"),
      ends_at: null,
      all_day: false,
      location: null,
      content_md: "RASCUNHO SECRETO: não pode aparecer",
      status: "rascunho",
      calendar_event_id: null,
    },
  ];
  const exam_files = [{ id: "ef-1", exam_id: "ex-p1-anato", title: "Lista de temas" }];

  const announcements = [
    {
      id: "an-1",
      semester_id: semester.id,
      title: "Sem aula de Bioquímica na quinta",
      body_md: "A professora avisou que não haverá aula de Bioquímica nesta quinta. Reposição a combinar.",
      audience: "all",
      is_official: true,
      is_urgent: false,
      published_at: at(now, -1, "18:00"),
      status: "published",
      subject_id: S.bioq,
    },
    {
      id: "an-2",
      semester_id: semester.id,
      title: "Jalecos chegaram",
      body_md: "Quem comprou o jaleco no lote da turma pode retirar com a representação no intervalo.",
      audience: "all",
      is_official: false,
      is_urgent: false,
      published_at: at(now, -3, "12:00"),
      status: "published",
      subject_id: null,
    },
    {
      id: "an-3",
      semester_id: semester.id,
      title: "Recado só do Grupo 3",
      body_md: "Grupo 3: tragam luvas na prática de quarta.",
      audience: "groups",
      is_official: false,
      is_urgent: false,
      published_at: at(now, -2, "12:00"),
      status: "published",
      subject_id: null,
    },
  ];
  const announcement_groups = [{ announcement_id: "an-3", practical_group_id: AUDIT_GROUPS.g3 }];

  const quick_links = [
    { title: "Secretaria acadêmica", url: "https://exemplo.edu.py/secretaria", body_md: "Atendimento de segunda a sexta, 8h às 17h, no bloco A.", category: "secretaria", is_published: true, semester_id: null, sort_order: 1 },
    {
      title: "Justificar falta (atestado)",
      url: "https://exemplo.edu.py/justificativa",
      body_md: "Entregue o atestado na secretaria em até 3 dias úteis depois da falta.",
      category: "secretaria",
      is_published: true,
      semester_id: null,
      sort_order: 2,
    },
  ];

  const kb_documents = [
    { title: "Ônibus gratuito da faculdade", content: "A faculdade tem ônibus gratuito saindo de Foz do Iguaçu, com parada antes da ponte. Horários com a secretaria.", url: null },
    { title: "Limite de faltas", content: "Cada matéria tem um limite de faltas, que aparece no contador de faltas do portal. Passou do limite, reprova por falta.", url: null },
    { title: "Como entrar no portal", content: "Entre no site da turma com a conta Google ou com um código enviado por e-mail, e aguarde a aprovação da representação.", url: null },
  ];

  const fee_presets = [
    { label: "Prova final", amount: 350000, currency: "PYG", note: "por matéria", sort_order: 1 },
    { label: "Recuperatória", amount: 250000, currency: "PYG", note: null, sort_order: 2 },
  ];

  const meetings = [
    {
      id: "mt-1",
      semester_id: semester.id,
      title: "Assembleia da turma",
      kind: "assembleia",
      location: "Aula 204",
      starts_at: at(now, nextWeekday(now, 4), "12:15"),
      status: "agendada",
    },
  ];
  const meeting_agenda_items = [
    { meeting_id: "mt-1", title: "Formatura: orçamento", status: "pauta", sort_order: 1 },
    { meeting_id: "mt-1", title: "Camisetas da turma", status: "pauta", sort_order: 2 },
  ];

  const funds = [
    { semester_id: semester.id, title: "Presente da professora de Histologia", amount_per_person: 20000, currency: "PYG", deadline: localYmd(now, 7), status: "open", created_at: at(now, -2, "10:00") },
  ];
  const board_posts = [
    { semester_id: semester.id, title: "Lote 2 de jalecos", unit_price: 150000, deadline: at(now, 10, "23:59"), kind: "compra_coletiva", status: "open", created_at: at(now, -5, "10:00") },
  ];
  const absences = [
    { student_id: "stu-audit", subject_id: S.anato, quantity: 4 },
    { student_id: "stu-audit", subject_id: S.embrio, quantity: 5 },
  ];
  const semesters = [semester];
  const profiles = [
    { id: "p-del-1", full_name: "Delegado Fictício", display_name: "Léo (delegado)", role: "admin", status: "approved" },
    { id: "p-del-2", full_name: "Delegada Fictícia", display_name: null, role: "delegate", status: "approved" },
    { id: "p-aluno", full_name: "Aluno Qualquer", display_name: null, role: "student", status: "approved" },
  ];

  return {
    semester,
    tables: {
      semesters,
      profiles,
      subjects,
      practical_groups,
      class_schedule,
      calendar_events,
      exams,
      exam_files,
      announcements,
      announcement_groups,
      quick_links,
      kb_documents,
      fee_presets,
      meetings,
      meeting_agenda_items,
      funds,
      board_posts,
      absences,
    },
  };
}
