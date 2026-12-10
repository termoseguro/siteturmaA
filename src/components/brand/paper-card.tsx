import type * as React from "react";

import { cn } from "@/lib/utils";

/**
 * @deprecated Resquício do tema "anuário". Hoje é só uma superfície padrão
 * (igual a `surface`): `tape` e `tilt` são ignorados. Em código novo use
 * `Card` (src/components/ui/card.tsx) ou a utility `surface`.
 */
export function PaperCard({
  className,
  tape: _tape,
  tilt: _tilt,
  ...props
}: React.ComponentProps<"div"> & { tape?: boolean; tilt?: "none" | "left" | "right" }) {
  void _tape;
  void _tilt;
  return <div data-slot="paper-card" className={cn("surface squircle relative rounded-2xl", className)} {...props} />;
}

/** @deprecated Não desenha mais nada (fita adesiva saiu da identidade). Pode remover o uso. */
export function Tape(_props: { className?: string }) {
  void _props;
  return null;
}
