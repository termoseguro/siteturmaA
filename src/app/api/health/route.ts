import { NextResponse } from "next/server";

import { createServiceClient } from "@/lib/supabase/service";

/** Checagem simples: o servidor fala com o banco usando a chave secreta? Não expõe dados. */
export async function GET() {
  try {
    const { error } = await createServiceClient().from("semesters").select("id", { head: true, count: "exact" });
    if (error) return NextResponse.json({ ok: false, db: "erro" }, { status: 503 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, config: "variáveis ausentes" }, { status: 503 });
  }
}
