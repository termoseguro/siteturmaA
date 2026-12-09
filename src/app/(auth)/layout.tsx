import type { Viewport } from "next";

/**
 * Telas de entrada (login, código, cadastro, aguardando) ocupam a tela toda:
 * `viewportFit: "cover"` libera as variáveis env(safe-area-inset-*) usadas no padding,
 * para o conteúdo respeitar o entalhe e a barra de gestos do celular.
 */
export const viewport: Viewport = { viewportFit: "cover" };

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return children;
}
