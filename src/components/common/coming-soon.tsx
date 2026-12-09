import { Construction } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";

/** Página reservada para um módulo que ainda vai ser implementado. */
export function ComingSoon({ title, module }: { title: string; module: string }) {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">{title}</h1>
      <EmptyState icon={<Construction />} title="Em construção" description={`Chega no ${module}.`} />
    </section>
  );
}
