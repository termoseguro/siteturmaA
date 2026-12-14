import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import { parseQuietHours, type QuietWindow } from "./rules";

/** Fuso da turma. Lido direto (sem env.ts) para não exigir as envs públicas no cron. */
export const BOT_TIMEZONE = process.env.APP_TIMEZONE || "America/Sao_Paulo";

function intEnv(name: string, fallback: number, min: number, max: number): number {
  const n = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export type SendLimits = {
  minDelay: number;
  maxDelay: number;
  maxPerHour: number;
  maxPerDay: number;
  quiet: QuietWindow | null;
  quietRaw: string;
};

/** Limites anti-banimento (plano, seção 6). Padrões conservadores se a env faltar. */
export function sendLimits(): SendLimits {
  const minDelay = intEnv("WA_MIN_DELAY_SECONDS", 3, 1, 60);
  const maxDelay = Math.max(minDelay, intEnv("WA_MAX_DELAY_SECONDS", 8, 1, 60));
  const quietRaw = process.env.WA_QUIET_HOURS ?? "22-7";
  return {
    minDelay,
    maxDelay,
    maxPerHour: intEnv("WA_MAX_MSGS_PER_HOUR", 30, 0, 1000),
    maxPerDay: intEnv("WA_MAX_MSGS_PER_DAY", 150, 0, 10000),
    quiet: parseQuietHours(quietRaw),
    quietRaw,
  };
}

/** Números (só dígitos) que podem receber mensagem no privado sem ter escrito antes: delegado/admins. */
export function staffNumbers(): Set<string> {
  const raw = [process.env.WHATSAPP_DELEGATE_NUMBER, process.env.WHATSAPP_ADMIN_NUMBERS].filter(Boolean).join(",");
  return new Set(
    raw
      .split(",")
      .map((n) => n.replace(/\D/g, ""))
      .filter((n) => n.length >= 8),
  );
}

/** Kill switch do painel. Sem a linha em app_settings, o bot fica ligado (o seed cria como true). */
export async function isBotEnabled(db: SupabaseClient<Database>): Promise<boolean> {
  const { data, error } = await db.from("app_settings").select("value").eq("key", "bot_enabled").maybeSingle();
  if (error) return false; // na dúvida, não envia
  if (!data) return true;
  return data.value === true || data.value === "true";
}

/** IA da turma (respostas livres). Sem a linha em app_settings, fica ligada (mas só roda com chave de IA). */
export async function isAiEnabled(db: SupabaseClient<Database>): Promise<boolean> {
  const { data, error } = await db.from("app_settings").select("value").eq("key", "bot_ai_enabled").maybeSingle();
  if (error) return false;
  if (!data) return true;
  return data.value === true || data.value === "true";
}

/** Tetos da IA (cota grátis + anti-flood no grupo). */
export function aiLimits() {
  return {
    /** Respostas da IA por dia, somando todo mundo. */
    maxPerDay: intEnv("AI_MAX_PER_DAY", 600, 0, 100000),
    /** Por aluno por dia. */
    maxPerStudentDay: intEnv("AI_MAX_PER_STUDENT_DAY", 30, 0, 1000),
    /** Por grupo de WhatsApp por hora. */
    maxPerGroupHour: intEnv("AI_MAX_PER_GROUP_HOUR", 30, 0, 1000),
    /** Mesma pessoa no grupo: espera entre perguntas (segundos). */
    groupAuthorCooldown: intEnv("AI_GROUP_AUTHOR_COOLDOWN_SECONDS", 20, 0, 3600),
  };
}

/** Nomes que chamam o bot no grupo ("bot, quando é a prova?"). */
export function botCallNames(): string[] {
  const raw = process.env.BOT_CALL_NAMES || "bot";
  return raw
    .split(",")
    .map((n) => n.trim())
    .filter((n) => n.length >= 2);
}
