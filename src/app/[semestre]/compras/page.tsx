import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Package, Plus, Users } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentProfile } from "@/lib/auth/guards";
import { brl, deadlineLabel } from "@/lib/group-buys";
import { getSemesterByCode } from "@/lib/semesters";
import { signedUrlsFor } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Compras em grupo" };

export default async function ComprasPage({ params }: PageProps<"/[semestre]/compras">) {
  const { semestre } = await params;
  const semester = (await getSemesterByCode(semestre))!;
  const me = (await getCurrentProfile())!;
  const supabase = await createClient();
  const base = `/${semestre}/compras`;

  const { data: lots } = await supabase
    .from("board_posts")
    .select(
      "id, author_id, title, unit_price, min_quantity, deadline, status, photo_path, created_at, author:profiles!board_posts_author_id_fkey(full_name, display_name), interests:board_interests(student_id, quantity)",
    )
    .eq("semester_id", semester.id)
    .eq("kind", "compra_coletiva")
    .order("created_at", { ascending: false })
    .limit(60);
  const photos = await signedUrlsFor("board", (lots ?? []).map((l) => l.photo_path));
  const now = new Date();
  const isOpen = (l: NonNullable<typeof lots>[number]) => l.status === "open" && (!l.deadline || new Date(l.deadline) > now);
  const open = (lots ?? []).filter(isOpen);
  const past = (lots ?? []).filter((l) => !isOpen(l));

  const card = (l: NonNullable<typeof lots>[number]) => {
    const total = l.interests.reduce((s, i) => s + i.quantity, 0);
    const people = l.interests.length;
    const joined = l.interests.some((i) => i.student_id === me.id);
    const progress = l.min_quantity ? Math.min(1, total / l.min_quantity) : null;
    const photo = l.photo_path ? photos[l.photo_path] : null;
    return (
      <li key={l.id}>
        <Link
          href={`${base}/${l.id}`}
          className="squircle bg-card shadow-card focus-visible:ring-ring/40 flex gap-3 rounded-3xl border p-3 outline-none transition-transform focus-visible:ring-[3px] active:scale-[0.99]"
        >
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL temporária do Storage privado
            <img src={photo} alt="" className="squircle size-20 shrink-0 rounded-2xl object-cover" />
          ) : (
            <span className="squircle bg-warning/14 text-warning grid size-20 shrink-0 place-items-center rounded-2xl">
              <Package className="size-8" aria-hidden />
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex items-start gap-2">
              <span className="line-clamp-2 flex-1 leading-snug font-bold">{l.title}</span>
              {joined ? <Badge variant="success">Você entrou</Badge> : null}
              {l.status === "closed" ? <Badge variant="muted">Fechado</Badge> : null}
              {l.status === "canceled" ? <Badge variant="danger">Cancelado</Badge> : null}
            </span>
            <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
              {brl(l.unit_price) ? <span data-numeric className="text-primary text-sm font-extrabold">{brl(l.unit_price)}</span> : null}
              <span className="inline-flex items-center gap-1">
                <Users className="size-3" aria-hidden /> {people} {people === 1 ? "pessoa" : "pessoas"} · {total} un.
              </span>
              {l.status === "open" && l.deadline ? (
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3" aria-hidden /> {deadlineLabel(l.deadline, now)}
                </span>
              ) : null}
            </span>
            {progress !== null ? (
              <span
                role="progressbar"
                aria-label="Andamento da compra"
                aria-valuemin={0}
                aria-valuemax={l.min_quantity ?? 0}
                aria-valuenow={total}
                className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full"
              >
                <span className={progress >= 1 ? "bg-success block h-full" : "bg-primary block h-full"} style={{ width: `${Math.max(4, progress * 100)}%` }} />
              </span>
            ) : null}
            <span className="text-muted-foreground truncate text-xs">
              Organiza: {l.author_id === me.id ? "você" : l.author?.display_name || l.author?.full_name}
            </span>
          </span>
        </Link>
      </li>
    );
  };

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Compras em grupo" description="Jaleco, scrub, livro, camiseta da turma: junta o pessoal e sai mais barato.">
          <Button asChild variant="brand" className="mt-3 self-start">
            <Link href={`${base}/novo`}>
              <Plus aria-hidden /> Organizar uma compra
            </Link>
          </Button>
        </PageHeader>

        {open.length > 0 ? (
          <ul className="flex flex-col gap-3">{open.map(card)}</ul>
        ) : (
          <EmptyState
            icon={<Package aria-hidden />}
            title="Nenhuma compra aberta"
            description="Organize o primeiro: diga o que é, as opções (tamanhos) e até quando a turma pode entrar."
          />
        )}

        {past.length > 0 ? (
          <section className="flex flex-col gap-3">
            <SectionHeading title="Encerrados" />
            <ul className="flex flex-col gap-3 opacity-80">{past.map(card)}</ul>
          </section>
        ) : null}
      </div>
    </PageTransition>
  );
}
