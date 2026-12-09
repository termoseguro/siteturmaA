import type { Metadata } from "next";

import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Avisos" };

export default function Page() {
  return <ComingSoon title="Avisos" module="módulo 4 (Central de Avisos)" />;
}
