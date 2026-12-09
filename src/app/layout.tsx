import type { Metadata, Viewport } from "next";
import { Caveat, Figtree, Fraunces } from "next/font/google";

import { publicEnv } from "@/lib/env";
import "./globals.css";

// Títulos editoriais (anuário). Variável: peso + tamanho óptico + "SOFT".
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz", "SOFT"],
  style: ["normal", "italic"],
  display: "swap",
});

// Texto corrido: humanista, legível no celular.
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"], display: "swap" });

// Só para micro-anotações decorativas ("rabiscos"); nunca para conteúdo.
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: publicEnv.NEXT_PUBLIC_APP_NAME, template: `%s · ${publicEnv.NEXT_PUBLIC_APP_NAME}` },
  description: "O anuário vivo da turma: avisos, agenda, carômetro e utilidades.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: publicEnv.NEXT_PUBLIC_APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Conteúdo vai até as bordas; header e nav compensam com env(safe-area-inset-*).
  viewportFit: "cover",
  // Mesma cor do papel (--background), para a barra do navegador "sumir".
  themeColor: "#faf6ee",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${fraunces.variable} ${figtree.variable} ${caveat.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
