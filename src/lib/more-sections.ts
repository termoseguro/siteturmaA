import type { QuickActionTone } from "@/components/brand/quick-action";
import {
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Coins,
  Receipt,
  BookOpenCheck,
  Gift,
  HandCoins,
  Heart,
  Landmark,
  Images,
  MessageSquareText,
  Package,
  ScrollText,
  ShoppingBag,
  Video,
  type LucideIcon,
} from "lucide-react";

/** Tudo que não cabe na tab bar, agrupado por assunto. Os nomes são os mesmos dos atalhos da home. */
export const MORE_SECTIONS: {
  title: string;
  items: {
    path: string;
    tone: QuickActionTone;
    title: string;
    subtitle: string;
    icon: LucideIcon;
  }[];
}[] = [
  {
    title: "Estudos",
    items: [
      {
        path: "/horarios",
        tone: "blue",
        title: "Horários",
        subtitle: "Aulas e salas da semana",
        icon: CalendarClock,
      },
      {
        path: "/faltas",
        tone: "pink",
        title: "Faltas",
        subtitle: "Quantas faltas você ainda pode ter",
        icon: ClipboardCheck,
      },
      {
        path: "/provas",
        tone: "amber",
        title: "Matéria das provas",
        subtitle: "O que cai na P1, P2 e PF, com data",
        icon: BookOpenCheck,
      },
    ],
  },
  {
    title: "Falar com a representação",
    items: [
      {
        path: "/contato",
        tone: "violet",
        title: "Contato",
        subtitle: "Mensagem com seu nome ou anônima",
        icon: MessageSquareText,
      },
      {
        path: "/demandas",
        tone: "green",
        title: "Pedidos à coordenação",
        subtitle: "Problemas da turma e o andamento",
        icon: ClipboardList,
      },
      {
        path: "/reunioes",
        tone: "indigo",
        title: "Reuniões",
        subtitle: "Pauta, atas e sugestões",
        icon: ScrollText,
      },
    ],
  },
  {
    title: "Dinheiro e compras",
    items: [
      {
        path: "/vaquinhas",
        tone: "green",
        title: "Vaquinhas",
        subtitle: "Pague pelo Pix e veja as contas",
        icon: HandCoins,
      },
      {
        path: "/contas",
        tone: "indigo",
        title: "Prestação de contas",
        subtitle: "Saldo da turma, entradas e saídas",
        icon: Landmark,
      },
      {
        path: "/compras",
        tone: "amber",
        title: "Compras em grupo",
        subtitle: "Compras juntos saem mais baratas",
        icon: Package,
      },
      {
        path: "/classificados",
        tone: "coral",
        title: "Classificados",
        subtitle: "Venda, carona, moradia, achados",
        icon: ShoppingBag,
      },
      {
        path: "/beneficios",
        tone: "pink",
        title: "Benefícios",
        subtitle: "Descontos para a turma",
        icon: Gift,
      },
      {
        path: "/mensalidades",
        tone: "indigo",
        title: "Mensalidade e taxas UCP",
        subtitle: "Mensalidade e provas, em guaranis e reais",
        icon: Receipt,
      },
      {
        path: "/cambio",
        tone: "teal",
        title: "Câmbio",
        subtitle: "Real, guarani, dólar e peso de hoje",
        icon: Coins,
      },
      {
        path: "/ponte",
        tone: "coral",
        title: "Ponte ao vivo",
        subtitle: "Tempo de travessia e câmera ao vivo",
        icon: Video,
      },
    ],
  },
  {
    title: "Social",
    items: [
      {
        path: "/fotos",
        tone: "blue",
        title: "Fotos da turma",
        subtitle: "Álbuns dos nossos dias, mande as suas",
        icon: Images,
      },
      {
        path: "/crush",
        tone: "coral",
        title: "Crush secreto",
        subtitle: "Match anônimo, só 18+",
        icon: Heart,
      },
    ],
  },
];
