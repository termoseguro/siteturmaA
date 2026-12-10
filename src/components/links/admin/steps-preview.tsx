import { StepsText } from "@/components/links/steps-text";

/** Prévia do passo a passo como a turma vai ver. */
export function StepsPreview({ text }: { text: string }) {
  return (
    <div className="bg-muted/50 -mt-2 flex flex-col gap-2 rounded-xl p-3.5">
      <p className="text-muted-foreground text-xs font-semibold">Prévia</p>
      <StepsText text={text} />
    </div>
  );
}
