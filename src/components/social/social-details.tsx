import { AtSign, Globe, HandHelping, Heart, HeartHandshake, Languages, LifeBuoy } from "lucide-react";
import type { ReactNode } from "react";

import { LANGUAGE_LABEL, type Language } from "@/lib/social";
import { cn } from "@/lib/utils";

export type SocialInfo = {
  bio: string | null;
  hometown: string | null;
  instagram: string | null;
  languages: string[];
  canHelp: string[];
  needsHelp: string[];
  interests: string[];
  /** Estado civil já em texto (ex.: "Solteiro(a)"), só quando a pessoa deixou a turma ver. */
  relationship?: string | null;
};

export function hasSocialInfo(s: SocialInfo) {
  return Boolean(
    s.bio || s.hometown || s.instagram || s.languages.length || s.canHelp.length || s.needsHelp.length || s.interests.length || s.relationship,
  );
}

/** Bio, "posso ajudar", "preciso de ajuda", hobbies, idiomas, origem e Instagram. Usado no perfil e no carômetro. */
export function SocialDetails({ info, className }: { info: SocialInfo; className?: string }) {
  if (!hasSocialInfo(info)) return null;
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {info.bio ? <p className="text-foreground/90 text-[0.95rem] text-pretty whitespace-pre-line">{info.bio}</p> : null}
      <ChipRow icon={<HandHelping />} label="Posso ajudar com" items={info.canHelp} tone="bg-success/12 text-success" />
      <ChipRow icon={<LifeBuoy />} label="Preciso de ajuda com" items={info.needsHelp} tone="bg-warning/14 text-warning" />
      <ChipRow icon={<Heart />} label="Curte" items={info.interests} tone="bg-primary/10 text-primary" />
      {info.languages.length || info.hometown || info.instagram || info.relationship ? (
        <dl className="text-muted-foreground flex flex-col gap-2 text-sm">
          {info.relationship ? (
            <Meta icon={<HeartHandshake />} label="Estado civil">
              {info.relationship}
            </Meta>
          ) : null}
          {info.languages.length ? (
            <Meta icon={<Languages />} label="Idiomas">
              {info.languages.map((l) => LANGUAGE_LABEL[l as Language] ?? l).join(", ")}
            </Meta>
          ) : null}
          {info.hometown ? (
            <Meta icon={<Globe />} label="De onde é">
              {info.hometown}
            </Meta>
          ) : null}
          {info.instagram ? (
            <Meta icon={<AtSign />} label="Instagram">
              <a
                href={`https://instagram.com/${info.instagram}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary font-semibold underline-offset-4 hover:underline"
              >
                @{info.instagram}
              </a>
            </Meta>
          ) : null}
        </dl>
      ) : null}
    </div>
  );
}

function ChipRow({ icon, label, items, tone }: { icon: ReactNode; label: string; items: string[]; tone: string }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold [&_svg]:size-3.5">
        {icon}
        {label}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((t) => (
          <li key={t} className={cn("inline-flex h-7 items-center rounded-full px-2.5 text-[0.8rem] font-semibold", tone)}>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Meta({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 [&_svg]:size-4 [&_svg]:shrink-0">
      {icon}
      <dt className="sr-only">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
