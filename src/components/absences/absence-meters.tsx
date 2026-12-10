import { SubjectTile } from "@/components/schedule/subject-tile";
import { Badge } from "@/components/ui/badge";
import { SUBJECT_TONE, type SubjectColor } from "@/lib/schedule/colors";
import type { AbsenceState } from "@/lib/schedule/rules";
import { cn } from "@/lib/utils";

export type SubjectMeter = {
  id: string;
  name: string;
  professor: string | null;
  color: SubjectColor;
  used: number;
  max: number;
  remaining: number;
  ratio: number;
  state: AbsenceState;
};

const STATE_BADGE: Record<AbsenceState, { label: string; variant: "warning" | "danger" } | null> = {
  ok: null,
  atencao: { label: "Atenção", variant: "warning" },
  estourou: { label: "Estourou", variant: "danger" },
};

const aulas = (n: number) => `${n} ${n === 1 ? "aula" : "aulas"}`;

/** Uma linha por matéria: faltas usadas, barra de margem e quanto ainda dá para faltar. */
export function AbsenceMeters({ meters }: { meters: SubjectMeter[] }) {
  return (
    <ul className="surface squircle flex flex-col overflow-hidden rounded-2xl">
      {meters.map((m) => (
        <MeterRow key={m.id} meter={m} />
      ))}
    </ul>
  );
}

function MeterRow({ meter: m }: { meter: SubjectMeter }) {
  const badge = STATE_BADGE[m.state];
  const fill =
    m.state === "estourou" ? "bg-destructive" : m.state === "atencao" ? "bg-warning" : SUBJECT_TONE[m.color].fill;
  const detail =
    m.state === "estourou"
      ? `Passou do limite em ${aulas(-m.remaining)}`
      : m.remaining === 0
        ? "No limite: a próxima falta estoura"
        : `Ainda pode faltar ${aulas(m.remaining)}`;

  return (
    <li className="group/li flex items-start gap-3 pl-4">
      <SubjectTile name={m.name} color={m.color} className="mt-3.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 py-3.5 pr-4 group-not-first/li:border-t">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[0.95rem] leading-snug font-semibold">{m.name}</p>
            <p className="text-muted-foreground text-[0.8rem] leading-snug">
              <span data-numeric className="text-foreground font-semibold">
                {m.used}
              </span>{" "}
              de <span data-numeric>{m.max}</span> {m.max === 1 ? "falta" : "faltas"}
            </p>
          </div>
          {badge ? <Badge variant={badge.variant}>{badge.label}</Badge> : null}
        </div>
        <div
          role="meter"
          aria-label={`Faltas em ${m.name}`}
          aria-valuemin={0}
          aria-valuemax={Math.max(m.max, 1)}
          aria-valuenow={Math.min(m.used, Math.max(m.max, 1))}
          aria-valuetext={`${m.used} de ${m.max} faltas. ${detail}.`}
          className="bg-muted relative h-2 overflow-hidden rounded-full"
        >
          <div
            className={cn(
              "absolute inset-0 origin-left rounded-full transition-transform duration-500 ease-(--ease-out-soft) motion-reduce:transition-none",
              fill,
            )}
            style={{ transform: `scaleX(${Math.min(1, m.ratio)})` }}
          />
        </div>
        <p
          className={cn(
            "text-xs font-medium",
            m.state === "estourou" ? "text-destructive" : m.state === "atencao" ? "text-warning" : "text-muted-foreground",
          )}
        >
          {detail}
        </p>
      </div>
    </li>
  );
}
