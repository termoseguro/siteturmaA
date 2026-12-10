import type { SocialInfo } from "@/components/social/social-details";

/**
 * Colega como chega ao navegador no carômetro. Montado no servidor a partir de
 * get_directory() (que já respeita hide_contact) e de profiles (cidade/carona).
 * Telefone e e-mail só vêm preenchidos quando o contato é visível.
 */
export type Classmate = {
  id: string;
  fullName: string;
  /** Nome curto para a grade (apelido ou primeiro + último nome). */
  shortName: string;
  /** Apelido escolhido pela pessoa, quando houver. */
  displayName: string | null;
  avatarUrl: string | null;
  groupId: string | null;
  groupName: string | null;
  city: string | null;
  cityLabel: string | null;
  isTutor: boolean;
  carpool: boolean;
  tags: string[];
  /** "12 de março" (nunca o ano). */
  birthday: string | null;
  birthdayToday: boolean;
  isMe: boolean;
  /** true quando a pessoa ativou "esconder meu contato". */
  contactHidden: boolean;
  phoneDisplay: string | null;
  whatsappUrl: string | null;
  email: string | null;
  /** Bio, ajuda, hobbies, idiomas, origem e Instagram (perfil social). */
  social: SocialInfo;
  /** Link para elogiar no mural (null para a própria pessoa). */
  kudosHref: string | null;
  /** Texto normalizado (sem acento, minúsculo) para a busca. */
  search: string;
};

export type GroupOption = { id: string; name: string };
export type CityOption = { value: string; label: string };
