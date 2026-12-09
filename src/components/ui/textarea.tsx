import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "squircle placeholder:text-muted-foreground/80 border-input bg-card flex min-h-24 w-full rounded-xl border px-3.5 py-2.5 text-base shadow-[inset_0_1px_2px_oklch(0.35_0.04_70/6%)] transition-[border-color,box-shadow] outline-none md:text-sm",
        "field-sizing-content disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-ring focus-visible:ring-ring/25 focus-visible:ring-[3px] aria-invalid:border-destructive aria-invalid:ring-destructive/20",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
