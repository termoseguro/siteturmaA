import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "squircle placeholder:text-muted-foreground/70 border-input bg-card flex w-full rounded-xl border text-base transition-[border-color,box-shadow,background-color] outline-none md:text-sm min-h-24 px-3.5 py-2.5",
        "field-sizing-content disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-ring focus-visible:ring-ring/20 focus-visible:ring-[3px] aria-invalid:border-destructive aria-invalid:ring-destructive/20",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
