/**
 * Início personalizável: cada aluno escolhe a ordem e quais blocos aparecem na home,
 * e quais atalhos ficam na grade de ícones. Fica salvo em `profiles.home_layout` (jsonb).
 * Este arquivo é só dados + validação (roda no servidor e no navegador).
 */

import type { QuickActionTone } from "@/components/brand/quick-action";

// ----- Blocos da home ---------------------------------------------------------

export const HOME_BLOCKS = {
  semestre: { label: "Andamento do semestre", hint: "O próximo compromisso e quantos dias faltam." },
  avisos: { label: "Avisos recentes", hint: "Os últimos recados da representação." },
  agora: { label: "Aula agora / próxima aula", hint: "O que está rolando e o que vem depois." },
  eventos: { label: "Próximos eventos", hint: "Provas, entregas e feriados que vêm aí." },
  atalhos: { label: "Atalhos", hint: "Os ícones para ir direto às seções." },
  reuniao: { label: "Próxima reunião", hint: "A próxima reunião ou assembleia e a pauta. Some quando não há nenhuma marcada." },
  perfil: { label: "Complete seu perfil", hint: "Some sozinho quando o perfil está completo." },
  fotos: { label: "Fotos da turma", hint: "Os álbuns mais recentes. Some quando ainda não há nenhum." },
  aniversarios: { label: "Aniversariantes da semana", hint: "Quem faz aniversário nos próximos dias." },
  fronteira: { label: "Câmbio do dia", hint: "Quanto vale o real em guarani hoje, mais dólar e peso." },
} as const;

export type HomeBlockId = keyof typeof HOME_BLOCKS;
export const HOME_BLOCK_IDS = Object.keys(HOME_BLOCKS) as HomeBlockId[];

// ----- Atalhos ----------------------------------------------------------------

/**
 * `path` é relativo ao semestre (ex.: "/mural" → "/2a/mural").
 * O nome de cada atalho é o mesmo da tab bar e da tela "Mais" (um nome por destino).
 */
export const HOME_SHORTCUTS = {
  mural: { label: "Turma", path: "/mural", tone: "violet" },
  carometro: { label: "Carômetro", path: "/carometro", tone: "blue" },
  avisos: { label: "Avisos", path: "/avisos", tone: "coral" },
  calendario: { label: "Agenda", path: "/calendario", tone: "blue" },
  horarios: { label: "Horários", path: "/horarios", tone: "amber" },
  faltas: { label: "Faltas", path: "/faltas", tone: "pink" },
  demandas: { label: "Pedidos à coordenação", path: "/demandas", tone: "green" },
  contato: { label: "Contato", path: "/contato", tone: "violet" },
  classificados: { label: "Classificados", path: "/classificados", tone: "coral" },
  vaquinhas: { label: "Vaquinhas", path: "/vaquinhas", tone: "green" },
  contas: { label: "Prestação de contas", path: "/contas", tone: "indigo" },
  compras: { label: "Compras em grupo", path: "/compras", tone: "amber" },
  beneficios: { label: "Benefícios", path: "/beneficios", tone: "pink" },
  crush: { label: "Crush secreto", path: "/crush", tone: "coral" },
  provas: { label: "Matéria das provas", path: "/provas", tone: "blue" },
  fotos: { label: "Fotos", path: "/fotos", tone: "pink" },
  reunioes: { label: "Reuniões", path: "/reunioes", tone: "violet" },
  fronteira: { label: "Câmbio", path: "/cambio", tone: "green" },
  ponte: { label: "Ponte ao vivo", path: "/ponte", tone: "blue" },
  mensalidades: { label: "Mensalidade e taxas", path: "/mensalidades", tone: "amber" },
  utilidades: { label: "Mais", path: "/utilidades", tone: "blue" },
} as const satisfies Record<string, { label: string; path: string; tone: QuickActionTone }>;

export type HomeShortcutId = keyof typeof HOME_SHORTCUTS;
export const HOME_SHORTCUT_IDS = Object.keys(HOME_SHORTCUTS) as HomeShortcutId[];
export const MAX_SHORTCUTS = 12;

// ----- Layout -----------------------------------------------------------------

export type HomeLayout = {
  blocks: { id: HomeBlockId; visible: boolean }[];
  shortcuts: HomeShortcutId[];
};

export const DEFAULT_HOME_LAYOUT: HomeLayout = {
  blocks: HOME_BLOCK_IDS.map((id) => ({ id, visible: true })),
  shortcuts: ["horarios", "faltas", "provas", "carometro", "vaquinhas", "contato", "classificados", "demandas"],
};

const isBlockId = (v: unknown): v is HomeBlockId => typeof v === "string" && Object.hasOwn(HOME_BLOCKS, v);
const isShortcutId = (v: unknown): v is HomeShortcutId => typeof v === "string" && Object.hasOwn(HOME_SHORTCUTS, v);

/**
 * Lê o que veio do banco (ou do formulário) e devolve um layout sempre válido:
 * ignora ids desconhecidos e repetidos e acrescenta no fim os blocos que faltarem
 * (assim um bloco novo do portal aparece para todo mundo, inclusive quem já personalizou).
 */
export function normalizeHomeLayout(raw: unknown): HomeLayout {
  if (!raw || typeof raw !== "object") return DEFAULT_HOME_LAYOUT;
  const obj = raw as { blocks?: unknown; shortcuts?: unknown };

  const blocks: HomeLayout["blocks"] = [];
  const seen = new Set<HomeBlockId>();
  if (Array.isArray(obj.blocks)) {
    for (const b of obj.blocks) {
      const id = (b as { id?: unknown } | null)?.id;
      if (!isBlockId(id) || seen.has(id)) continue;
      seen.add(id);
      blocks.push({ id, visible: (b as { visible?: unknown }).visible !== false });
    }
  }
  for (const id of HOME_BLOCK_IDS) if (!seen.has(id)) blocks.push({ id, visible: true });

  let shortcuts: HomeShortcutId[] = DEFAULT_HOME_LAYOUT.shortcuts;
  if (Array.isArray(obj.shortcuts)) {
    // "materiais" virou "provas" (dez/2026): quem já tinha o atalho continua com ele.
    const ids = obj.shortcuts.map((id) => (id === "materiais" ? "provas" : id));
    shortcuts = [...new Set(ids.filter(isShortcutId))].slice(0, MAX_SHORTCUTS);
  }
  return { blocks, shortcuts };
}

export function isDefaultHomeLayout(layout: HomeLayout): boolean {
  return JSON.stringify(layout) === JSON.stringify(DEFAULT_HOME_LAYOUT);
}
