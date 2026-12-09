import type { Metadata } from "next";

import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Agenda" };

export default function Page() {
  return <ComingSoon title="Agenda" module="módulo 5 (Calendário vivo)" />;
}
