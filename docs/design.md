# Design do portal

App de celular moderno (limpo, hierarquia forte, pouco enfeite) com um toque vibrante
da marca e modo escuro de verdade. **Nada** de papel, serif, fita, carimbo, manuscrito
ou polaroid inclinada (o tema "anuário" foi abandonado).

## Fonte

- **Plus Jakarta Sans** (`next/font/google`, variável `--font-jakarta`), única família.
- Títulos: `font-bold`/`font-extrabold` (700-800) com tracking negativo.
  - Large title de tela: `text-[2rem] font-extrabold tracking-[-0.03em]` (use `<PageHeader>`).
  - Título de seção: `text-xl font-bold tracking-[-0.02em]` (use `<SectionHeading>`).
  - `h1-h3` já saem em 700 com `-0.022em` e `text-wrap: balance` (globals.css).
- Texto: 400-500; apoio em `text-muted-foreground text-sm`.
- Números (datas, contagens): `tabular-nums` ou `data-numeric`; `<time>` já é tabular.
- `font-display` ainda existe e aponta para a mesma Jakarta (compatibilidade).

## Cores (tokens em `src/app/globals.css`)

O tema segue o sistema (`prefers-color-scheme`); `dark:` do Tailwind também.

| Token | Uso | Claro | Escuro |
|---|---|---|---|
| `background` | fundo da tela | quase branco frio `oklch(0.982 0.005 285)` | azul-violeta profundo `oklch(0.155 0.026 282)` |
| `card` / `popover` | superfícies | branco | `oklch(0.2 …)` / `oklch(0.235 …)` (camadas) |
| `primary` | marca, ação principal, links, ícone ativo | violeta `oklch(0.53 0.23 285)` + texto branco | lavanda `oklch(0.72 0.18 290)` + texto escuro |
| `secondary` | fundo tingido da marca (chips, badge suave) | violeta bem claro | violeta escuro |
| `highlight` | coral, raro: "novo", "hoje" | `oklch(0.7 0.19 15)` | `oklch(0.76 0.16 15)` |
| `success` / `warning` / `destructive` | estados | verde / âmbar / vermelho | versões claras |
| `muted`, `muted-foreground`, `accent` | neutros, texto de apoio, hover | | |
| `border`, `input` | fios finos (tinta com alfa) | | |

Gradiente da marca (violeta → magenta → coral): `bg-brand` (heróis, ícone do app,
botão principal) e `bg-brand-soft` (tinta leve de fundo). `text-brand` só em número/título grande.
Contraste: tudo pensado para AA; texto branco só sobre `bg-brand`/`primary` (claro) e
tons de estado só como texto sobre o fundo tingido do próprio tom (`bg-success/12 text-success`).

## Utilities próprias

- `surface` — cartão padrão (card + borda fina + `shadow-card`).
- `glass` — vidro fosco para barras fixas/menus (header, bottom nav, toasts).
- `bg-brand`, `bg-brand-soft`, `text-brand` — gradiente da marca.
- `pressable` — encolhe ao pressionar (transição interrompível).
- `hit-slop` — aumenta a área de toque para 44px sem mudar o visual (já vem no `Button size="sm"`).
- `squircle` — cantos contínuos onde o navegador suporta.
- `pt-safe`, `pb-safe`, `px-safe` — safe areas (iPhone).
- Sombras: `shadow-card`, `shadow-elevated` (menus, toasts), `shadow-glow` (elementos de marca).
- `.app-header` — header que fica transparente no topo e vira vidro ao rolar (CSS scroll-driven).
- Raios: base `--radius: 1rem`; cartões `rounded-2xl`, herói `rounded-3xl`, campos/botões `rounded-xl`.

## Componentes

`src/components/ui/`
- `Button` — variantes `default`, `brand` (gradiente; no máximo uma por tela), `outline`,
  `secondary`, `ghost`, `destructive`, `link`; tamanhos `default` (44px), `sm`, `lg`, `icon`.
