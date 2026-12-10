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
