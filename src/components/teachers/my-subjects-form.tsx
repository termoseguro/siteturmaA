"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialActionState } from "@/lib/forms";
import { updateMySubjects } from "@/server/actions/teachers";
import { SubjectPicker } from "./subject-picker";

export function MySubjectsForm({ subjects, selected }: { subjects: { id: string; name: string }[]; selected: string[] }) {
  const [state, action] = useActionState(updateMySubjects, initialActionState);
  return (
    <form action={action} className="flex flex-col gap-5">
      <div className="surface squircle rounded-2xl p-5">
        <SubjectPicker subjects={subjects} defaultSelected={selected} labelledBy="subjects-title" />
      </div>
      <FormMessage state={state} />
      <SubmitButton variant="brand" size="lg" className="h-14 w-full text-base" pendingText="Salvando...">
        Salvar matérias
      </SubmitButton>
    </form>
  );
}
