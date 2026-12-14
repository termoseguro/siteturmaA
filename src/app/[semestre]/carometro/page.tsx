import type { Metadata } from "next";
import { Users } from "lucide-react";

import { PageTransition } from "@/components/brand/page-transition";
import { PageHeader } from "@/components/brand/page-header";
import { Directory } from "@/components/carometro/directory";
import type { CityOption, Classmate, GroupOption } from "@/components/carometro/types";
import { EmptyState } from "@/components/common/empty-state";
import { requireStudent } from "@/lib/auth/guards";
import { CITIES, cityLabel } from "@/lib/cities";
import { APP_TIMEZONE } from "@/lib/env";
import { formatPhone, whatsappLink } from "@/lib/phone";
import { getSemesterByCode } from "@/lib/semesters";
import { TurmaTabs } from "@/components/mural/turma-tabs";
import { relationshipLabel } from "@/lib/relationship";
import { LANGUAGE_LABEL, type Language } from "@/lib/social";
import { signedAvatarUrls } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Carômetro" };

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "DD/MM" (como get_directory devolve) → "12 de março". */
function birthdayLabel(dayMonth: string | null): string | null {
  const match = dayMonth?.match(/^(\d{2})\/(\d{2})$/);
  if (!match) return null;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[1])} de ${month}` : null;
}

const todayDayMonth = new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIMEZONE, day: "2-digit", month: "2-digit" });

/** Sem acento e em minúsculas, para a busca casar "joao" com "João". */
function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function shortNameOf(fullName: string, displayName: string | null) {
  if (displayName?.trim()) return displayName.trim();
  const words = fullName.trim().split(/\s+/);
  return words.length > 1 ? `${words[0]} ${words[words.length - 1]}` : (words[0] ?? "");
}

export default async function CarometroPage({ params }: PageProps<"/[semestre]/carometro">) {
  const { semestre } = await params;
  // O layout já validou o semestre e o login.
  const semester = (await getSemesterByCode(semestre))!;
  const me = await requireStudent();
  const supabase = await createClient();

  // get_directory() é a única porta para o contato dos colegas: ela já esconde
  // telefone/e-mail de quem ativou a privacidade. Cidade e carona vêm de profiles
  // (dados públicos para aprovados, via RLS).
  const [{ data: directory, error }, { data: groups }] = await Promise.all([
    supabase.rpc("get_directory", { p_semester_id: semester.id }),
    supabase.from("practical_groups").select("id, name").eq("semester_id", semester.id).order("sort_order"),
  ]);
  if (error) throw new Error(`Falha ao carregar o carômetro: ${error.message}`);

  const rows = directory ?? [];
  const ids = rows.map((r) => r.student_id);
  const [{ data: extras }, avatarUrls, { data: rels }] = await Promise.all([
    ids.length
      ? supabase
          .from("profiles")
          .select("id, city, carpool, hide_contact, bio, hometown, instagram, languages, can_help, needs_help, interests")
          .in("id", ids)
      : Promise.resolve({ data: [] }),
    signedAvatarUrls(rows.map((r) => r.avatar_path)),
    // Estado civil: o RLS só devolve quem escolheu "toda a turma" (e a própria linha).
    ids.length
      ? supabase.from("relationship_status").select("student_id, status, visibility").in("student_id", ids).eq("visibility", "turma")
      : Promise.resolve({ data: [] }),
  ]);
  const relById = new Map((rels ?? []).map((r) => [r.student_id, relationshipLabel(r.status)]));
  const extraById = new Map((extras ?? []).map((e) => [e.id, e]));
  const today = todayDayMonth.format(new Date());

  const classmates: Classmate[] = rows.map((r) => {
    const extra = extraById.get(r.student_id);
    const isMe = r.student_id === me.id;
    // Reforço: mesmo para a equipe (que get_directory deixa ver tudo), o carômetro
    // nunca mostra o contato de quem pediu para escondê-lo. A própria pessoa vê o seu.
    const contactHidden = Boolean(extra?.hide_contact) && !isMe;
    const phone = contactHidden ? null : (r.phone_e164 ?? null);
    const email = contactHidden ? null : (r.email ?? null);
    const displayName = r.display_name?.trim() || null;
    const fullName = r.full_name?.trim() || displayName || "Colega";
    const city = extra?.city ?? null;
    const groupName = r.practical_group ?? null;
    const tags = (r.tags ?? []).filter(Boolean);
    return {
      id: r.student_id,
      fullName,
      shortName: shortNameOf(fullName, displayName),
      displayName,
      avatarUrl: r.avatar_path ? (avatarUrls[r.avatar_path] ?? null) : null,
      groupId: r.practical_group_id ?? null,
      groupName,
      city,
      cityLabel: city ? cityLabel(city) || null : null,
      isTutor: Boolean(r.is_tutor),
      carpool: Boolean(extra?.carpool),
      tags,
      birthday: birthdayLabel(r.birthday_day_month ?? null),
      birthdayToday: r.birthday_day_month === today,
      isMe,
      contactHidden,
      phoneDisplay: phone ? formatPhone(phone) : null,
      whatsappUrl: phone ? whatsappLink(phone) : null,
      email,
      social: {
        bio: extra?.bio ?? null,
        hometown: extra?.hometown ?? null,
        instagram: extra?.instagram ?? null,
        languages: extra?.languages ?? [],
        canHelp: extra?.can_help ?? [],
        needsHelp: extra?.needs_help ?? [],
        interests: extra?.interests ?? [],
        relationship: relById.get(r.student_id) ?? null,
      },
      kudosHref: isMe ? null : `/${semestre}/mural?elogiar=${r.student_id}`,
      // Busca também por "quem ajuda com", hobbies, origem e idiomas.
      search: normalize(
        [
          fullName,
          displayName,
          groupName,
          ...tags,
          ...(extra?.can_help ?? []),
          ...(extra?.interests ?? []),
          extra?.hometown,
          ...(extra?.languages ?? []).map((l) => LANGUAGE_LABEL[l as Language] ?? l),
        ]
          .filter(Boolean)
          .join(" "),
      ),
    };
  });

  const groupOptions: GroupOption[] = groups ?? [];
  const usedCities = new Set(classmates.map((c) => c.city).filter(Boolean));
  const cityOptions: CityOption[] = CITIES.filter((c) => usedCities.has(c.value)).map((c) => ({
    value: c.value,
    label: c.label,
  }));

  return (
    <PageTransition>
      <div className="flex flex-col gap-5">
        <TurmaTabs base={`/${semestre}`} active="carometro" />
        <PageHeader
          title="Carômetro"
          note={classmates.length ? `${classmates.length} na turma` : undefined}
          description="Rostos, nomes e como falar com cada um."
        />
        {classmates.length === 0 ? (
          <EmptyState
            icon={<Users aria-hidden />}
            title="Ninguém por aqui ainda"
            description="Assim que os colegas forem aprovados neste semestre, as fotos aparecem aqui."
          />
        ) : (
          <Directory classmates={classmates} groups={groupOptions} cities={cityOptions} />
        )}
      </div>
    </PageTransition>
  );
}
