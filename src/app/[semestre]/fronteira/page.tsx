import { redirect } from "next/navigation";

/** Endereço antigo (câmbio e ponte juntos): agora o câmbio tem página própria. */
export default async function FronteiraRedirect({ params }: PageProps<"/[semestre]/fronteira">) {
  const { semestre } = await params;
  redirect(`/${semestre}/cambio`);
}
