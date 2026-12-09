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
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/**" }],
  },
};

export default nextConfig;
