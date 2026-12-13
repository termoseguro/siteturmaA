import { cn } from "@/lib/utils";

export type FlagCode = "BRL" | "PYG" | "USD" | "ARS";

/**
 * Bandeirinhas redondas (SVG desenhado, simplificado) para identificar a moeda
 * de relance. Decorativas: o nome da moeda sempre aparece em texto ao lado.
 */
export function Flag({ code, className }: { code: FlagCode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("size-6 shrink-0 rounded-full shadow-[0_1px_2px_oklch(0.2_0.05_280/30%)]", className)}
    >
      <defs>
        <clipPath id={`flag-clip-${code}`}>
          <circle cx="12" cy="12" r="12" />
        </clipPath>
      </defs>
      <g clipPath={`url(#flag-clip-${code})`}>{FLAGS[code]}</g>
      <circle cx="12" cy="12" r="11.5" fill="none" stroke="oklch(0 0 0 / 12%)" />
    </svg>
  );
}

const FLAGS: Record<FlagCode, React.ReactNode> = {
  BRL: (
    <>
      <rect width="24" height="24" fill="#009B3A" />
      <path d="M12 4.2 21.6 12 12 19.8 2.4 12Z" fill="#FEDF00" />
      <circle cx="12" cy="12" r="4.4" fill="#002776" />
      <path d="M7.8 11.2c2.6-.6 5.8-.2 8.3 1.2" stroke="#fff" strokeWidth="0.9" fill="none" />
    </>
  ),
  PYG: (
    <>
      <rect width="24" height="8" fill="#D52B1E" />
      <rect y="8" width="24" height="8" fill="#fff" />
      <rect y="16" width="24" height="8" fill="#0038A8" />
      <circle cx="12" cy="12" r="2" fill="#FFCD00" stroke="#0038A8" strokeWidth="0.4" />
    </>
  ),
  USD: (
    <>
      <rect width="24" height="24" fill="#fff" />
      {[0, 2, 4, 6, 8, 10, 12].map((i) => (
        <rect key={i} y={i * (24 / 13)} width="24" height={24 / 13} fill="#B22234" />
      ))}
      <rect width="11" height={(24 / 13) * 7} fill="#3C3B6E" />
    </>
  ),
  ARS: (
    <>
      <rect width="24" height="8" fill="#74ACDF" />
      <rect y="8" width="24" height="8" fill="#fff" />
      <rect y="16" width="24" height="8" fill="#74ACDF" />
      <circle cx="12" cy="12" r="2.2" fill="#F6B40E" />
    </>
  ),
};