- `Badge` — sólidas (`default`, `destructive`, `highlight`) e suaves (`secondary`, `success`,
  `warning`, `danger`, `muted`, `outline`). Prefira as suaves.
- `Avatar` — `<Avatar name src? size="xs|sm|md|lg|xl|2xl" ring? decorative? />`. Foto redonda
  ou iniciais sobre gradiente determinístico pelo nome. Exporta `initials()` e `avatarGradient()`.
- `List` + `ListItem` — lista agrupada estilo iOS: `leading`, `title`, `subtitle`, `trailing`,
  `href` (mostra chevron). Use para avisos, eventos, configurações.
- `Card` (+ Header/Title/Description/Content/Footer), `Input`, `Textarea`, `NativeSelect`,
  `Label`, `Separator` (hairline), `Skeleton`/`SkeletonGroup`, `Toaster` (topo no celular,
  canto inferior direito em telas grandes; dispare com `toast()` de `@/lib/toast`).
- `skeletons.tsx` — moldes de carregamento (lista, feed, detalhe); cada rota tem seu `loading.tsx` imitando a tela real.
- `use-sheet-drag.ts` — arrastar para baixo fecha uma folha (bottom sheet) no celular.

`src/components/brand/`
- `HeroCard` + `HeroInset` — cartão em gradiente, um por tela, no topo; `HeroInset` é o bloco
  de vidro dentro dele.
- `QuickAction` + `QuickActionGrid` — atalhos estilo ícone de app (tons `violet`, `coral`,
  `blue`, `green`, `pink`, `amber`), 4 por linha.
- `PageHeader` (large title), `SectionHeading` (título + "Ver tudo"), `Monogram`/`Wordmark`
  (ícone do app em gradiente + nome), `PageTransition` (View Transitions entre páginas).
- Legado, mantidos só para não quebrar imports (não use em código novo):
  `PaperCard` (= `surface`), `Tape` (não renderiza nada), `Polaroid` (foto arredondada, sem
  inclinação), `Stamp` (pílula suave; prefira `Badge`), `Handwritten` (texto pequeno da marca).

`src/components/layout/`: `BottomNav` (tab bar em vidro), `SemesterSwitcher` (pílula + menu),
`ProfileButton` (avatar no header; some na home), `getMyAvatarUrl` (URL assinada, cache por requisição).

`src/components/common/`: `EmptyState`, `ComingSoon`.

## Regras de uso

1. Uma cor de destaque por vez: a marca. Coral (`highlight`) é tempero, não base.
2. Gradiente só em: herói (1 por tela), ícone do app, atalhos, botão `brand`, círculo de ícone vazio.
3. Superfícies lisas: `surface`/`Card`/`List`. Sem texturas, bordas tracejadas ou rotações.
4. Alvos de toque ≥ 44px (`min-h-11`, `size-11`). Foco visível: `focus-visible:ring-[3px] ring-ring/40`.
5. Animação só com transição (interrompível) ou `animate-in` curto; sempre `motion-reduce:` quando for decorativa.
   `prefers-reduced-motion` já zera transições e View Transitions globalmente.
6. Carregamento: `loading.tsx` com `Skeleton` imitando a forma real da tela.
7. Teste claro **e** escuro (DevTools → Rendering → `prefers-color-scheme`).
8. Ícones: `lucide-react`, `strokeWidth` ~1.9 (2.4 quando ativo), `aria-hidden` quando há rótulo.

## Clareza (revisão de UX, dez/2026)

9. Um nome por destino: Início, Avisos, Turma, Agenda, Mais. O mesmo nome na aba, no atalho e no título.
10. Toda tela diz em uma linha para que serve (`PageHeader` com descrição) e o estado vazio ensina o próximo passo.
11. Para o aluno, "a representação" é o grupo (delegado e vices); "o delegado" só quando for a pessoa.
12. Mensagem de erro diz o que fazer ("Confira sua internet e tente de novo"); sucesso diz o que aconteceu.
13. Ação que apaga algo do aluno tem "Desfazer" no toast ou confirmação em dois toques.
14. Fonte mínima de 12px (`text-xs`) no celular.
