import type { Metadata } from "next";

import { PageTransition } from "@/components/brand/page-transition";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Avisos" };

export default function Page() {
  return (
    <PageTransition>
      <ComingSoon title="Avisos" module="módulo 4 (Central de Avisos)" />
    </PageTransition>
  );
}
