import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";

import { publicEnv } from "@/lib/env";
import "./globals.css";

// Fonte única do portal: títulos 700-800 (tracking negativo), texto 400-500.
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: publicEnv.NEXT_PUBLIC_APP_NAME, template: `%s · ${publicEnv.NEXT_PUBLIC_APP_NAME}` },
  description: "O app da turma: avisos, agenda, carômetro e utilidades.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: publicEnv.NEXT_PUBLIC_APP_NAME, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Conteúdo vai até as bordas; header e nav compensam com env(safe-area-inset-*).
  viewportFit: "cover",
  colorScheme: "light dark",
  // Mesma cor do --background de cada tema, para a barra do navegador "sumir".
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f8fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0e1c" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
