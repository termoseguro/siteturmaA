import type { Metadata } from "next";

import { PageTransition } from "@/components/brand/page-transition";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Utilidades" };

export default function Page() {
  return (
    <PageTransition>
      <ComingSoon title="Utilidades" module="módulo 6 (Links rápidos)" />
    </PageTransition>
  );
}
