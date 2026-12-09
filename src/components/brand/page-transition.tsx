import { ViewTransition, type ReactNode } from "react";

/**
 * Envolve o conteúdo de cada page.tsx para animar a troca de páginas
 * (fade + leve subida; CSS em globals.css, classe `.page`).
 * Fica na página, não no layout: layouts persistem e não disparam enter/exit.
 * Sem suporte do navegador, a navegação só acontece normalmente.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
