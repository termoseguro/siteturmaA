import { Handshake, Landmark, Users, UsersRound } from "lucide-react";

import { cn } from "@/lib/utils";

const ICONS = { assembleia: Users, representacao: UsersRound, coordenacao: Landmark, outra: Handshake } as const;

export function MeetingKindIcon({ kind, className }: { kind: string; className?: string }) {
  const Icon = ICONS[kind as keyof typeof ICONS] ?? Handshake;
  return <Icon className={cn("size-4", className)} aria-hidden />;
}
