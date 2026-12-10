import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Paletas de gradiente para avatares sem foto (escolhida pelo nome, sempre a mesma
 * para a mesma pessoa). Tons vivos, com contraste AA para as iniciais brancas.
 */
const GRADIENTS = [
  ["oklch(0.55 0.22 285)", "oklch(0.6 0.22 320)"], // violeta → magenta
  ["oklch(0.58 0.2 15)", "oklch(0.66 0.18 45)"], // coral → laranja
  ["oklch(0.52 0.16 250)", "oklch(0.6 0.15 210)"], // azul → ciano
  ["oklch(0.52 0.14 160)", "oklch(0.6 0.15 130)"], // verde → lima
  ["oklch(0.55 0.2 340)", "oklch(0.62 0.2 10)"], // rosa → coral
  ["oklch(0.5 0.18 265)", "oklch(0.58 0.2 295)"], // índigo → violeta
  ["oklch(0.56 0.15 200)", "oklch(0.55 0.15 165)"], // turquesa → esmeralda
  ["oklch(0.6 0.16 60)", "oklch(0.58 0.2 25)"], // âmbar → vermelho
] as const;

function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** "Ana Paula Souza" → "AS"; "Ana" → "A". */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** Gradiente determinístico pelo nome (útil também fora do Avatar, ex.: capas). */
export function avatarGradient(name: string) {
  const [from, to] = GRADIENTS[hash(name.trim().toLowerCase()) % GRADIENTS.length];
  return `linear-gradient(135deg, ${from}, ${to})`;
}

const SIZES = {
  xs: "size-7 text-[0.65rem]",
  sm: "size-9 text-xs",
  md: "size-11 text-sm",
  lg: "size-14 text-lg",
  xl: "size-20 text-2xl",
  "2xl": "size-28 text-4xl",
} as const;

/**
 * Avatar redondo: foto quando houver (`src`), senão iniciais sobre gradiente colorido.
 * O gradiente fica atrás da foto, então uma foto quebrada ainda mostra algo bonito.
 *
 * <Avatar name="Ana Souza" src={url} size="lg" />
 * Decorativo por padrão quando o nome já aparece ao lado (passe `decorative`).
 */
export function Avatar({
  name,
  src,
  size = "md",
  ring = false,
  decorative = false,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  name: string;
  src?: string | null;
  size?: keyof typeof SIZES;
  /** Anel da cor do fundo, para empilhar avatares ou destacar sobre fotos. */
  ring?: boolean;
  decorative?: boolean;
}) {
  return (
    <span
      data-slot="avatar"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      className={cn(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-bold tracking-tight text-white select-none",
        SIZES[size],
        ring && "ring-background ring-2",
        className,
      )}
      style={{ backgroundImage: avatarGradient(name) }}
      {...props}
    >
      <span aria-hidden>{initials(name)}</span>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- URLs assinadas (Supabase) ou do Google; tamanho pequeno
        <img src={src} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : null}
    </span>
  );
}
