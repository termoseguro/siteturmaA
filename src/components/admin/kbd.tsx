import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** Tecla de atalho, ex.: <Kbd>A</Kbd>. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "bg-muted text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded border border-b-2 px-1 font-sans text-[11px] leading-none font-medium",
        className,
      )}
      {...props}
    />
  );
}
