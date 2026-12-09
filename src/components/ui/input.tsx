import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "squircle placeholder:text-muted-foreground/80 border-input bg-card flex h-11 w-full min-w-0 rounded-xl border px-3.5 py-1 text-base shadow-[inset_0_1px_2px_oklch(0.35_0.04_70/6%)] transition-[border-color,box-shadow] outline-none md:text-sm",
        "file:text-foreground file:border-0 file:bg-transparent file:text-sm file:font-medium",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-ring focus-visible:ring-ring/25 focus-visible:ring-[3px]",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
