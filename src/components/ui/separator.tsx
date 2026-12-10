import * as React from "react";

import { cn } from "@/lib/utils";

/** Fio fino (hairline). `decorative` só tira o papel semântico de separador (role="none"). */
function Separator({
  className,
  orientation = "horizontal",
  decorative = false,
  ...props
}: React.ComponentProps<"div"> & { orientation?: "horizontal" | "vertical"; decorative?: boolean }) {
  const horizontal = orientation === "horizontal";
  return (
    <div
      role={decorative ? "none" : "separator"}
      aria-orientation={decorative ? undefined : orientation}
      className={cn("bg-border shrink-0", horizontal ? "h-px w-full" : "h-full w-px", className)}
      {...props}
    />
  );
}

export { Separator };
