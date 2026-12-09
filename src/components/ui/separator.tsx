import * as React from "react";

import { cn } from "@/lib/utils";

/** Fio fino de tinta. `decorative` usa traço pontilhado, como picote de papel. */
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
      className={cn(
        "shrink-0",
        decorative
          ? horizontal
            ? "border-border h-0 w-full border-t-2 border-dashed"
            : "border-border h-full w-0 border-l-2 border-dashed"
          : cn("bg-border", horizontal ? "h-px w-full" : "h-full w-px"),
        className,
      )}
      {...props}
    />
  );
}

export { Separator };
