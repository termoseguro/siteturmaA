import * as React from "react";

import { cn } from "@/lib/utils";

// Seta desenhada em SVG (cor neutra que funciona no claro e no escuro).
const CHEVRON =
  "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-size-[1rem] bg-position-[right_0.85rem_center] bg-no-repeat";

/** Select nativo: no celular abre o seletor do próprio sistema (melhor que um dropdown custom). */
function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        "squircle border-input bg-card flex h-11 w-full appearance-none rounded-xl border pr-10 pl-3.5 text-base shadow-[inset_0_1px_2px_oklch(0.35_0.04_70/6%)] transition-[border-color,box-shadow] outline-none md:text-sm",
        CHEVRON,
        "disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-ring focus-visible:ring-ring/25 focus-visible:ring-[3px] aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { NativeSelect };
