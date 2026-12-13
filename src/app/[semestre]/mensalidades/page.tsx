import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, ExternalLink } from "lucide-react";

import { HeroCard, HeroInset } from "@/components/brand/hero-card";
import { PageHeader } from "@/components/brand/page-header";
import { PageTransition } from "@/components/brand/page-transition";
import { SectionHeading } from "@/components/brand/section-heading";
import { Button } from "@/components/ui/button";
import { getCambio } from "@/lib/fronteira/cambio";
import { formatPYG } from "@/lib/fronteira/format";
import { MENSALIDADES, MENSALIDADES_FONTE, semesterNumber } from "@/lib/fronteira/mensalidades";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Mensalidades" };

const brInt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

/** "R$ 1.931" (sem centavos: é aproximado). */
const approxBRL = (n: number) => `R$ ${brInt.format(Math.round(n))}`;

export default async function MensalidadesPage({ params }: PageProps<"/[semestre]/mensalidades">) {
  const { semestre } = await params;
  const cambio = await getCambio();
  // Guaranis por R$ 1: a Brás (o que o aluno paga) ou, sem ela, o dólar da fronteira.
  const pygPorReal =
    cambio.bras?.transferencia ??
    (cambio.fronteira ? cambio.fronteira.usd.pyg.value / cambio.fronteira.usd.brl.value : null);
  const rateLabel = cambio.bras?.transferencia ? "Brás Câmbio, transferência" : "dólar da fronteira";
  const emReais = (pyg: number) => (pygPorReal ? approxBRL(pyg / pygPorReal) : null);

  const meu = semesterNumber(semestre);
  const atual = MENSALIDADES.find((m) => m.semestre === meu);

  return (
    <PageTransition>
      <div className="flex flex-col gap-7">
        <PageHeader
          title="Mensalidades"
          description="A tabela oficial da UCP. O valor é fixo em guaranis e o real muda com o câmbio do dia."
        />

        {atual ? (
          <HeroCard aria-label={`Mensalidade do ${atual.semestre}º semestre`}>
            <div className="flex flex-col gap-4 p-5">
              <p className="text-sm font-semibold text-white/90">Seu semestre agora: {atual.semestre}º</p>
              <div className="flex flex-col gap-1">
                <p data-numeric className="text-[2.5rem] leading-none font-extrabold tracking-[-0.04em]">
                  {formatPYG(atual.valor)}
                </p>
                {emReais(atual.valor) ? (
                  <p data-numeric className="text-base font-semibold text-white/90">
                    ≈ {emReais(atual.valor)} hoje
                  </p>
                ) : null}
              </div>
              {atual.comDesconto ? (
                <HeroInset className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="text-sm font-semibold text-white/90">Com desconto</span>
                  <span className="text-right">
                    <span data-numeric className="block text-lg font-extrabold">
                      {formatPYG(atual.comDesconto)}
                    </span>
                    {emReais(atual.comDesconto) ? (
                      <span data-numeric className="block text-xs text-white/85">
                        ≈ {emReais(atual.comDesconto)} hoje
                      </span>
                    ) : null}
                  </span>
                </HeroInset>
              ) : null}
            </div>
          </HeroCard>
        ) : null}

        <section className="flex flex-col gap-3" aria-label="Mensalidade por semestre">
          <SectionHeading title="Todos os semestres" />
          <div className="surface squircle overflow-hidden rounded-3xl">
            <table className="w-full text-sm">
              <caption className="sr-only">
                {MENSALIDADES_FONTE.titulo}: valor por semestre em guaranis, com e sem desconto, e o aproximado em reais
                pelo câmbio de hoje.
              </caption>
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs font-semibold">
                  <th scope="col" className="py-2.5 pl-4 font-semibold">
                    Semestre
                  </th>
                  <th scope="col" className="py-2.5 pr-2 text-right font-semibold">
                    Valor
                  </th>
                  <th scope="col" className="py-2.5 pr-4 text-right font-semibold">
                    Com desconto
                  </th>
                </tr>
              </thead>
              <tbody>
                {MENSALIDADES.map((m) => {
                  const isMine = m.semestre === meu;
                  return (
                    <tr
                      key={m.semestre}
                      aria-current={isMine ? "true" : undefined}
                      className={cn("not-last:border-b", isMine && "bg-primary/8")}
                    >
                      <th scope="row" className="py-2.5 pl-4 text-left align-top font-normal">
                        <span
                          className={cn(
                            "inline-grid h-7 min-w-9 place-items-center rounded-lg px-1.5 text-xs font-bold",
                            isMine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                          )}
                        >
                          {m.semestre}º
                        </span>
                        {isMine ? <span className="text-primary ml-1.5 text-xs font-semibold">você</span> : null}
                      </th>
                      <td className="py-2.5 pr-2 text-right align-top">
                        <span data-numeric className="block font-bold">
                          {formatPYG(m.valor)}
                        </span>
                        {emReais(m.valor) ? (
                          <span data-numeric className="text-muted-foreground block text-xs">
                            ≈ {emReais(m.valor)}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2.5 pr-4 text-right align-top">
                        {m.comDesconto ? (
                          <>
                            <span data-numeric className="block font-bold">
                              {formatPYG(m.comDesconto)}
                            </span>
                            {emReais(m.comDesconto) ? (
                              <span data-numeric className="text-muted-foreground block text-xs">
                                ≈ {emReais(m.comDesconto)}
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-muted-foreground" aria-label="sem desconto">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="text-muted-foreground flex flex-col gap-1.5 px-1 text-xs text-pretty">
            <p>
              {pygPorReal ? (
                <>
                  Reais calculados hoje com {formatPYG(pygPorReal)} por R$ 1 ({rateLabel}). A tabela original usou{" "}
                  {formatPYG(MENSALIDADES_FONTE.cotacaoTabela)}.
                </>
              ) : (
                "A cotação de hoje não carregou, então mostramos só os guaranis."
              )}
            </p>
            <p>
              {MENSALIDADES_FONTE.titulo} da UCP, publicada em {MENSALIDADES_FONTE.publicadaEm}.{" "}
              {MENSALIDADES_FONTE.publico}; pode mudar nos próximos períodos.
            </p>
          </div>
        </section>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={`/${semestre}/fronteira#calculadora`}>
              <Calculator aria-hidden /> Fazer contas na calculadora
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <a href={MENSALIDADES_FONTE.driveUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden /> Ver a tabela original
            </a>
          </Button>
        </div>
      </div>
    </PageTransition>
  );
}
