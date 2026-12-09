import type { Metadata } from "next";

import { PageTransition } from "@/components/brand/page-transition";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Carômetro" };

export default function Page() {
  return (
    <PageTransition>
      <ComingSoon title="Carômetro" module="módulo 3" />
    </PageTransition>
  );
}
