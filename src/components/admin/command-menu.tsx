"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  Landmark,
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  Coins,
  CornerDownLeft,
  BookOpenCheck,
  Gift,
  HandCoins,
  HeartCrack,
  Images,
  Home,
  Link2,
  Megaphone,
  MessageCircle,
  ScrollText,
  Search,
  Ticket,
  UserCheck,
  UserRound,
  UserX,
  Users,
  Inbox,
  type LucideIcon,
} from "lucide-react";

import { isAdminOnlyPath } from "@/lib/auth/admin-only";
import { cn } from "@/lib/utils";
import { listStudentsForCommandMenu } from "@/server/actions/admin";
import { Kbd } from "./kbd";

type Student = Awaited<ReturnType<typeof listStudentsForCommandMenu>>[number];

type Item = {
  id: string;
  group: "Seções" | "Atalhos" | "Alunos";
  label: string;
  hint?: string;
  href: string;
  icon: LucideIcon;
  keywords?: string;
};

const NAV_ITEMS: Item[] = [
  { id: "nav-home", group: "Seções", label: "Visão geral", href: "/admin", icon: Home, keywords: "inicio painel metricas" },
  { id: "nav-pending", group: "Seções", label: "Cadastros pendentes", href: "/admin/alunos?status=pending", icon: UserRound, keywords: "aprovar alunos" },
  { id: "nav-approved", group: "Seções", label: "Alunos aprovados", href: "/admin/alunos?status=approved", icon: Users, keywords: "turma grupos" },
  { id: "nav-rejected", group: "Seções", label: "Cadastros recusados", href: "/admin/alunos?status=rejected", icon: UserX },
  { id: "nav-inbox", group: "Seções", label: "Caixa de entrada", href: "/admin/contato", icon: Inbox, keywords: "contato mensagens perguntas ouvidoria anonimo denuncia classificados anuncios" },
  { id: "nav-demands", group: "Seções", label: "Demandas", href: "/admin/demandas", icon: ClipboardList, keywords: "coordenacao pedidos status triagem propostas" },
  { id: "nav-meetings", group: "Seções", label: "Reuniões e atas", href: "/admin/reunioes", icon: ScrollText, keywords: "pauta assembleia ata reuniao sugestoes" },
  { id: "nav-exams", group: "Seções", label: "Matéria das provas", href: "/admin/provas", icon: BookOpenCheck, keywords: "prova p1 p2 pf final recuperatoria conteudo temas materia materiais" },
  { id: "nav-photos", group: "Seções", label: "Fotos da turma", href: "/admin/fotos", icon: Images, keywords: "album galeria festa evento revisar imagem" },
  { id: "nav-funds", group: "Seções", label: "Vaquinhas", href: "/admin/vaquinhas", icon: HandCoins, keywords: "dinheiro pix arrecadacao presente prestacao de contas" },
  { id: "nav-cash", group: "Seções", label: "Prestação de contas", href: "/admin/contas", icon: Landmark, keywords: "caixa saldo extrato banco ofx csv entrada saida comprovante transparencia" },
  { id: "nav-fees", group: "Seções", label: "Valores da faculdade", href: "/admin/valores", icon: Coins, keywords: "mensalidade prova recuperacao final taxa cambio calculadora" },
  { id: "nav-crush", group: "Seções", label: "Crush secreto: denúncias", href: "/admin/crush", icon: HeartCrack, keywords: "tinder cutucada denuncia bloqueio" },
  { id: "nav-partners", group: "Seções", label: "Clube de benefícios", href: "/admin/beneficios", icon: Gift, keywords: "parceiros desconto cupom" },
  { id: "nav-notices", group: "Seções", label: "Avisos", href: "/admin/avisos", icon: Megaphone, keywords: "comunicado mural" },
  { id: "nav-calendar", group: "Seções", label: "Calendário", href: "/admin/calendario", icon: CalendarDays, keywords: "prova evento agenda" },
  { id: "nav-subjects", group: "Seções", label: "Matérias e horários", href: "/admin/materias", icon: BookOpen, keywords: "disciplina grade aula sala faltas carga horaria" },
  { id: "nav-links", group: "Seções", label: "Links", href: "/admin/links", icon: Link2, keywords: "utilidades atalhos" },
  { id: "nav-whatsapp", group: "Seções", label: "WhatsApp", href: "/admin/whatsapp", icon: MessageCircle, keywords: "bot zap grupos fila envio z-api" },
  { id: "nav-ia", group: "Seções", label: "IA da turma", href: "/admin/ia", icon: MessageCircle, keywords: "ia secretaria bot perguntas frequentes faq gemini testar" },
  { id: "nav-invites", group: "Seções", label: "Convites", href: "/admin/convites", icon: Ticket, keywords: "codigo" },
  { id: "nav-semesters", group: "Seções", label: "Semestres e grupos", href: "/admin/semestres", icon: CalendarRange, keywords: "grupo pratico" },
  { id: "act-invite", group: "Atalhos", label: "Gerar convite", href: "/admin/convites#novo-convite", icon: Ticket, keywords: "novo codigo" },
  { id: "act-schedule-import", group: "Atalhos", label: "Importar grade de horários", href: "/admin/materias/importar", icon: BookOpen, keywords: "colar aulas salas grade" },
  { id: "act-subject", group: "Atalhos", label: "Nova matéria", href: "/admin/materias/nova", icon: BookOpen, keywords: "disciplina criar" },
  { id: "act-semester", group: "Atalhos", label: "Criar semestre", href: "/admin/semestres#novo-semestre", icon: CalendarRange, keywords: "novo" },
  { id: "act-wa-group", group: "Atalhos", label: "Cadastrar grupo de WhatsApp", href: "/admin/whatsapp#grupos", icon: MessageCircle, keywords: "bot zap novo grupo" },
  { id: "act-wa-failed", group: "Atalhos", label: "Falhas de envio no WhatsApp", href: "/admin/whatsapp?fila=failed#fila", icon: MessageCircle, keywords: "bot fila erro reenviar" },
  { id: "act-portal", group: "Atalhos", label: "Voltar ao portal", href: "/", icon: ArrowLeft, keywords: "sair site" },
];

