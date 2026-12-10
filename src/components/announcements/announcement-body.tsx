import { Fragment } from "react";

import { cn } from "@/lib/utils";

const URL_PATTERN = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;

/**
 * Corpo do aviso: texto simples, quebras de linha preservadas e links clicáveis.
 * Nada de HTML vindo do banco: cada pedaço vira texto ou <a> montado pelo React.
 */
export function AnnouncementBody({ text, className }: { text: string; className?: string }) {
  const paragraphs = text.trim().split(/\n{2,}/);
  return (
    <div className={cn("flex max-w-[68ch] flex-col gap-4 text-[1.02rem] leading-relaxed text-pretty", className)}>
      {paragraphs.map((p, i) => (
        <p key={i} className="break-words whitespace-pre-line">
          {p.split(URL_PATTERN).map((part, j) =>
            j % 2 === 1 ? (
              <a
                key={j}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary decoration-primary/35 hover:decoration-primary font-medium break-all underline underline-offset-[3px]"
              >
                {part.replace(/^https?:\/\/(www\.)?/, "")}
              </a>
            ) : (
              <Fragment key={j}>{part}</Fragment>
            ),
          )}
        </p>
      ))}
    </div>
  );
}
