import type { Metadata } from "next";

import { PageTransition } from "@/components/brand/page-transition";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Agenda" };

export default function Page() {
  return (
    <PageTransition>
      <ComingSoon title="Agenda" module="módulo 5 (Calendário vivo)" />
    </PageTransition>
  );
}
