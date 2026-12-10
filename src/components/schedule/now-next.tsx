import { SectionHeading } from "@/components/brand/section-heading";
import { SubjectTile } from "@/components/schedule/subject-tile";
import { Badge } from "@/components/ui/badge";
import { List, ListItem } from "@/components/ui/list";
import { longDate, WEEKDAYS } from "@/lib/calendar/dates";
import { computeNowNext, loadMySchedule, type NowNext } from "@/lib/schedule/data";
import type { Semester } from "@/lib/semesters";

/** "hoje às 14:00", "amanhã às 08:00", "segunda às 08:00", "na próxima segunda às 08:00". */
function whenLabel(next: NonNullable<NowNext["next"]>): string {
  const at = `às ${next.slot.start}`;
  if (next.dayOffset === 0) return `hoje ${at}`;
  if (next.dayOffset === 1) return `amanhã ${at}`;
  if (next.dayOffset < 7) return `${WEEKDAYS[next.slot.weekday]} ${at}`;
  if (next.dayOffset === 7) return `na próxima ${WEEKDAYS[next.slot.weekday]} ${at}`;
  return `${longDate(next.day)}, ${at}`;
}

/** Linhas "Agora" e "Próxima aula" com a sala. Some se não houver nenhuma das duas. */
export function NowNextList({ data, href }: { data: NowNext; href?: string }) {
  const { current, next } = data;
  if (!current && !next) return null;
  return (
    <List>
      {current ? (
        <ListItem
          href={href}
          leading={<SubjectTile name={current.subjectName} color={current.color} />}
          title={current.subjectName}
          subtitle={
            <span data-numeric>
              {current.room ?? "Sala não informada"}, até {current.end}
            </span>
          }
          trailing={<Badge variant="highlight">Agora</Badge>}
        />
      ) : null}
      {next ? (
        <ListItem
          href={href}
          leading={<SubjectTile name={next.slot.subjectName} color={next.slot.color} />}
          title={next.slot.subjectName}
          subtitle={
            <span data-numeric>
              {next.slot.room ?? "Sala não informada"}, {whenLabel(next)}
            </span>
          }
          trailing={<Badge variant="secondary">Próxima</Badge>}
        />
      ) : null}
    </List>
  );
}

/**
 * Bloco compacto da tela inicial: aula de agora e a próxima, com link para a grade.
 * Busca a grade sozinho (RLS do aluno); sem grade ou sem aula pela frente, não aparece.
 */
export async function NowNextCard({
  semester,
  studentId,
  href,
}: {
  semester: Semester;
  studentId: string;
  href: string;
}) {
  let data: NowNext;
  try {
    const { slots } = await loadMySchedule(semester.id, studentId);
    data = computeNowNext(slots, semester);
  } catch (e) {
    // A home nunca quebra por causa da grade.
    console.error("[home] falha ao montar agora/próxima aula", e);
    return null;
  }
  if (!data.current && !data.next) return null;
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading title="Aulas" href={href} linkLabel="Horários" />
      <NowNextList data={data} href={href} />
    </section>
  );
}
