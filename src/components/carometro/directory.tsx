"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Cake, Car, GraduationCap, Search, SearchX } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { PersonSheet } from "./person-sheet";
import type { CityOption, Classmate, GroupOption } from "./types";

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

const chip =
  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-[background-color,color,border-color] duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 [&_svg]:size-4";
const chipOff = "bg-card text-foreground/80 hover:bg-accent border-border";
const chipOn = "bg-primary text-primary-foreground border-primary";

/**
 * Grade do carômetro com busca e filtros no próprio navegador (uma turma cabe
 * inteira na memória). Tocar numa foto abre a ficha do colega.
 */
export function Directory({
  classmates,
  groups,
  cities,
}: {
  classmates: Classmate[];
  groups: GroupOption[];
  cities: CityOption[];
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const [city, setCity] = useState("");
  const [tutorOnly, setTutorOnly] = useState(false);
  const [carpoolOnly, setCarpoolOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);

  const filtered = useMemo(() => {
    const words = normalize(deferredQuery).split(/\s+/).filter(Boolean);
    return classmates.filter(
      (c) =>
        words.every((w) => c.search.includes(w)) &&
        (!group || c.groupId === group) &&
        (!city || c.city === city) &&
        (!tutorOnly || c.isTutor) &&
        (!carpoolOnly || c.carpool),
    );
  }, [classmates, deferredQuery, group, city, tutorOnly, carpoolOnly]);

  const hasFilters = Boolean(query || group || city || tutorOnly || carpoolOnly);
  const open = openId ? (classmates.find((c) => c.id === openId) ?? null) : null;

  function clearAll() {
    setQuery("");
    setGroup(null);
    setCity("");
    setTutorOnly(false);
    setCarpoolOnly(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="search" className="flex flex-col gap-3">
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-[1.1rem] -translate-y-1/2"
            aria-hidden
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nome, matéria, hobby ou cidade"
            aria-label="Buscar colega por nome ou por quem ajuda com uma matéria"
            autoComplete="off"
            enterKeyHint="search"
            className="pl-10"
          />
        </div>

        {/* Chips roláveis no celular: grupo prático (um por vez) e etiquetas. */}
        <div
          role="group"
          aria-label="Filtros"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {groups.map((g) => {
            const active = group === g.id;
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={active}
                onClick={() => setGroup(active ? null : g.id)}
                className={cn(chip, active ? chipOn : chipOff)}
              >
                {g.name}
              </button>
            );
          })}
          {groups.length > 0 ? <span aria-hidden className="bg-border my-2.5 w-px shrink-0" /> : null}
          <button
            type="button"
            aria-pressed={tutorOnly}
            onClick={() => setTutorOnly((v) => !v)}
            className={cn(chip, tutorOnly ? chipOn : chipOff)}
          >
            <GraduationCap strokeWidth={tutorOnly ? 2.4 : 1.9} aria-hidden />
            Monitores
          </button>
          <button
            type="button"
            aria-pressed={carpoolOnly}
            onClick={() => setCarpoolOnly((v) => !v)}
            className={cn(chip, carpoolOnly ? chipOn : chipOff)}
          >
            <Car strokeWidth={carpoolOnly ? 2.4 : 1.9} aria-hidden />
            Carona
          </button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-muted-foreground text-sm" aria-live="polite">
            <span data-numeric className="text-foreground font-semibold">
              {filtered.length}
            </span>{" "}
            {filtered.length === 1 ? "colega" : "colegas"}
            {hasFilters ? (
              <Button type="button" variant="link" size="sm" onClick={clearAll} className="ml-1 h-auto px-1">
                Limpar filtros
              </Button>
            ) : null}
          </p>
          {cities.length > 1 ? (
            <NativeSelect
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-label="Filtrar por cidade"
              className="w-auto max-w-[55%] font-medium"
            >
              <option value="">Todas as cidades</option>
              {cities.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </NativeSelect>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<SearchX aria-hidden />}
          title="Ninguém com esses filtros"
          description="Tente outro nome ou tire algum filtro."
        />
      ) : (
        <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-3 gap-y-5 sm:grid-cols-[repeat(3,minmax(0,1fr))]">
          {filtered.map((c) => (
            <li key={c.id} className="min-w-0">
              <button
                type="button"
                onClick={() => setOpenId(c.id)}
                aria-haspopup="dialog"
                className="group pressable flex w-full flex-col gap-2 rounded-[1.4rem] text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
              >
                <span className="relative block">
                  <Avatar
                    name={c.fullName}
                    src={c.avatarUrl}
                    size="xl"
                    decorative
                    className="squircle shadow-card aspect-square size-auto w-full rounded-[1.4rem] text-4xl transition-[filter] duration-200 group-hover:brightness-[1.04]"
                  />
                  {c.birthdayToday ? (
                    <span className="bg-highlight text-highlight-foreground shadow-elevated absolute top-2 left-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold">
                      <Cake className="size-3.5" aria-hidden />
                      Hoje
                    </span>
                  ) : null}
                  {c.isTutor || c.carpool ? (
                    <span className="absolute right-2 bottom-2 flex gap-1">
                      {c.isTutor ? (
                        <span
                          title="Monitor"
                          className="glass text-foreground grid size-7 place-items-center rounded-full"
                        >
                          <GraduationCap className="size-4" strokeWidth={2.2} aria-hidden />
                        </span>
                      ) : null}
                      {c.carpool ? (
                        <span
                          title="Topa dividir carona"
                          className="glass text-foreground grid size-7 place-items-center rounded-full"
                        >
                          <Car className="size-4" strokeWidth={2.2} aria-hidden />
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </span>
                <span className="min-w-0 px-0.5">
                  <span className="block truncate text-[0.95rem] leading-snug font-bold tracking-[-0.01em]">
                    {c.shortName}
                    {c.isMe ? <span className="text-primary font-semibold"> (você)</span> : null}
                  </span>
                  <span className="text-muted-foreground block truncate text-[0.8rem]">
                    {c.groupName ?? "Sem grupo"}
                  </span>
                  <span className="sr-only">
                    {[
                      c.isTutor ? "Monitor" : null,
                      c.carpool ? "Topa carona" : null,
                      c.birthdayToday ? "Faz aniversário hoje" : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <PersonSheet person={open} onClose={() => setOpenId(null)} />
    </div>
  );
}
