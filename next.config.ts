import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components fica desligado: quase todas as páginas dependem da sessão
  // do aluno (cookies) e do RLS, então são dinâmicas por natureza. Com ele
  // desligado o modelo mental é o clássico: página com cookies = renderizada
  // por requisição. Dá para ligar depois, página a página, se precisar.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Voltar a uma aba já visitada (até 30s) mostra a tela na hora, sem esqueleto.
  // Ações do servidor que chamam revalidatePath/refresh continuam invalidando.
  experimental: {
    staleTimes: { dynamic: 30 },
  },
  // "Materiais" virou "Matéria das provas" (dez/2026): links antigos continuam funcionando.
  async redirects() {
    return [
      { source: "/admin/materiais", destination: "/admin/provas", permanent: true },
      { source: "/:semestre/materiais", destination: "/:semestre/provas", permanent: true },
    ];
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/**" }],
  },
};

export default nextConfig;
