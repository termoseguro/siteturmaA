import { CopyButton } from "@/components/admin/copy-button";

/**
 * QR Code + "copia e cola". O SVG é gerado no servidor pela biblioteca qrcode a partir do
 * payload Pix (só letras/números), então é seguro injetar.
 */
export function PixBox({
  svg,
  payload,
  name,
  amountLabel,
  otherPayment,
  centsNote,
}: {
  svg: string;
  payload: string;
  name: string;
  amountLabel: string | null;
  /** Outra forma de pagar configurada pela representação (ex.: dinheiro em mãos). */
  otherPayment?: string | null;
  /** Centavos de identificação: avisa para não arredondar. */
  centsNote?: boolean;
}) {
  return (
    <div className="surface squircle flex flex-col items-center gap-4 rounded-3xl p-5 text-center">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold tracking-[-0.02em]">Pague com Pix</h2>
        <p className="text-muted-foreground text-sm">
          {amountLabel ? (
            <>
              <span data-numeric className="text-foreground font-bold">
                {amountLabel}
              </span>{" "}
              para {name}
            </>
          ) : (
            <>Para {name}. Digite o valor no app do banco.</>
          )}
        </p>
      </div>
      {centsNote && amountLabel ? (
        <p className="bg-success/12 text-foreground w-full rounded-2xl px-4 py-3 text-left text-sm text-pretty">
          <span className="text-success block text-xs font-bold">Pague exatamente {amountLabel}</span>
          Os centavos são só seus: é por eles que a representação reconhece seu Pix no extrato. Não arredonde.
        </p>
      ) : null}
      <div
        className="w-full max-w-56 rounded-2xl bg-white p-3 [&_svg]:h-auto [&_svg]:w-full"
        role="img"
        aria-label="QR Code do Pix"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="flex w-full flex-col gap-2">
        <p className="text-muted-foreground text-xs">No celular? Copie o código e cole em “Pix copia e cola” no app do banco.</p>
        <code className="bg-muted text-muted-foreground block max-h-16 overflow-hidden rounded-xl px-3 py-2 text-left font-mono text-[0.7rem] break-all">
          {payload}
        </code>
        <div className="flex justify-center">
          <CopyButton text={payload} label="Copiar código Pix" toastTitle="Código Pix copiado" variant="default" />
        </div>
      </div>
      {otherPayment ? (
        <p className="bg-muted w-full rounded-2xl px-4 py-3 text-left text-sm whitespace-pre-line">
          <span className="text-muted-foreground block text-xs font-semibold">Não tem Pix? Outra forma de pagar</span>
          {otherPayment}
        </p>
      ) : (
        <p className="text-muted-foreground text-xs text-pretty">Não tem Pix? Fale com quem organiza para combinar outro jeito.</p>
      )}
    </div>
  );
}
