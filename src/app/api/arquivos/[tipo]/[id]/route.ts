import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

/**
 * Abre um arquivo privado (material, ata ou foto do álbum) com link temporário de 5 minutos.
 * A leitura da linha usa a sessão do aluno: o RLS decide se ele pode ver.
 * `?baixar=1` força o download com o nome original.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/arquivos/[tipo]/[id]">) {
  const { tipo, id } = await ctx.params;
  if (!z.uuid().safeParse(id).success || (tipo !== "material" && tipo !== "ata" && tipo !== "foto")) {
    return new NextResponse("Arquivo não encontrado.", { status: 404 });
  }
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.redirect(new URL("/login", request.url));

  const row =
    tipo === "material"
      ? (await supabase.from("materials").select("file_path, file_name").eq("id", id).maybeSingle()).data
      : tipo === "foto"
        ? await supabase
            .from("album_photos")
            .select("file_path")
            .eq("id", id)
            .maybeSingle()
            .then(({ data }) => (data ? { file_path: data.file_path, file_name: `foto-da-turma-${id.slice(0, 8)}.jpg` } : null))
        : (await supabase.from("meeting_minutes").select("file_path, file_name").eq("meeting_id", id).maybeSingle()).data;
  if (!row?.file_path) return new NextResponse("Arquivo não encontrado.", { status: 404 });

  const download = new URL(request.url).searchParams.get("baixar") === "1";
  const { data, error } = await supabase.storage
    .from(tipo === "material" ? "materials" : tipo === "foto" ? "photos" : "atas")
    .createSignedUrl(row.file_path, 300, download ? { download: row.file_name ?? true } : undefined);
  if (error || !data?.signedUrl) return new NextResponse("Arquivo indisponível.", { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "private, no-store" } });
}
