import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Renderiza o "passo a passo" (body_md) com um subconjunto seguro de Markdown,
 * sem HTML cru: listas numeradas (1.), listas com hífen (-), títulos (#),
 * **negrito** e links http(s) automáticos. Linhas em branco separam parágrafos.
 */

type Block =
  | { type: "ol"; items: string[] }
  | { type: "ul"; items: string[] }
  | { type: "h"; text: string }
  | { type: "p"; lines: string[] };

const OL = /^\s*\d+[.)]\s+(.*)$/;
const UL = /^\s*[-*•]\s+(.*)$/;
const H = /^\s*#{1,6}\s+(.*)$/;

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  // O bloco aberto é sempre o último da lista; `open` diz se ainda aceita linhas.
  let open = false;
  const last = () => (open ? blocks[blocks.length - 1] : undefined);

  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      open = false;
      continue;
    }
    const ol = OL.exec(line);
    const ul = ol ? null : UL.exec(line);
    const h = ol || ul ? null : H.exec(line);
    const prev = last();
    if (ol) {
      if (prev?.type === "ol") prev.items.push(ol[1]);
      else blocks.push({ type: "ol", items: [ol[1]] });
      open = true;
    } else if (ul) {
      if (prev?.type === "ul") prev.items.push(ul[1]);
      else blocks.push({ type: "ul", items: [ul[1]] });
      open = true;
    } else if (h) {
      blocks.push({ type: "h", text: h[1] });
      open = false;
    } else {
      if (prev?.type === "p") prev.lines.push(line.trim());
      else blocks.push({ type: "p", lines: [line.trim()] });
      open = true;
    }
  }
  return blocks;
}

const INLINE = /(\*\*[^*]+\*\*|https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g;

function inline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} className="text-foreground font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={key}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary decoration-primary/30 hover:decoration-primary break-all underline underline-offset-4"
        >
          {part.replace(/^https?:\/\/(www\.)?/, "")}
        </a>
      );
    }
    return part;
  });
}

export function StepsText({ text, className }: { text: string; className?: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className={cn("text-muted-foreground flex max-w-prose flex-col gap-3 text-sm leading-relaxed text-pretty", className)}>
      {blocks.map((b, i) => {
        const k = `b${i}`;
        if (b.type === "h") {
          return (
            <p key={k} className="text-foreground pt-1 font-bold">
              {inline(b.text, k)}
            </p>
          );
        }
        if (b.type === "p") {
          return (
            <p key={k}>
              {b.lines.map((l, j) => (
                <span key={j}>
                  {j > 0 ? <br /> : null}
                  {inline(l, `${k}-${j}`)}
                </span>
              ))}
            </p>
          );
        }
        if (b.type === "ul") {
          return (
            <ul key={k} className="flex flex-col gap-1.5 pl-1">
              {b.items.map((item, j) => (
                <li key={j} className="flex gap-2.5">
                  <span className="bg-muted-foreground/50 mt-[0.6em] size-1.5 shrink-0 rounded-full" aria-hidden />
                  <span>{inline(item, `${k}-${j}`)}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <ol key={k} className="flex flex-col gap-2">
            {b.items.map((item, j) => (
              <li key={j} className="flex gap-3">
                <span
                  data-numeric
                  className="bg-secondary text-secondary-foreground grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold"
                >
                  {j + 1}
                </span>
                <span className="text-foreground/85 pt-0.5">{inline(item, `${k}-${j}`)}</span>
              </li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}
