import "server-only";
import { z } from "zod";

/**
 * Variáveis secretas, só no servidor. Cada módulo valida as suas quando
 * for usado, para o app subir mesmo antes de todas as integrações existirem.
 */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),
});

let cached: z.infer<typeof serverSchema> | null = null;

export function serverEnv() {
  if (!cached) {
    const parsed = serverSchema.safeParse(process.env);
    if (!parsed.success) {
      const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Variáveis de ambiente ausentes ou inválidas: ${missing}. Veja .env.example.`);
    }
    cached = parsed.data;
  }
  return cached;
}

/** Lê uma variável obrigatória de um módulo específico (Z-API, Resend, Gemini...). */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ${name} não configurada. Veja .env.example.`);
  return value;
}