const STATUS_LABEL: Record<Student["status"], string> = {
  approved: "aprovado",
  pending: "pendente",
  rejected: "recusado",
  blocked: "bloqueado",
};

function normalize(s: string) {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

const noopSubscribe = () => () => {};
/** Mostra ⌘ no Mac e Ctrl no resto. No servidor assume Ctrl (sem erro de hidratação). */
function useIsMac() {
  return useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad/i.test(navigator.userAgent),
    () => false,
  );
}

/** Botão "Buscar ⌘K" + menu de comandos do painel (Ctrl/Cmd+K). */
export function CommandMenu({ isAdmin = false }: { isAdmin?: boolean }) {
  const router = useRouter();
  const isMac = useIsMac();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [students, setStudents] = useState<Student[] | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const openMenu = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setQuery("");
    setActive(0);
    setOpen(true);
    // Recarrega a cada abertura (a lista muda conforme o delegado aprova).
    listStudentsForCommandMenu()
      .then(setStudents)
      .catch(() => setStudents((s) => s ?? []));
  }, []);

  const closeMenu = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => returnFocus.current?.focus?.());
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) closeMenu();
        else openMenu();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, openMenu, closeMenu]);

  const results = useMemo(() => {
    const q = normalize(query.trim());
    const nav = NAV_ITEMS.filter((i) => isAdmin || !isAdminOnlyPath(i.href)).filter((i) => !q || normalize(`${i.label} ${i.keywords ?? ""}`).includes(q));
    const people: Item[] = q
      ? (students ?? [])
          .filter((s) => normalize(s.name).includes(q))
          .slice(0, 8)
          .map((s) => ({
            id: `aluno-${s.id}`,
            group: "Alunos",
            label: s.name,
            hint: STATUS_LABEL[s.status],
            href: `/admin/alunos?status=${s.status === "blocked" ? "approved" : s.status}&aluno=${s.id}`,
            icon: s.status === "approved" ? UserCheck : UserRound,
          }))
      : [];
    // Quando há busca, alunos primeiro: é o que o delegado mais procura.
    return q ? [...people, ...nav] : nav;
  }, [query, students, isAdmin]);

  const current = Math.min(active, Math.max(0, results.length - 1));

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current, open]);

  function go(item: Item | undefined) {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  }

  function onInputKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((current + 1) % Math.max(1, results.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((current - 1 + results.length) % Math.max(1, results.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[current]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeMenu();
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openMenu}
        className="bg-muted text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring/40 flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px]"
        aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
        aria-label="Buscar"
      >
        <Search className="size-4" aria-hidden />
        <span className="hidden sm:inline">Buscar</span>
        <span className="hidden items-center gap-0.5 sm:flex" aria-hidden>
          <Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd>
          <Kbd>K</Kbd>
        </span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
          <div
            className="animate-in fade-in absolute inset-0 bg-black/40 duration-150 motion-reduce:animate-none"
            onClick={closeMenu}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu de comandos"
            className="bg-popover text-popover-foreground animate-in fade-in zoom-in-95 shadow-elevated squircle relative flex max-h-[70vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border duration-150 motion-reduce:animate-none"
          >
            <div className="flex items-center gap-2 border-b px-3">
              <Search className="text-muted-foreground size-4 shrink-0" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKey}
                placeholder="Buscar aluno pelo nome ou ir para…"
                className="placeholder:text-muted-foreground h-12 flex-1 bg-transparent text-base outline-none sm:text-sm"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={results[current] ? `${listId}-${results[current].id}` : undefined}
                aria-autocomplete="list"
              />
              <Kbd>Esc</Kbd>
            </div>

            <div ref={listRef} id={listId} role="listbox" aria-label="Resultados" className="overflow-y-auto p-1.5">
              {results.length === 0 ? (
                <p className="text-muted-foreground px-3 py-8 text-center text-sm">
                  {students === null ? "Carregando a lista da turma…" : `Ninguém chamado “${query}” por aqui.`}
                </p>
              ) : (
                results.map((item, index) => {
                  const header = index === 0 || results[index - 1].group !== item.group ? item.group : null;
                  const Icon = item.icon;
                  const selected = index === current;
                  return (
                    <div key={item.id}>
                      {header ? (
                        <p className="text-muted-foreground px-2.5 pt-2.5 pb-1 text-xs font-semibold">
                          {header}
                        </p>
                      ) : null}
                      <div
                        id={`${listId}-${item.id}`}
                        role="option"
                        aria-selected={selected}
                        data-index={index}
                        onMouseMove={() => setActive(index)}
                        onClick={() => go(item)}
                        className={cn(
                          "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium",
                          selected ? "bg-secondary text-secondary-foreground" : "",
                        )}
                      >
                        <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.hint ? <span className="text-muted-foreground text-xs">{item.hint}</span> : null}
                        {selected ? <CornerDownLeft className="text-muted-foreground size-3.5" aria-hidden /> : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="text-muted-foreground bg-muted/40 flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3 py-2 text-xs">
              <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> navegar
              </span>
              <span className="flex items-center gap-1">
                <Kbd>↵</Kbd> abrir
              </span>
              <span className="flex items-center gap-1">
                <Kbd>A</Kbd>/<Kbd>R</Kbd> aprovar/recusar na lista de alunos
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
