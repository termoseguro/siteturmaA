import { Check } from "lucide-react";

/**
 * Matérias como "pílulas" marcáveis (checkbox de verdade por baixo, área de toque grande).
 * Funciona sem JavaScript: o formulário manda `subject_ids` repetido.
 */
export function SubjectPicker({
  subjects,
  defaultSelected = [],
  name = "subject_ids",
  labelledBy,
}: {
  subjects: { id: string; name: string }[];
  defaultSelected?: string[];
  name?: string;
  labelledBy?: string;
}) {
  if (subjects.length === 0) {
    return (
      <p className="text-muted-foreground text-sm text-pretty">
        As matérias deste semestre ainda não foram cadastradas. Você pode escolher depois.
      </p>
    );
  }
  return (
    <ul className="flex flex-wrap gap-2" aria-labelledby={labelledBy}>
      {subjects.map((s) => (
        <li key={s.id}>
          <label className="group relative inline-flex min-h-11 cursor-pointer items-center">
            <input
              type="checkbox"
              name={name}
              value={s.id}
              defaultChecked={defaultSelected.includes(s.id)}
              className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full outline-none"
            />
            <span className="border-input bg-card peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:border-primary peer-focus-visible:ring-ring/40 pointer-events-none inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors peer-focus-visible:ring-[3px] [&_svg]:hidden peer-checked:[&_svg]:block">
              <Check className="size-4" aria-hidden />
              {s.name}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
