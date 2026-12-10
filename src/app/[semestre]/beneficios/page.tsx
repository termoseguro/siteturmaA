import type { Metadata } from "next";
import { AtSign, ExternalLink, Gift, MapPin, Ticket } from "lucide-react";

import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Clube de benefícios" };

const untilFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

export default async function BeneficiosPage() {
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Asuncion" }).format(new Date());
  const { data: partners } = await supabase
    .from("partners")
    .select("id, name, category, description, discount, coupon_code, how_to_use, address, url, instagram, logo_path, valid_until")
    .eq("is_active", true)
    .or(`valid_until.is.null,valid_until.gte.${today}`)
    .order("sort_order")
    .order("name");
  const logo = (path: string | null) => (path ? supabase.storage.from("partners").getPublicUrl(path).data.publicUrl : null);

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader title="Clube de benefícios" description="Descontos negociados pela representação para quem é da turma." />
        {partners && partners.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {partners.map((p) => {
              const src = logo(p.logo_path);
              const maps = p.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}` : null;
              return (
                <li key={p.id} className="squircle bg-card shadow-card flex flex-col gap-3 rounded-3xl border p-4">
                  <div className="flex items-center gap-3">
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element -- logo público do parceiro
                      <img src={src} alt="" className="squircle size-14 shrink-0 rounded-2xl border object-cover" />
                    ) : (
                      <span className="squircle bg-highlight/14 grid size-14 shrink-0 place-items-center rounded-2xl text-[oklch(0.55_0.19_25)] dark:text-highlight">
                        <Gift className="size-6" aria-hidden />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-lg leading-tight font-bold">{p.name}</p>
                      <p className="text-muted-foreground text-xs font-semibold">{p.category}</p>
                    </div>
                  </div>
                  <p className="text-primary text-xl leading-snug font-extrabold tracking-[-0.02em] text-balance">{p.discount}</p>
                  {p.description ? <p className="text-foreground/90 text-sm text-pretty">{p.description}</p> : null}
                  {p.how_to_use ? (
                    <p className="bg-muted rounded-xl px-3.5 py-2.5 text-sm text-pretty">
                      <span className="font-bold">Como usar: </span>
                      {p.how_to_use}
                    </p>
                  ) : null}
                  {p.coupon_code ? (
                    <p className="flex items-center gap-2 text-sm">
                      <Ticket className="text-primary size-4" aria-hidden />
                      Cupom:
                      <code className="bg-primary/10 text-primary rounded-lg px-2 py-0.5 font-bold select-all">{p.coupon_code}</code>
                    </p>
                  ) : null}
                  <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
                    {maps ? (
                      <a href={maps} target="_blank" rel="noopener noreferrer" className="hover:text-foreground inline-flex items-center gap-1">
                        <MapPin className="size-4" aria-hidden /> {p.address}
                      </a>
                    ) : null}
                    {p.instagram ? (
                      <a href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noopener noreferrer" className="hover:text-foreground inline-flex items-center gap-1">
                        <AtSign className="size-4" aria-hidden /> {p.instagram}
                      </a>
                    ) : null}
                    {p.url ? (
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground inline-flex items-center gap-1">
                        <ExternalLink className="size-4" aria-hidden /> Site
                      </a>
                    ) : null}
                  </div>
                  {p.valid_until ? (
                    <Badge variant="muted">Válido até {untilFmt.format(new Date(`${p.valid_until}T00:00:00Z`)).replace(".", "")}</Badge>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState
            icon={<Gift aria-hidden />}
            title="Parcerias a caminho"
            description="A representação está negociando com copiadoras, cafeterias e comércios perto da faculdade."
          />
        )}
      </div>
    </PageTransition>
  );
}
