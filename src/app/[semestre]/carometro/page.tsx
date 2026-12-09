import type { Metadata } from "next";

import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Carômetro" };

export default function Page() {
  return <ComingSoon title="Carômetro" module="módulo 3" />;
}
